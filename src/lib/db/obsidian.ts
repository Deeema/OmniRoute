import { getDbInstance } from "./core";
import { getApiKeyContextSource } from "./apiKeyContextSources";
import { encrypt, decrypt } from "./encryption";

const OBSIDIAN_NAMESPACE = "obsidian";
const OBSIDIAN_TOKEN_KEY = "api_key";

type KeyValueRow = {
  value?: string;
};

export function getObsidianToken(): string | null {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, OBSIDIAN_TOKEN_KEY) as KeyValueRow | undefined;
    if (typeof row?.value !== "string") return null;
    const parsed = JSON.parse(row.value);
    if (typeof parsed !== "string" || parsed.length === 0) return null;
    // Graceful fallback: if decrypt fails (e.g. no key set) return as-is
    return decrypt(parsed) ?? parsed;
  } catch {
    return null;
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setObsidianToken(token: string): boolean {
  try {
    const db = getDbInstance();
    const encrypted = encrypt(token) ?? token;
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      OBSIDIAN_TOKEN_KEY,
      JSON.stringify(encrypted)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian API token:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearObsidianToken(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      OBSIDIAN_TOKEN_KEY
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian API token:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getObsidianBaseUrl(): string {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, "base_url") as KeyValueRow | undefined;
    if (typeof row?.value === "string") {
      const parsed = JSON.parse(row.value);
      return typeof parsed === "string" && parsed.length > 0 ? parsed : "http://127.0.0.1:27123";
    }
    return "http://127.0.0.1:27123";
  } catch {
    return "http://127.0.0.1:27123";
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setObsidianBaseUrl(url: string): boolean {
  try {
    const db = getDbInstance();
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      "base_url",
      JSON.stringify(url)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian base URL:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearObsidianBaseUrl(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      "base_url"
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian base URL:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getObsidianVaultPath(): string | null {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, "vault_path") as KeyValueRow | undefined;
    if (typeof row?.value === "string") {
      const parsed = JSON.parse(row.value);
      return typeof parsed === "string" && parsed.length > 0 ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setObsidianVaultPath(vaultPath: string): boolean {
  try {
    const db = getDbInstance();
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      "vault_path",
      JSON.stringify(vaultPath)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian vault path:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearObsidianVaultPath(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      "vault_path"
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian vault path:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getWebdavUsername(): string | null {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, "webdav_username") as KeyValueRow | undefined;
    if (typeof row?.value === "string") {
      const parsed = JSON.parse(row.value);
      return typeof parsed === "string" && parsed.length > 0 ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setWebdavUsername(username: string): boolean {
  try {
    const db = getDbInstance();
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      "webdav_username",
      JSON.stringify(username)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian WebDAV username:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearWebdavUsername(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      "webdav_username"
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian WebDAV username:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getWebdavPassword(): string | null {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, "webdav_password") as KeyValueRow | undefined;
    if (typeof row?.value === "string") {
      const parsed = JSON.parse(row.value);
      if (typeof parsed !== "string" || parsed.length === 0) return null;
      // Graceful fallback: if decrypt fails return as-is (plaintext backward compat)
      return decrypt(parsed) ?? parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setWebdavPassword(password: string): boolean {
  try {
    const db = getDbInstance();
    const encrypted = encrypt(password) ?? password;
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      "webdav_password",
      JSON.stringify(encrypted)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian WebDAV password:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearWebdavPassword(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      "webdav_password"
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian WebDAV password:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getWebdavEnabled(): boolean {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(OBSIDIAN_NAMESPACE, "webdav_enabled") as KeyValueRow | undefined;
    if (typeof row?.value === "string") {
      return JSON.parse(row.value) === true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Returns false (and logs) when the write fails, so callers never report a phantom save. */
export function setWebdavEnabled(enabled: boolean): boolean {
  try {
    const db = getDbInstance();
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      OBSIDIAN_NAMESPACE,
      "webdav_enabled",
      JSON.stringify(enabled)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Obsidian WebDAV toggle:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the stored value is still there. */
export function clearWebdavEnabled(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      OBSIDIAN_NAMESPACE,
      "webdav_enabled"
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Obsidian WebDAV toggle:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getObsidianConfig(): {
  token: string | null;
  connected: boolean;
  baseUrl: string;
  vaultPath: string | null;
} {
  const token = getObsidianToken();
  const baseUrl = getObsidianBaseUrl();
  const vaultPath = getObsidianVaultPath();
  return { token, connected: token !== null && token.length > 0, baseUrl, vaultPath };
}

export function getObsidianConfigForApiKey(apiKeyId: string | null | undefined): {
  token: string | null;
  baseUrl: string;
  vaultPath: string | null;
  source: "api_key" | "global";
} {
  if (apiKeyId) {
    try {
      const perKey = getApiKeyContextSource(apiKeyId, "obsidian");
      if (perKey && perKey.enabled && perKey.token) {
        return {
          token: perKey.token,
          baseUrl: perKey.baseUrl || getObsidianBaseUrl(),
          vaultPath: perKey.vaultPath || getObsidianVaultPath(),
          source: "api_key",
        };
      }
    } catch {
      // Per-key config not available — fall through to global
    }
  }
  return {
    token: getObsidianToken(),
    baseUrl: getObsidianBaseUrl(),
    vaultPath: getObsidianVaultPath(),
    source: "global",
  };
}
