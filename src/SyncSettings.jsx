import { useState, useEffect } from "react";
import { getSyncSettings, saveSyncSettings, clearSyncSettings, getSyncStatus, pushToGist } from "./gistSync.js";
import { getTargets } from "./targets.js";

const box = { background: "#fff", borderRadius: 12, padding: 16, marginBottom: 12, border: "1px solid #eee" };
const label = { display: "block", fontSize: 12, fontWeight: 700, color: "#555", marginBottom: 6 };
const input = { width: "100%", boxSizing: "border-box", padding: "12px", fontSize: 15, borderRadius: 10, border: "1px solid #ddd", background: "#fafafa" };
const btn = (bg, fg = "#fff") => ({ flex: 1, padding: "13px", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, background: bg, color: fg, cursor: "pointer" });

// Today's totals as the tracker last saved them.
function todaysData() {
  const today = new Date().toLocaleDateString("en-CA");
  let log = [], isGym = true;
  try {
    const done = JSON.parse(localStorage.getItem(`day_${today}`));
    const live = JSON.parse(localStorage.getItem("macroTracker"));
    if (live && live.date === today) { log = live.log || []; isGym = live.isGym ?? true; }
    else if (done) { log = done.entries || []; isGym = done.isGym ?? true; }
  } catch { /* empty day */ }
  const totals = ["cal", "p", "c", "f"].reduce((t, k) => ({ ...t, [k]: log.reduce((a, e) => a + (e.macros?.[k] || 0), 0) }), {});
  return { date: today, isGym, totals, targets: getTargets(today, isGym) };
}

export default function SyncSettings() {
  const saved = getSyncSettings();
  const [token, setToken] = useState(saved.token);
  const [gistId, setGistId] = useState(saved.gistId);
  const [status, setStatus] = useState(getSyncStatus());
  const [busy, setBusy] = useState(false);
  const connected = Boolean(saved.token && saved.gistId);

  useEffect(() => {
    const on = () => setStatus(getSyncStatus());
    window.addEventListener("gist-sync-status", on);
    return () => window.removeEventListener("gist-sync-status", on);
  }, []);

  async function saveAndTest() {
    saveSyncSettings({ token, gistId });
    setGistId(getSyncSettings().gistId);
    setBusy(true);
    await pushToGist(todaysData());
    setBusy(false);
  }

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: 16 }}>
      <div style={box}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>Widget sync</div>
        <div style={{ fontSize: 13, color: "#777", lineHeight: 1.45 }}>
          Sends today's calorie and macro totals to your private gist each time you log, so the Home Screen widget can show them.
          Both values below stay on this phone only.
        </div>
      </div>

      <div style={box}>
        <label style={label} htmlFor="gist-token">GitHub token</label>
        <input id="gist-token" type="password" autoComplete="off" autoCapitalize="off" spellCheck={false}
          placeholder="ghp_…" value={token} onChange={e => setToken(e.target.value)} style={input} />
        <div style={{ height: 14 }} />
        <label style={label} htmlFor="gist-id">Gist ID or address</label>
        <input id="gist-id" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false}
          placeholder="https://gist.github.com/…" value={gistId} onChange={e => setGistId(e.target.value)} style={input} />
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button onClick={saveAndTest} disabled={busy || !token || !gistId}
            style={{ ...btn(!token || !gistId ? "#e5e5e5" : "#1e3a5f", !token || !gistId ? "#aaa" : "#fff") }}>
            {busy ? "Sending…" : "Save and send test"}
          </button>
          {connected && (
            <button onClick={() => { clearSyncSettings(); setToken(""); setGistId(""); setStatus(null); }} style={btn("#f3f3f3", "#c0392b")}>
              Disconnect
            </button>
          )}
        </div>
      </div>

      {status && (
        <div style={{ ...box, borderColor: status.ok ? "#bbf7d0" : "#fecaca", background: status.ok ? "#f0fdf4" : "#fef2f2" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: status.ok ? "#15803d" : "#b91c1c" }}>
            {status.ok ? "✓ Connected" : "✕ Not sent"}
          </div>
          <div style={{ fontSize: 13, color: "#555", marginTop: 4 }}>
            {status.message} · {new Date(status.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      )}
    </div>
  );
}
