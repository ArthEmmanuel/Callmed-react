import test from "node:test";
import assert from "node:assert/strict";
import {
  LOCAL_API_URL,
  PRODUCTION_API_URL,
  apiHost,
  isLegacyApiUrl,
  normalizeApiUrl,
  resolveApiUrl,
} from "./apiUrl.js";

test("normalizes API URLs to exactly one /api suffix", () => {
  assert.equal(
    normalizeApiUrl("https://example.test/api/"),
    "https://example.test/api",
  );
  assert.equal(normalizeApiUrl("https://example.test"), "https://example.test/api");
  assert.equal(
    normalizeApiUrl("https://example.test/api/api"),
    "https://example.test/api",
  );
  assert.equal(
    normalizeApiUrl("https://example.test/api/v1"),
    "https://example.test/api/v1",
  );
  assert.equal(normalizeApiUrl("not-a-url"), "");
});

test("resolves the configured URL unless it points to the obsolete backend", () => {
  assert.equal(
    resolveApiUrl("http://127.0.0.1:5055/api", PRODUCTION_API_URL),
    "http://127.0.0.1:5055/api",
  );
  assert.equal(
    resolveApiUrl("https://callmed-backend.up.railway.app/api", PRODUCTION_API_URL),
    PRODUCTION_API_URL,
  );
  assert.equal(resolveApiUrl("", LOCAL_API_URL), LOCAL_API_URL);
  assert.equal(isLegacyApiUrl("https://callmed-backend.up.railway.app/api"), true);
  assert.equal(isLegacyApiUrl(PRODUCTION_API_URL), false);
  assert.equal(apiHost(PRODUCTION_API_URL), "callmed-backend-production-9eac826b.up.railway.app");
});
