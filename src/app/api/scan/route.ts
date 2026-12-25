import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAuthenticatedUserId } from "@/lib/api-auth";
import { getMlBackendHeaders, getMlBackendUrl, readUpstreamError } from "@/lib/ml-client";
import {
    formatRuleLabelName,
    normalizeConfidence,
    parseRuleName,
} from "@/lib/scan-utils";

interface MlScanResult {
    line_number: number;
    code: string;
    label: number;
    label_name: string;
    rule_name?: string | null;
    confidence: number | null;
}

interface MlScanResponse {
    scan_results: MlScanResult[];
}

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

        const rawCode =
            body && typeof body === "object" && "code" in body
                ? (body as { code?: unknown }).code
                : undefined;
        const rawLanguage =
            body && typeof body === "object" && "language" in body
                ? (body as { language?: unknown }).language
                : undefined;

        if (typeof rawCode !== "string" || !rawCode.trim()) {
            return NextResponse.json({ error: "No code provided" }, { status: 400 });
        }
        const code = rawCode;

        let normalizedLanguage: string | null = null;
        if (typeof rawLanguage === "string" && rawLanguage.trim()) {
            const lower = rawLanguage.trim().toLowerCase();
            if (lower === "python" || lower === "py") normalizedLanguage = "Python";
            else if (lower === "javascript" || lower === "js") normalizedLanguage = "JavaScript";
            else normalizedLanguage = rawLanguage.trim().slice(0, 32);
        }

        if (code.length > 50000) {
            return NextResponse.json(
                { error: "Code exceeds 50,000 character limit" },
                { status: 400 }
            );
        }

        const apiUrl = getMlBackendUrl();
        let flaskResponse: Response;
        try {
            flaskResponse = await fetch(`${apiUrl}/scan`, {
                method: "POST",
                headers: getMlBackendHeaders(),
                body: JSON.stringify({ code }),
                signal: AbortSignal.timeout(30000),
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

        const mlData: MlScanResponse = await flaskResponse.json();
        const scanResults = Array.isArray(mlData?.scan_results) ? mlData.scan_results : null;

        if (!scanResults) {
            return NextResponse.json(
                { error: "Invalid scan response from ML backend" },
                { status: 502 }
            );
        }

        // 2. Determine if the overall snippet has vulnerabilities
        const hasVulnerabilities = scanResults.some(
            (res) => res.label === 0 || res.label === 2
        );

        // 3. Save the scan and line-level issues to Prisma
        const savedScan = await prisma.scanResult.create({
            data: {
                userId,
                originalCode: code,
                language: normalizedLanguage,
                isVulnerable: hasVulnerabilities,
                vulnerabilities: {
                    create: scanResults.map((res) => ({
                        lineNumber: res.line_number,
                        codeSnippet: res.code,
                        label: res.label,
                        labelName: formatRuleLabelName(res.rule_name, res.label_name),
                        confidence: typeof res.confidence === "number" ? res.confidence : -1,
                    })),
                },
            },
            include: {
                vulnerabilities: true, // Return vulnerabilities to the frontend
            }
        });

        return NextResponse.json({
            ...savedScan,
            vulnerabilities: savedScan.vulnerabilities.map((v) => ({
                ...v,
                ruleName: parseRuleName(v.labelName),
                confidence: normalizeConfidence(v.confidence, v.labelName),
            })),
        });

    } catch (error) {
        console.error("SCAN_ERROR", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}