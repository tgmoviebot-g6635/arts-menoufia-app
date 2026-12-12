// Acceptance harness for the AI proxy. Runs the real handler against the real Firebase
// project and the real Gemini key, with no Cloudflare needed.
// usage: GEMINI_KEY_FILE=... node acceptance.mjs [workerUrl]
import { readFileSync } from "node:fs";
import worker from "./ai-proxy.js";

const KEY_FILE = process.env.GEMINI_KEY_FILE || "/home/sandbox/.vault/gemini-api-key-arts-menoufia-9bb436/password";
const FB_KEY = "AIzaSyA3mSWBgVepGIcBv9kqLxsk9osYE59Xamo";
const PROJECT = "next-step-c37e8";
const EMAIL = process.env.TEST_EMAIL || "qa.agent.arts@example.com";
const PASS = process.env.TEST_PASS || "Qa123456!";
const target = process.argv[2] || "";
const env = { FIREBASE_PROJECT_ID: PROJECT, FIREBASE_API_KEY: FB_KEY, MODEL: "gemini-3.5-flash-lite",
  ALLOWED_ORIGINS: "https://tgmoviebot-g6635.github.io", GEMINI_API_KEY: readFileSync(KEY_FILE, "utf8").trim() };

const call = async (path, opts = {}) => {
  const url = target ? target.replace(/\/$/, "") + path : "https://worker.local" + path;
  const req = new Request(url, opts);
  const res = target ? await fetch(req) : await worker.fetch(req, env);
  const body = await res.text();
  return { status: res.status, body: body.slice(0, 200), headers: res.headers };
};
const ok = (name, pass, detail) => console.log((pass ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));

const token = async () => {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB_KEY}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASS, returnSecureToken: true }) });
  const d = await r.json();
  if (!d.idToken) throw new Error("sign-in failed: " + JSON.stringify(d).slice(0, 120));
  return { idToken: d.idToken, uid: d.localId };
};
const usageOf = async (uid, idToken) => {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/ai_usage/${uid}`, { headers: { authorization: "Bearer " + idToken } });
  if (r.status === 404) return null;
  const d = await r.json();
  return d.fields ? { day: d.fields.day?.stringValue, count: Number(d.fields.dayCount?.integerValue || 0), limit: Number(d.fields.limit?.integerValue || 0) } : null;
};

const health = await call("/health");
ok("health returns ok", health.status === 200 && health.body.includes('"ok":true'), health.status + " " + health.body.slice(0, 60));

const anon = await call("/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hi" }) });
ok("anonymous is refused", anon.status === 401, anon.status + " " + anon.body);

const bogus = await call("/ai", { method: "POST", headers: { authorization: "Bearer not-a-token", "content-type": "application/json" }, body: JSON.stringify({ message: "hi" }) });
ok("bogus token is refused", bogus.status === 401, bogus.status + " " + bogus.body);

const pre = await call("/ai", { method: "OPTIONS" });
ok("CORS preflight allowed for the app origin", pre.status === 204 && (pre.headers.get("access-control-allow-origin") || "").includes("tgmoviebot"), pre.status + " " + pre.headers.get("access-control-allow-origin"));

const { idToken, uid } = await token();
console.log("test user uid " + uid.slice(0, 8) + "…");
const before = await usageOf(uid, idToken);
console.log("usage before: " + JSON.stringify(before));

const auth = { authorization: "Bearer " + idToken, "content-type": "application/json" };
const first = await call("/ai", { method: "POST", headers: auth, body: JSON.stringify({ message: "اكتب سطر واحد عن أهمية الخرائط للجغرافي." }) });
ok("entitled call reaches Gemini", first.status === 200 && first.body.includes('"text"'), first.status + " " + first.body.slice(0, 90));

// client tries to grant itself a bigger plan and limit
const spoof = await call("/ai", { method: "POST", headers: auth, body: JSON.stringify({ message: "اختبار", plan: "yearly", limit: 999, aiExpiry: 9999999999999 }) });
ok("client-sent plan/limit fields are ignored", spoof.status === 200 && spoof.body.includes('"plan":"free"'), spoof.status + " " + spoof.body.slice(0, 90));

// hammer until the cap
let last, calls = 0, hit429 = false;
for (let i = 0; i < 8; i++) {
  last = await call("/ai", { method: "POST", headers: auth, body: JSON.stringify({ message: "سؤال قصير" }) });
  calls++;
  if (last.status === 429) { hit429 = true; break; }
}
const after = await usageOf(uid, idToken);
ok("repeated requests stop at the per-user cap", hit429, "calls=" + calls + " last=" + last.status + " " + last.body.slice(0, 80));
ok("usage counter matches the cap", after && after.count === after.limit, JSON.stringify(after));
console.log("usage after: " + JSON.stringify(after));
