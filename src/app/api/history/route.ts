import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeScanRisk, deriveScanLabel } from "@/lib/scan-utils";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const scans = await prisma.scanResult.findMany({
      where: { userId: session.user.id },
      include: { vulnerabilities: true },
      orderBy: { createdAt: "desc" },
    });

    const formattedScans = scans.map((scan) => {
      const risk = computeScanRisk(scan.vulnerabilities, scan.isVulnerable);
      const vulnCnt = scan.vulnerabilities.filter((v) => v.label !== 1).length;
      const score = Math.max(0.1, 10 - vulnCnt * 1.5).toFixed(1);

      return {
        id: `SCN-${scan.id.substring(scan.id.length - 4).toUpperCase()}`,
        realId: scan.id,
        project: deriveScanLabel(scan.originalCode),
        branch: "snippet",
        status: "Completed",
        risk,
        score,
        date: new Date(scan.createdAt).toLocaleString([], {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        language: scan.language || "Code",
      };
    });

    return NextResponse.json(formattedScans);
  } catch (error) {
    console.error("HISTORY_ERROR", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}