export type DiffLineType = "context" | "removed" | "added";

export interface DiffLine {
  type: DiffLineType;
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export interface LineDiffResult {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
}

/** Computes a line-by-line LCS diff between original and remediated code. */
export function computeLineDiff(original: string, fixed: string): LineDiffResult {
  const a = original.replace(/\r\n?/g, "\n").split("\n");
  const b = fixed.replace(/\r\n?/g, "\n").split("\n");
  const m = a.length;
  const n = b.length;

  // Guard against extreme inputs with a linear fallback.
  if (m * n > 250_000) {
    const lines: DiffLine[] = [
      ...a.map((text, idx) => ({
        type: "removed" as const,
        oldLine: idx + 1,
        newLine: null,
        text,
      })),
      ...b.map((text, idx) => ({
        type: "added" as const,
        oldLine: null,
        newLine: idx + 1,
        text,
      })),
    ];
    return { lines, addedCount: b.length, removedCount: a.length };
  }

  const dp: Uint32Array[] = Array.from(
    { length: m + 1 },
    () => new Uint32Array(n + 1)
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({
        type: "context",
        oldLine: i + 1,
        newLine: j + 1,
        text: a[i],
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: "removed",
        oldLine: i + 1,
        newLine: null,
        text: a[i],
      });
      removedCount++;
      i++;
    } else {
      lines.push({
        type: "added",
        oldLine: null,
        newLine: j + 1,
        text: b[j],
      });
      addedCount++;
      j++;
    }
  }

  while (i < m) {
    lines.push({
      type: "removed",
      oldLine: i + 1,
      newLine: null,
      text: a[i],
    });
    removedCount++;
    i++;
  }

  while (j < n) {
    lines.push({
      type: "added",
      oldLine: null,
      newLine: j + 1,
      text: b[j],
    });
    addedCount++;
    j++;
  }

  return { lines, addedCount, removedCount };
}
