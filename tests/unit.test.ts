import {
  clearAllAnalyzeStates,
  clearAnalyzeState,
  getAnalyzeStorageKey,
  loadAnalyzeState,
  saveAnalyzeState,
  type StorageLike,
} from "../src/lib/analyze-storage.ts";
import { createReportExportHandler } from "../src/lib/report-pdf.ts";
import { computeLineDiff } from "../src/lib/line-diff.ts";
import { PDFDocument } from "pdf-lib";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeScanRisk,
  deriveScanLabel,
  formatRuleLabelName,
  normalizeConfidence,
  parseRuleName,
} from "../src/lib/scan-utils.ts";
import {
  getMlBackendHeaders,
  getMlBackendUrl,
  readUpstreamError,
} from "../src/lib/ml-client.ts";
import { authConfig } from "../src/auth.config.ts";
import { checkMultiKeyRateLimit, clearRateLimitBuckets } from "../src/lib/rate-limit.ts";

describe("scan-utils", () => {
  it("returns SAFE when all vulnerabilities are label 1", () => {
    assert.equal(computeScanRisk([{ label: 1 }], false), "SAFE");
  });

  it("returns CRITICAL when any vulnerability has label 0", () => {
    assert.equal(computeScanRisk([{ label: 1 }, { label: 0 }], true), "CRITICAL");
  });

  it("returns HALLUCINATED when label 2 is present without label 0", () => {
    assert.equal(computeScanRisk([{ label: 2 }], true), "HALLUCINATED");
  });

  it("derives a concise label from the first non-empty line", () => {
    assert.equal(deriveScanLabel("\n   \nimport sqlite3\nx = 1"), "import sqlite3");
    assert.equal(deriveScanLabel("   "), "CodeTrust Scan");
  });
});

describe("ml-client", () => {
  it("defaults ML backend URL to local Flask port when env vars are unset", () => {
    const prevMl = process.env.ML_BACKEND_URL;
    const prevPublic = process.env.NEXT_PUBLIC_API_URL;
    delete process.env.ML_BACKEND_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
    try {
      assert.equal(getMlBackendUrl(), "http://127.0.0.1:7860");
    } finally {
      if (prevMl !== undefined) process.env.ML_BACKEND_URL = prevMl;
      if (prevPublic !== undefined) process.env.NEXT_PUBLIC_API_URL = prevPublic;
    }
  });

  it("prefers ML_BACKEND_URL and strips trailing slashes", () => {
    const prevMl = process.env.ML_BACKEND_URL;
    process.env.ML_BACKEND_URL = "http://127.0.0.1:9000///";
    try {
      assert.equal(getMlBackendUrl(), "http://127.0.0.1:9000");
    } finally {
      if (prevMl !== undefined) process.env.ML_BACKEND_URL = prevMl;
      else delete process.env.ML_BACKEND_URL;
    }
  });

  it("reads JSON error messages from upstream responses", async () => {
    const res = new Response(JSON.stringify({ error: "Ollama offline" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
    assert.equal(await readUpstreamError(res), "Ollama offline");
  });

  it("includes X-ML-Secret only when ML_API_SECRET is configured", () => {
    const prev = process.env.ML_API_SECRET;
    delete process.env.ML_API_SECRET;
    try {
      assert.deepEqual(getMlBackendHeaders(), {
        "Content-Type": "application/json",
      });

      process.env.ML_API_SECRET = "  test-shared-secret  ";
      assert.deepEqual(getMlBackendHeaders(), {
        "Content-Type": "application/json",
        "X-ML-Secret": "test-shared-secret",
      });
    } finally {
      if (prev !== undefined) process.env.ML_API_SECRET = prev;
      else delete process.env.ML_API_SECRET;
    }
  });
});

describe("authConfig callbacks", () => {
  it("falls back to /dashboard for malformed redirect URLs", async () => {
    const redirect = authConfig.callbacks?.redirect;
    assert.ok(redirect, "redirect callback should be defined");
    const result = await redirect({
      url: "not a valid url",
      baseUrl: "http://localhost:3000",
    });
    assert.equal(result, "http://localhost:3000/dashboard");
  });

  it("preserves relative redirect URLs", async () => {
    const redirect = authConfig.callbacks?.redirect;
    assert.ok(redirect, "redirect callback should be defined");
    const result = await redirect({
      url: "/analyze",
      baseUrl: "http://localhost:3000",
    });
    assert.equal(result, "http://localhost:3000/analyze");
  });
});

describe("rate-limit", () => {
  it("enforces per-key limits with Retry-After and resets after window", () => {
    clearRateLimitBuckets();
    const baseNow = 1_000_000;
    for (let i = 0; i < 3; i++) {
      const res = checkMultiKeyRateLimit(["login:ip:1.1.1.1", "login:email:a@b.com"], 3, 60_000, baseNow + i);
      assert.equal(res.allowed, true);
    }

    const blockedSameIp = checkMultiKeyRateLimit(
      ["login:ip:1.1.1.1", "login:email:other@b.com"],
      3,
      60_000,
      baseNow + 1000
    );
    assert.equal(blockedSameIp.allowed, false);
    assert.ok(blockedSameIp.retryAfterSeconds >= 59);

    const blockedSameEmail = checkMultiKeyRateLimit(
      ["login:ip:2.2.2.2", "login:email:a@b.com"],
      3,
      60_000,
      baseNow + 1000
    );
    assert.equal(blockedSameEmail.allowed, false);

    const afterWindow = checkMultiKeyRateLimit(
      ["login:ip:1.1.1.1", "login:email:a@b.com"],
      3,
      60_000,
      baseNow + 60_001
    );
    assert.equal(afterWindow.allowed, true);
  });
});

describe("rule-detection scan utils", () => {
  it("encodes and parses rule names without exposing fake confidence", () => {
    const encoded = formatRuleLabelName("SQL Injection (string-built query)");
    assert.equal(encoded, "VULNERABLE: SQL Injection (string-built query)");
    assert.equal(parseRuleName(encoded), "SQL Injection (string-built query)");
    assert.equal(parseRuleName("VULNERABLE"), null);
    assert.equal(normalizeConfidence(-1, encoded), null);
    assert.equal(normalizeConfidence(0.95, encoded), null);
    assert.equal(normalizeConfidence(-1, "VULNERABLE"), null);
    assert.equal(normalizeConfidence(0.94, "VULNERABLE"), 0.94);
  });
});

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
  };
}

describe("analyze-storage", () => {
  it("saves and restores user-scoped code, language, scan results, and scanId", () => {
    const storage = createMemoryStorage();
    const state = {
      userId: "user-1",
      code: "os.system(cmd)",
      selectedLang: "python" as const,
      scanResults: [
        {
          line_number: 1,
          code: "os.system(cmd)",
          label: 0,
          label_name: "VULNERABLE",
          rule_name: "Command Injection (os.system)",
          confidence: null,
        },
      ],
      currentScanId: "scan_123",
      analyzed: true,
    };

    saveAnalyzeState(state, storage);

    const restored = loadAnalyzeState("user-1", storage);
    assert.deepEqual(restored, state);
    assert.equal(loadAnalyzeState("user-2", storage), null);
  });

  it("clears specific user state on reset and clears all users on logout", () => {
    const storage = createMemoryStorage();
    saveAnalyzeState(
      {
        userId: "user-1",
        code: "eval(x)",
        selectedLang: "javascript",
        scanResults: [],
        currentScanId: null,
        analyzed: false,
      },
      storage
    );
    saveAnalyzeState(
      {
        userId: "user-2",
        code: "print(1)",
        selectedLang: "python",
        scanResults: [],
        currentScanId: null,
        analyzed: false,
      },
      storage
    );

    clearAnalyzeState("user-1", storage);
    assert.equal(loadAnalyzeState("user-1", storage), null);
    assert.notEqual(loadAnalyzeState("user-2", storage), null);

    clearAllAnalyzeStates(undefined, storage);
    assert.equal(storage.length, 0);
  });

  it("handles empty, malformed, mismatched, and throwing storage safely without crashing", () => {
    const storage = createMemoryStorage();
    const key = getAnalyzeStorageKey("user-1");

    storage.setItem(key, "");
    assert.equal(loadAnalyzeState("user-1", storage), null);

    storage.setItem(key, "{invalid-json");
    assert.equal(loadAnalyzeState("user-1", storage), null);
    assert.equal(storage.getItem(key), null);

    storage.setItem(key, JSON.stringify({ userId: "other-user", code: "x", selectedLang: "python", scanResults: [], analyzed: false }));
    assert.equal(loadAnalyzeState("user-1", storage), null);
    assert.equal(storage.getItem(key), null);

    storage.setItem(key, JSON.stringify({ userId: "user-1", code: "x", selectedLang: "ruby", scanResults: [], analyzed: false }));
    assert.equal(loadAnalyzeState("user-1", storage), null);

    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error("SecurityError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
      removeItem() {
        throw new Error("SecurityError");
      },
      length: 0,
      key() {
        return null;
      },
    };
    assert.equal(loadAnalyzeState("user-1", throwingStorage), null);
    assert.doesNotThrow(() =>
      saveAnalyzeState(
        {
          userId: "user-1",
          code: "x",
          selectedLang: "python",
          scanResults: [],
          currentScanId: null,
          analyzed: false,
        },
        throwingStorage
      )
    );
    assert.doesNotThrow(() => clearAnalyzeState("user-1", throwingStorage));
    assert.doesNotThrow(() => clearAllAnalyzeStates(undefined, throwingStorage));
  });
});

describe("report-pdf export handler", () => {
  const dummyReq = new Request("http://localhost:3000/api/reports/scan1234/export");

  it("enforces auth and ownership and generates a single-scan PDF", async () => {
    const unauthHandler = createReportExportHandler({
      getUserId: async () => null,
      findScan: async () => null,
    });
    const unauthRes = await unauthHandler(dummyReq, {
      params: Promise.resolve({ scanId: "scan1234" }),
    });
    assert.equal(unauthRes.status, 401);

    const missingScanHandler = createReportExportHandler({
      getUserId: async () => "user-1",
      findScan: async () => null,
    });
    const notFoundRes = await missingScanHandler(dummyReq, {
      params: Promise.resolve({ scanId: "other-users-scan" }),
    });
    assert.equal(notFoundRes.status, 404);

    const ownedHandler = createReportExportHandler({
      getUserId: async () => "user-1",
      findScan: async (scanId, userId) => {
        assert.equal(scanId, "cmyscan1234");
        assert.equal(userId, "user-1");
        return {
          id: "cmyscan1234",
          originalCode: 'os.system(cmd)\nprint("done")',
          fixedCode: 'subprocess.run(["echo", cmd], shell=False)',
          language: "Python",
          isVulnerable: true,
          createdAt: new Date("2026-12-26T12:00:00Z"),
          vulnerabilities: [
            {
              lineNumber: 1,
              codeSnippet: "os.system(cmd)",
              label: 0,
              labelName: "VULNERABLE: Command Injection (os.system)",
              confidence: -1,
            },
          ],
        };
      },
    });

    const okRes = await ownedHandler(dummyReq, {
      params: Promise.resolve({ scanId: "cmyscan1234" }),
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get("content-type"), "application/pdf");
    assert.match(
      okRes.headers.get("content-disposition") || "",
      /codetrust-report-SCN-1234\.pdf/
    );

    const bytes = new Uint8Array(await okRes.arrayBuffer());
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString("ascii"), "%PDF-");
    const parsedPdf = await PDFDocument.load(bytes);
    assert.ok(parsedPdf.getPageCount() >= 1);
  });
});

describe("line-diff", () => {
  it("computes removed, added, and context lines accurately", () => {
    const original = 'import sqlite3\ncursor.execute(f"SELECT * FROM users WHERE id = {uid}")\nreturn True';
    const fixed = 'import sqlite3\ncursor.execute("SELECT * FROM users WHERE id = ?", (uid,))\nreturn True';
    const diff = computeLineDiff(original, fixed);
    assert.equal(diff.removedCount, 1);
    assert.equal(diff.addedCount, 1);
    assert.deepEqual(
      diff.lines.map((l) => [l.type, l.oldLine, l.newLine]),
      [
        ["context", 1, 1],
        ["removed", 2, null],
        ["added", null, 2],
        ["context", 3, 3],
      ]
    );
  });
});
