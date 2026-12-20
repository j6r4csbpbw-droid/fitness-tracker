// Sends today's totals to a private GitHub gist so a Home Screen widget can read them.
// The token and gist ID are kept only in this browser's localStorage, never in the code.

const SETTINGS_KEY = "gist_sync";
const FILE_NAME = "eat-today.json";

export function getSyncSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || { token: "", gistId: "" };
  } catch {
    return { token: "", gistId: "" };
  }
}

// Accepts a bare ID or a full gist address and keeps only the ID.
export function cleanGistId(input) {
  const s = (input || "").trim().replace(/\/+$/, "");
  return s.split("/").pop().split("#")[0].split("?")[0];
}

export function saveSyncSettings({ token, gistId }) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ token: (token || "").trim(), gistId: cleanGistId(gistId) }));
}

export function clearSyncSettings() {
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem("gist_sync_status");
}

export function getSyncStatus() {
  try { return JSON.parse(localStorage.getItem("gist_sync_status")); } catch { return null; }
}

function setSyncStatus(ok, message) {
  localStorage.setItem("gist_sync_status", JSON.stringify({ ok, message, at: new Date().toISOString() }));
  window.dispatchEvent(new Event("gist-sync-status"));
}

const round = (n) => Math.round(n * 10) / 10;

// Write the day's totals and targets. Returns true on success.
export async function pushToGist({ date, isGym, totals, targets }) {
  const { token, gistId } = getSyncSettings();
  if (!token || !gistId) return false;
  const payload = {
    date,
    isGym,
    totals: { cal: Math.round(totals.cal), p: round(totals.p), c: round(totals.c), f: round(totals.f) },
    targets,
    updated: new Date().toISOString(),
  };
  try {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ files: { [FILE_NAME]: { content: JSON.stringify(payload, null, 2) } } }),
    });
    if (!res.ok) {
      const why = res.status === 401 ? "Token not accepted (expired or mistyped)"
        : res.status === 404 ? "Gist not found, or the token lacks the gist scope"
        : `GitHub answered ${res.status}`;
      setSyncStatus(false, why);
      return false;
    }
    setSyncStatus(true, "Sent");
    return true;
  } catch {
    setSyncStatus(false, "No connection");
    return false;
  }
}

// Waits until logging pauses for a few seconds, then sends once.
let timer = null;
export function schedulePush(data) {
  clearTimeout(timer);
  timer = setTimeout(() => { pushToGist(data); }, 3000);
}
