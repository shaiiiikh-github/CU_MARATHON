export const RULE_LABEL_PREFIX = "VULNERABLE: ";

export function formatRuleLabelName(
  ruleName?: string | null,
  fallbackLabelName = "VULNERABLE"
): string {
  const trimmed = ruleName?.trim();
  return trimmed ? `${RULE_LABEL_PREFIX}${trimmed}` : fallbackLabelName;
}

export function parseRuleName(labelName?: string | null): string | null {
  if (!labelName || !labelName.startsWith(RULE_LABEL_PREFIX)) return null;
  const parsed = labelName.slice(RULE_LABEL_PREFIX.length).trim();
  return parsed || null;
}

export function normalizeConfidence(
  confidence: number | null | undefined,
  labelName?: string | null
): number | null {
  if (parseRuleName(labelName)) return null;
  if (
    typeof confidence !== "number" ||
    !Number.isFinite(confidence) ||
    confidence < 0
  ) {
    return null;
  }
  return confidence;
}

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
