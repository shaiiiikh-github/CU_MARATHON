import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAuthenticatedUserId } from "@/lib/api-auth";
import { getMlBackendHeaders, getMlBackendUrl, readUpstreamError } from "@/lib/ml-client";
import { normalizeConfidence, parseRuleName } from "@/lib/scan-utils";

export async function POST(req: Request) {
    try {
        const userId = await resolveAuthenticatedUserId(req);
        if (!userId) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        let body: unknown;
        try {
            body = await req.json();
        } catch {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const parsedBody = (body ?? {}) as {
            code?: unknown;
            scan_results?: Array<{
                line_number: number;
                code: string;
                label: number;
                label_name: string;
                rule_name?: string | null;
                confidence: number | null;
            }>;
            scanId?: string;
            scanID?: string;
            id?: string;
        };

        const scanId = parsedBody.scanId ?? parsedBody.scanID ?? parsedBody.id;

        if (typeof scanId !== "string" || !scanId) {
            return NextResponse.json({ error: "Missing scanId" }, { status: 400 });
        }

        const existingScan = await prisma.scanResult.findFirst({
            where: { id: scanId, userId },
            include: { vulnerabilities: true },
        });

        if (!existingScan) {
            return NextResponse.json({ error: "Scan not found" }, { status: 404 });
        }

        const code =
            typeof parsedBody.code === "string" && parsedBody.code.trim()
                ? parsedBody.code
                : existingScan.originalCode;
        const scanResults = Array.isArray(parsedBody.scan_results)
            ? parsedBody.scan_results
            : existingScan.vulnerabilities.map((v) => {
                const ruleName = parseRuleName(v.labelName);
                return {
                    line_number: v.lineNumber,
                    code: v.codeSnippet,
                    label: v.label,
                    label_name: ruleName ? "VULNERABLE" : v.labelName,
                    rule_name: ruleName,
                    confidence: normalizeConfidence(v.confidence, v.labelName),
                };
            });

        const apiUrl = getMlBackendUrl();
        let flaskResponse: Response;
        try {
            flaskResponse = await fetch(`${apiUrl}/fix`, {
                method: "POST",
                headers: getMlBackendHeaders(),
                body: JSON.stringify({ code, scan_results: scanResults }),
                signal: AbortSignal.timeout(60000),
            });
        } catch {
            return NextResponse.json(
                { error: "ML backend is unreachable" },
                { status: 503 }
            );
        }

        if (!flaskResponse.ok) {
            const upstreamError = await readUpstreamError(flaskResponse);
            return NextResponse.json(
                { error: upstreamError },
                { status: flaskResponse.status >= 500 ? 503 : flaskResponse.status }
            );
        }

        const mlData = (await flaskResponse.json()) as {
            fixed_code?: string;
            message?: string;
        };
        const fixedCode = mlData.fixed_code;

        if (fixedCode && !mlData.message) {
            await prisma.scanResult.updateMany({
                where: { id: scanId, userId },
                data: { fixedCode },
            });
        }

        return NextResponse.json({
            fixed_code: fixedCode,
            message: mlData.message,
        });

    } catch (error) {
        console.error("FIX_ERROR", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}