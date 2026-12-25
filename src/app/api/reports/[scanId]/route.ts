import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { normalizeConfidence, parseRuleName } from "@/lib/scan-utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { scanId } = await context.params;
    if (!scanId) {
      return new NextResponse("Missing scanId", { status: 400 });
    }

    const scan = await prisma.scanResult.findFirst({
      where: {
        id: scanId,
        userId: session.user.id,
      },
      include: {
        vulnerabilities: true,
      },
    });

    if (!scan) {
      return new NextResponse("Scan not found", { status: 404 });
    }

    const findings = scan.vulnerabilities
      .filter((v: { label: number }) => v.label !== 1)
      .map((v: {
        lineNumber: number;
        codeSnippet: string;
        label: number;
        labelName: string;
        confidence: number;
      }, index: number) => {
        const ruleName = parseRuleName(v.labelName);
        const confidence = normalizeConfidence(v.confidence, v.labelName);
        const description = ruleName
          ? `Matched rule "${ruleName}" at line ${v.lineNumber}.`
          : confidence !== null
            ? `Detected at line ${v.lineNumber} with model confidence ${Math.round(confidence * 100)}%.`
            : `Detected at line ${v.lineNumber}.`;

        return {
          id: `F-${String(index + 1).padStart(3, "0")}`,
          title:
            ruleName ??
            (v.label === 0
              ? "Vulnerable Code Pattern"
              : "Potential Hallucinated Guard / Unsafe Logic"),
          severity: v.label === 0 ? "CRITICAL" : "HIGH",
          description,
          file: "scanned_code",
          line: v.lineNumber,
          unsafeCode: v.codeSnippet,
          label: v.label,
          labelName: ruleName ? "VULNERABLE" : v.labelName,
          ruleName,
          confidence,
        };
      });

    const createdAt = new Date(scan.createdAt);

    return NextResponse.json({
      scan: {
        id: scan.id,
        displayId: `SCN-${scan.id.substring(scan.id.length - 4).toUpperCase()}`,
        createdAt,
        fixedCode: scan.fixedCode,
        originalCode: scan.originalCode,
      },
      findings,
    });
  } catch (error) {
    console.error("REPORT_DETAIL_ERROR", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
