export function computeScanRisk(
  vulnerabilities: Array<{ label: number }>,
  isVulnerable?: boolean
): string {
  const flagged = vulnerabilities.filter((v) => v.label !== 1);
  if (!flagged.length && !isVulnerable) return "SAFE";
  if (flagged.some((v) => v.label === 0)) return "CRITICAL";
  if (flagged.some((v) => v.label === 2)) return "HALLUCINATED";
  return isVulnerable ? "HIGH" : "SAFE";
}

export function deriveScanLabel(originalCode: string): string {
  const firstNonEmpty = originalCode
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstNonEmpty) return "CodeTrust Scan";
  return firstNonEmpty.length > 42
    ? `${firstNonEmpty.slice(0, 39)}...`
    : firstNonEmpty;
}
