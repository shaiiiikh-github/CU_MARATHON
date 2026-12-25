export const ANALYZE_STORAGE_PREFIX = "codetrust:analyze:";

export type AnalyzeLanguageKey = "python" | "javascript";

export interface StoredAnalyzeScanResult {
  line_number: number;
  code: string;
  label: number;
  label_name: string;
  rule_name?: string | null;
  confidence: number | null;
}

export interface AnalyzeSessionState {
  userId: string;
  code: string;
  selectedLang: AnalyzeLanguageKey;
  scanResults: StoredAnalyzeScanResult[];
  currentScanId: string | null;
  analyzed: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  length: number;
  key(index: number): string | null;
}

export function getBrowserSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function getAnalyzeStorageKey(userId: string): string {
  return `${ANALYZE_STORAGE_PREFIX}${userId}`;
}

function isValidScanResult(item: unknown): item is StoredAnalyzeScanResult {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const candidate = item as Record<string, unknown>;
  const validLine =
    typeof candidate.line_number === "number" &&
    Number.isFinite(candidate.line_number) &&
    candidate.line_number >= 1;
  const validCode = typeof candidate.code === "string";
  const validLabel =
    typeof candidate.label === "number" && Number.isFinite(candidate.label);
  const validLabelName = typeof candidate.label_name === "string";
  const validRule =
    candidate.rule_name === undefined ||
    candidate.rule_name === null ||
    typeof candidate.rule_name === "string";
  const validConfidence =
    candidate.confidence === null ||
    (typeof candidate.confidence === "number" &&
      Number.isFinite(candidate.confidence));

  return (
    validLine &&
    validCode &&
    validLabel &&
    validLabelName &&
    validRule &&
    validConfidence
  );
}

export function loadAnalyzeState(
  userId: string,
  storage: StorageLike | null = getBrowserSessionStorage()
): AnalyzeSessionState | null {
  const normalizedUserId = userId.trim();
  if (!normalizedUserId || !storage) return null;

  const key = getAnalyzeStorageKey(normalizedUserId);
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }

  if (!raw || !raw.trim()) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage cleanup failures.
    }
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      storage.removeItem(key);
      return null;
    }

    const obj = parsed as Record<string, unknown>;
    if (
      obj.userId !== normalizedUserId ||
      (obj.selectedLang !== "python" && obj.selectedLang !== "javascript") ||
      typeof obj.code !== "string" ||
      !Array.isArray(obj.scanResults) ||
      typeof obj.analyzed !== "boolean"
    ) {
      storage.removeItem(key);
      return null;
    }

    const scanResults = obj.scanResults.filter(isValidScanResult);
    if (scanResults.length !== obj.scanResults.length) {
      storage.removeItem(key);
      return null;
    }

    const currentScanId =
      typeof obj.currentScanId === "string" && obj.currentScanId.trim()
        ? obj.currentScanId
        : null;

    return {
      userId: normalizedUserId,
      code: obj.code,
      selectedLang: obj.selectedLang,
      scanResults,
      currentScanId,
      analyzed: obj.analyzed,
    };
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage cleanup failures.
    }
    return null;
  }
}

export function saveAnalyzeState(
  state: AnalyzeSessionState,
  storage: StorageLike | null = getBrowserSessionStorage()
): void {
  const normalizedUserId = state.userId.trim();
  if (!normalizedUserId || !storage) return;

  try {
    storage.setItem(
      getAnalyzeStorageKey(normalizedUserId),
      JSON.stringify({
        ...state,
        userId: normalizedUserId,
      })
    );
  } catch {
    // Ignore storage quota / privacy mode failures.
  }
}

export function clearAnalyzeState(
  userId: string,
  storage: StorageLike | null = getBrowserSessionStorage()
): void {
  const normalizedUserId = userId.trim();
  if (!normalizedUserId || !storage) return;

  try {
    storage.removeItem(getAnalyzeStorageKey(normalizedUserId));
  } catch {
    // Ignore storage cleanup failures.
  }
}

export function clearAllAnalyzeStates(
  exceptUserId?: string | null,
  storage: StorageLike | null = getBrowserSessionStorage()
): void {
  if (!storage) return;

  const keepKey = exceptUserId?.trim()
    ? getAnalyzeStorageKey(exceptUserId.trim())
    : null;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(ANALYZE_STORAGE_PREFIX) && k !== keepKey) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      storage.removeItem(k);
    }
  } catch {
    // Ignore storage cleanup failures.
  }
}
