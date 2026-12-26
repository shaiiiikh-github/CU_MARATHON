import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import {
  computeScanRisk,
  normalizeConfidence,
  parseRuleName,
} from "./scan-utils.ts";

export interface ReportVulnerabilityRow {
  lineNumber: number;
  codeSnippet: string;
  label: number;
  labelName: string;
  confidence: number;
}

export interface ReportScanRecord {
  id: string;
  originalCode: string;
  fixedCode: string | null;
  language?: string | null;
  isVulnerable?: boolean;
  createdAt: Date | string;
  vulnerabilities: ReportVulnerabilityRow[];
}

export interface FormattedReportFinding {
  id: string;
  title: string;
  severity: "CRITICAL" | "HIGH";
  description: string;
  file: string;
  line: number;
  unsafeCode: string;
  label: number;
  labelName: string;
  ruleName: string | null;
  confidence: number | null;
}

export function formatReportFindings(
  vulnerabilities: ReportVulnerabilityRow[]
): FormattedReportFinding[] {
  return vulnerabilities
    .filter((v) => v.label !== 1)
    .map((v, index) => {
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
}

function sanitizePdfText(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/[^\x20-\xFF\n]/g, "?");
}

function wrapPdfLines(text: string, maxChars: number): string[] {
  const sanitized = sanitizePdfText(text);
  const output: string[] = [];
  for (const rawLine of sanitized.split("\n")) {
    if (rawLine.length <= maxChars) {
      output.push(rawLine);
      continue;
    }
    let remaining = rawLine;
    while (remaining.length > maxChars) {
      output.push(remaining.slice(0, maxChars));
      remaining = remaining.slice(maxChars);
    }
    if (remaining) {
      output.push(remaining);
    }
  }
  return output.length > 0 ? output : [""];
}

export async function buildScanReportPdf(
  scan: ReportScanRecord
): Promise<Uint8Array> {
  const findings = formatReportFindings(scan.vulnerabilities);
  const displayId = `SCN-${scan.id.slice(-4).toUpperCase()}`;
  const risk = computeScanRisk(scan.vulnerabilities, scan.isVulnerable);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const monoFont = await pdf.embedFont(StandardFonts.Courier);

  let page = pdf.addPage([595, 842]);
  const marginX = 40;
  const pageHeight = page.getSize().height;
  let cursorY = pageHeight - 44;

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < 44) {
      page = pdf.addPage([595, 842]);
      cursorY = page.getSize().height - 44;
    }
  };

  const drawWrapped = (
    text: string,
    opts: { size?: number; bold?: boolean; mono?: boolean; maxChars?: number; indent?: number } = {}
  ) => {
    const size = opts.size ?? 10;
    const lineHeight = size + 4;
    const maxChars = opts.maxChars ?? (opts.mono ? 82 : 88);
    const x = marginX + (opts.indent ?? 0);
    const activeFont = opts.mono ? monoFont : opts.bold ? boldFont : font;

    for (const line of wrapPdfLines(text, maxChars)) {
      ensureSpace(lineHeight);
      page.drawText(line, {
        x,
        y: cursorY,
        size,
        font: activeFont,
        color: rgb(0.1, 0.1, 0.1),
      });
      cursorY -= lineHeight;
    }
  };

  drawWrapped(`CodeTrust Scan Report - ${displayId}`, { size: 16, bold: true, maxChars: 56 });
  cursorY -= 4;
  drawWrapped(`Scan ID: ${scan.id}`);
  drawWrapped(`Scanned At: ${new Date(scan.createdAt).toISOString()}`);
  drawWrapped(`Language: ${scan.language || "Unspecified"} | Risk: ${risk} | Findings: ${findings.length}`);
  drawWrapped(`Patch Status: ${scan.fixedCode ? "Generated" : "Pending"}`);
  cursorY -= 10;

  drawWrapped("Line-Level Findings", { size: 13, bold: true });
  cursorY -= 2;
  if (findings.length === 0) {
    drawWrapped("No issues found. This does not guarantee the code is safe.");
  } else {
    for (const finding of findings) {
      drawWrapped(
        `${finding.id} [${finding.severity}] ${finding.title} (Line ${finding.line})`,
        { bold: true }
      );
      drawWrapped(finding.description, { indent: 10 });
      drawWrapped(finding.unsafeCode, { mono: true, size: 9, indent: 10, maxChars: 78 });
      cursorY -= 4;
    }
  }

  cursorY -= 8;
  drawWrapped("Original Code", { size: 13, bold: true });
  cursorY -= 2;
  drawWrapped(scan.originalCode || "(empty)", { mono: true, size: 9, indent: 6, maxChars: 80 });

  cursorY -= 8;
  drawWrapped("Remediated Code", { size: 13, bold: true });
  cursorY -= 2;
  drawWrapped(scan.fixedCode || "Not generated yet.", { mono: true, size: 9, indent: 6, maxChars: 80 });

  return pdf.save();
}

export interface ReportExportDeps {
  getUserId: () => Promise<string | null>;
  findScan: (scanId: string, userId: string) => Promise<ReportScanRecord | null>;
}

export function createReportExportHandler(deps: ReportExportDeps) {
  return async function handleReportExport(
    _req: Request,
    context: { params: Promise<{ scanId: string }> }
  ): Promise<Response> {
    try {
      const userId = await deps.getUserId();
      if (!userId) {
        return new Response("Unauthorized", { status: 401 });
      }

      const { scanId } = await context.params;
      if (!scanId) {
        return new Response("Missing scanId", { status: 400 });
      }

      const scan = await deps.findScan(scanId, userId);
      if (!scan) {
        return new Response("Scan not found", { status: 404 });
      }

      const pdfBytes = await buildScanReportPdf(scan);
      const displayId = `SCN-${scan.id.slice(-4).toUpperCase()}`;

      return new Response(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="codetrust-report-${displayId}.pdf"`,
        },
      });
    } catch (error) {
      console.error("REPORT_EXPORT_ERROR", error);
      return new Response("Internal Error", { status: 500 });
    }
  };
}
