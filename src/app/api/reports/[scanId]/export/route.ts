import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createReportExportHandler } from "@/lib/report-pdf";

export const GET = createReportExportHandler({
  getUserId: async () => {
    const session = await auth();
    return session?.user?.id ?? null;
  },
  findScan: (scanId: string, userId: string) =>
    prisma.scanResult.findFirst({
      where: {
        id: scanId,
        userId,
      },
      include: {
        vulnerabilities: true,
      },
    }),
});
