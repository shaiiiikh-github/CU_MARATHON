import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeScanRisk, deriveScanLabel } from "../src/lib/scan-utils.ts";
import { getMlBackendUrl, readUpstreamError } from "../src/lib/ml-client.ts";
import { authConfig } from "../src/auth.config.ts";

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
