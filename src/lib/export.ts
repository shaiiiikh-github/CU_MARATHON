export async function downloadForensicReport(scanId?: string | null): Promise<void> {
  const endpoint = scanId
    ? `/api/reports/${encodeURIComponent(scanId)}/export`
    : "/api/history/export";
  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error("Failed to generate report");
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;

  const contentDisposition = res.headers.get("Content-Disposition");
  const fileNameMatch = contentDisposition?.match(/filename="?([^";]+)"?/i);
  const fileName =
    fileNameMatch?.[1] || `codetrust-forensic-report-${Date.now()}.pdf`;

  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
