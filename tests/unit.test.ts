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
