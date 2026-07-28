import { getDbInstance } from "./core";

const NOTION_NAMESPACE = "notion";
const NOTION_TOKEN_KEY = "integration_token";

type KeyValueRow = {
  value?: string;
};

export function getNotionToken(): string | null {
  try {
    const db = getDbInstance();
    const row = db
      .prepare("SELECT value FROM key_value WHERE namespace = ? AND key = ?")
      .get(NOTION_NAMESPACE, NOTION_TOKEN_KEY) as KeyValueRow | undefined;
    return typeof row?.value === "string" ? JSON.parse(row.value) : null;
  } catch {
    return null;
  }
}

/**
 * Persists the integration token, replacing any token already stored — token
 * rotation must not be a silent no-op. Returns false (and logs) when the write
 * fails so callers can report the failure instead of claiming a saved token.
 */
export function setNotionToken(token: string): boolean {
  try {
    const db = getDbInstance();
    db.prepare("INSERT OR REPLACE INTO key_value (namespace, key, value) VALUES (?, ?, ?)").run(
      NOTION_NAMESPACE,
      NOTION_TOKEN_KEY,
      JSON.stringify(token)
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to persist Notion integration token:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

/** Returns false (and logs) when the delete fails — the token is still stored. */
export function clearNotionToken(): boolean {
  try {
    const db = getDbInstance();
    db.prepare("DELETE FROM key_value WHERE namespace = ? AND key = ?").run(
      NOTION_NAMESPACE,
      NOTION_TOKEN_KEY
    );
    return true;
  } catch (error: unknown) {
    console.error(
      "[DB] Failed to clear Notion integration token:",
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export function getNotionConfig(): { token: string | null; connected: boolean } {
  const token = getNotionToken();
  return { token, connected: token !== null && token.length > 0 };
}
