// Arts Menoufia — AI proxy (Cloudflare Worker, free plan).
// Holds the Gemini key. Verifies the signed-in Firebase user, their plan and daily limit,
// increments usage in Firestore with the user's own token, then calls Gemini.
// Deploy: see worker/README.md. Secrets: GEMINI_API_KEY. Vars: FIREBASE_API_KEY, FIREBASE_PROJECT_ID, MODEL, ALLOWED_ORIGINS.

const DEFAULTS = { MODEL: "gemini-3.5-flash-lite", FIREBASE_PROJECT_ID: "next-step-c37e8" };
const PLAN_FALLBACK = { free: 5, monthly: 60, yearly: 60 };

const cors = (env) => ({
  "access-control-allow-origin": env.ALLOWED_ORIGINS || "*",
  "access-control-allow-headers": "authorization,content-type",
  "access-control-allow-methods": "POST,GET,OPTIONS",
  "access-control-max-age": "86400",
  vary: "origin",
});
const json = (env, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...cors(env) } });

const SYSTEM = `أنت مساعد مذاكرة لطلاب كلية الآداب بجامعة المنوفية.
أجب بالعربية المصرية المبسطة، بإجابة منظمة ومباشرة.
لو الطلب تلخيص محاضرة: لخّص في نقاط قصيرة ثم ٣ أسئلة مراجعة.
لو الطلب أسئلة تدريبية: اكتب أسئلة مع الإجابات في الآخر.
لو المعلومة غير مؤكدة قل ذلك بصراحة ولا تخترع مصادر.`;

function dayKeyTz(tz = "Africa/Cairo") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

async function fsGet(projectId, path, token) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${path}`, {
    headers: { authorization: "Bearer " + token },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("firestore_read_" + r.status);
  return r.json();
}

async function fsPatch(projectId, path, token, fields) {
  const mask = Object.keys(fields).map((k) => "updateMask.fieldPaths=" + encodeURIComponent(k)).join("&");
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${path}?${mask}`, {
    method: "PATCH",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  return r.ok;
}

const str = (f) => (f && (f.stringValue ?? f.integerValue ?? f.doubleValue ?? f.booleanValue)) ?? "";
const int = (f) => Number(str(f) || 0);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });
    if (url.pathname === "/health" || url.pathname === "/") {
      if (request.method === "GET") return json(env, { ok: true, service: "arts-menoufia-ai", model: env.MODEL || DEFAULTS.MODEL });
    }
    if (!["/ai", "/"].includes(url.pathname) || request.method !== "POST") return json(env, { error: "not_found" }, 404);

    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return json(env, { error: "لازم تسجل الدخول الأول" }, 401);

    const projectId = env.FIREBASE_PROJECT_ID || DEFAULTS.FIREBASE_PROJECT_ID;
    const apiKey = env.FIREBASE_API_KEY;
    if (!apiKey || !env.GEMINI_API_KEY) return json(env, { error: "الخدمة مش متهيأة على السيرفر" }, 503);

    let body;
    try { body = await request.json(); } catch { return json(env, { error: "طلب غير صحيح" }, 400); }
    const message = String(body.message || "").trim().slice(0, 6000);
    if (!message) return json(env, { error: "اكتب سؤالك" }, 400);

    // 1) verify the Firebase ID token
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: token }),
    });
    if (!lookup.ok) return json(env, { error: "الجلسة انتهت، سجل الدخول تاني" }, 401);
    const who = await lookup.json();
    const uid = who?.users?.[0]?.localId;
    if (!uid) return json(env, { error: "الجلسة غير صحيحة" }, 401);

    // 2) plan + limit from Firestore (read as the user; rules allow own profile)
    const userDoc = await fsGet(projectId, "users/" + uid, token);
    if (!userDoc) return json(env, { error: "ملف المستخدم مش موجود" }, 403);
    const u = userDoc.fields || {};
    if (str(u.status) === "disabled") return json(env, { error: "الحساب موقوف" }, 403);
    const expiry = int(u.aiExpiry);
    const planId = expiry > Date.now() ? (str(u.aiPlanId) || "monthly") : "free";
    let limit = PLAN_FALLBACK[planId] ?? PLAN_FALLBACK.free;
    const planDoc = await fsGet(projectId, "ai_plans/" + planId, token).catch(() => null);
    if (planDoc?.fields?.dailyLimit) limit = int(planDoc.fields.dailyLimit);

    // 3) usage today (Africa/Cairo day)
    const day = dayKeyTz();
    const month = day.slice(0, 7);
    const usageDoc = await fsGet(projectId, "ai_usage/" + uid, token).catch(() => null);
    const uf = usageDoc?.fields || {};
    const dayCount = str(uf.day) === day ? int(uf.dayCount) : 0;
    const monthCount = str(uf.month) === month ? int(uf.monthCount) : 0;
    const usage = { used: dayCount, limit };
    if (dayCount >= limit) return json(env, { error: "limit", usage }, 429);

    // 4) Gemini
    const model = env.MODEL || DEFAULTS.MODEL;
    const gen = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: message }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
      }),
    });
    if (!gen.ok) {
      const detail = await gen.text().catch(() => "");
      return json(env, { error: "خدمة الذكاء الاصطناعي مش متاحة دلوقتي", detail: detail.slice(0, 200) }, 502);
    }
    const g = await gen.json();
    const text = (g?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim()
      || "معلش، مقدرتش أطلع رد. جرّب تصيغ السؤال بشكل تاني.";

    // 5) count it (best effort, never blocks the answer)
    await fsPatch(projectId, "ai_usage/" + uid, token, {
      uid: { stringValue: uid }, day: { stringValue: day }, dayCount: { integerValue: String(dayCount + 1) },
      month: { stringValue: month }, monthCount: { integerValue: String(monthCount + 1) },
      limit: { integerValue: String(limit) }, updatedAt: { timestampValue: new Date().toISOString() },
    }).catch(() => false);

    return json(env, { text, usage: { used: dayCount + 1, limit }, plan: planId });
  },
};
