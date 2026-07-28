/**
 * Regressions for error handling that used to be invisible:
 *
 *  1. `setNotionToken()` wrote with `INSERT OR IGNORE`, so rotating a token was a
 *     silent no-op — `POST /api/settings/notion` still answered "saved and validated"
 *     while the old token stayed in `key_value`.
 *  2. The Notion/Obsidian setters swallowed every write failure and returned `void`,
 *     so a caller could not tell a persisted token from a dropped one. They now
 *     report success as a boolean.
 *  3. `resolveCachedCatalogResponse()` chained `.finally()` straight onto the
 *     in-flight build promise. `.finally()` returns a derived promise that rejects
 *     with the same reason, and nothing handled that copy — a failing catalog build
 *     raised an unhandledRejection even though the awaiting caller handled the
 *     original rejection.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-silent-errors-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const notion = await import("../../src/lib/db/notion.ts");
const obsidian = await import("../../src/lib/db/obsidian.ts");
const catalogCache = await import("../../src/app/api/v1/models/catalogCache.ts");

test.beforeEach(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
});

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
});

test("setNotionToken replaces an existing token instead of silently ignoring the write", () => {
  assert.equal(notion.setNotionToken("secret-v1"), true);
  assert.equal(notion.getNotionToken(), "secret-v1");

  assert.equal(notion.setNotionToken("secret-v2"), true);
  assert.equal(notion.getNotionToken(), "secret-v2");
});

test("clearNotionToken reports success and removes the token", () => {
  notion.setNotionToken("secret-v1");
  assert.equal(notion.clearNotionToken(), true);
  assert.equal(notion.getNotionToken(), null);
  assert.equal(notion.getNotionConfig().connected, false);
});

test("obsidian setters and clearers report whether the write landed", () => {
  assert.equal(obsidian.setObsidianToken("obs-token"), true);
  assert.equal(obsidian.setObsidianBaseUrl("http://127.0.0.1:27123"), true);
  assert.equal(obsidian.setObsidianVaultPath("/vault"), true);
  assert.equal(obsidian.setWebdavEnabled(true), true);

  assert.equal(obsidian.getObsidianToken(), "obs-token");
  assert.equal(obsidian.getObsidianVaultPath(), "/vault");
  assert.equal(obsidian.getWebdavEnabled(), true);

  assert.equal(obsidian.clearObsidianToken(), true);
  assert.equal(obsidian.clearObsidianVaultPath(), true);
  assert.equal(obsidian.clearWebdavEnabled(), true);

  assert.equal(obsidian.getObsidianToken(), null);
  assert.equal(obsidian.getObsidianVaultPath(), null);
  assert.equal(obsidian.getWebdavEnabled(), false);
});

test("a failing catalog build rejects to the caller without an unhandledRejection", async () => {
  catalogCache.__resetCatalogBuilderRunsForTest();

  const unhandled: unknown[] = [];
  const onUnhandled = (reason: unknown) => unhandled.push(reason);
  process.on("unhandledRejection", onUnhandled);

  try {
    const request = new Request("http://127.0.0.1/v1/models");
    const failure = new Error("catalog build failed");

    await assert.rejects(
      catalogCache.resolveCachedCatalogResponse(
        request,
        { corsHeaders: {}, diagnosticHeaders: {} },
        async () => {
          throw failure;
        }
      ),
      /catalog build failed/
    );

    // unhandledRejection fires on a later turn than the rejection itself.
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(unhandled, []);
  } finally {
    process.off("unhandledRejection", onUnhandled);
    catalogCache.__resetCatalogBuilderRunsForTest();
  }
});
