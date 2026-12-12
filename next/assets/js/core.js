// Arts Menoufia — core: Firebase init, DOM/UI helpers, formatting, link rules.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import * as A from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import * as F from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { icon, FAVICON } from "./icons.js?v=20261212a";

export const FB = {
  apiKey: "AIzaSyA3mSWBgVepGIcBv9kqLxsk9osYE59Xamo",
  authDomain: "next-step-c37e8.firebaseapp.com",
  projectId: "next-step-c37e8",
  storageBucket: "next-step-c37e8.firebasestorage.app",
  messagingSenderId: "539429445794",
  appId: "1:539429445794:web:5b2b503d352ff3ed2877fb",
};
export const PROJECT_ID = FB.projectId;
// Worker URL baked in so the assistant works before an owner edits settings.
export const AI_URL_FALLBACK = "https://arts-menoufia-ai.a86732309.workers.dev";
export const app = initializeApp(FB);
export const auth = A.getAuth(app);
export { A, F };

// Offline cache + fewer network reads. Falls back cleanly when IndexedDB is unavailable.
let _db;
try {
  _db = F.initializeFirestore(app, {
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
  });
} catch (e) {
  _db = F.getFirestore(app);
}
export const db = _db;

/* ---------- DOM ---------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid.nodeType ? kid : String(kid));
  return node;
}
export const clear = (node) => { while (node && node.firstChild) node.removeChild(node.firstChild); return node; };
export function field(label, input) {
  return el("label", { class: "field" }, el("span", { text: label }), input);
}
export function select(options, value, attrs = {}) {
  const s = el("select", attrs);
  for (const o of options) s.append(el("option", { value: o.value, text: o.label, selected: String(o.value) === String(value) }));
  if (value != null) s.value = value;
  return s;
}

/* ---------- states ---------- */
export const skeleton = (n = 3) => el("div", {}, ...Array.from({ length: n }, () => el("div", { class: "skel" })));
export const emptyState = (text, ic = "folder", action) =>
  el("div", { class: "state" }, el("span", { class: "ic" }, icon(ic, { size: 26 })), text, action || "");
export const errorState = (err, retry) =>
  el("div", { class: "state" }, el("span", { class: "ic" }, icon("alert", { size: 26 })), errorText(err),
    retry ? el("button", { class: "mini brand", text: "حاول تاني", onclick: retry }) : "");

const ERR = {
  "auth/invalid-credential": "البريد أو كلمة السر غير صحيحة",
  "auth/wrong-password": "كلمة السر غير صحيحة",
  "auth/user-not-found": "مفيش حساب بالبريد ده",
  "auth/email-already-in-use": "البريد ده متسجل بالفعل، جرّب تسجيل الدخول",
  "auth/weak-password": "كلمة السر 6 حروف على الأقل",
  "auth/invalid-email": "اكتب بريد إلكتروني صحيح",
  "auth/missing-password": "اكتب كلمة السر",
  "auth/too-many-requests": "محاولات كتير، استنى شوية وجرّب تاني",
  "auth/network-request-failed": "مشكلة في الاتصال بالإنترنت",
  "auth/operation-not-allowed": "تسجيل الدخول بالبريد مش مفعّل في Firebase",
  "permission-denied": "الصلاحية مرفوضة: الحساب ده مش مسموح له بالإجراء ده",
  "unavailable": "تعذر الاتصال بقاعدة البيانات، اتأكد من الإنترنت",
  "failed-precondition": "محتاج فهرس (index) في Firestore. افتح Console وشغّل الـ index المطلوب",
  "not-found": "العنصر مش موجود",
  "resource-exhausted": "ضغط على القاعدة، جرّب بعد لحظات",
  "unauthenticated": "لازم تسجل الدخول الأول",
};
export function errorText(e) {
  if (!e) return "حصل خطأ غير متوقع";
  const code = e.code || "";
  if (ERR[code]) return ERR[code];
  if (e.message && !/^Firebase:|^Missing or insufficient/.test(e.message)) return e.message;
  if (code) return "حصل خطأ (" + code + ")";
  return "حصل خطأ، جرّب تاني";
}

/* ---------- toast ---------- */
let toastBox;
export function toast(msg, kind = "") {
  if (!toastBox) { toastBox = el("div", { id: "toasts" }); document.body.append(toastBox); }
  const t = el("div", { class: "toast " + kind, text: msg });
  toastBox.append(t);
  setTimeout(() => { t.style.opacity = "0"; t.style.transition = "opacity .3s"; }, 3200);
  setTimeout(() => t.remove(), 3700);
}

/* ---------- dialog ---------- */
export function sheet(title, content, { okText = "تمام", cancelText = "إلغاء", onOk, danger } = {}) {
  const dlg = el("dialog", { class: "sheet" });
  const close = (val) => { dlg.close(); dlg.remove(); return val; };
  const inner = el("div", { class: "inner" }, el("h3", { text: title }), content);
  const actions = el("div", { class: "row", style: "margin-top:12px" });
  if (cancelText) actions.append(el("button", { class: "btn ghost", text: cancelText, onclick: () => close(false) }));
  if (okText) actions.append(el("button", { class: "btn" + (danger ? " danger" : ""), text: okText, onclick: async () => {
    try { if (onOk) await onOk(); close(true); } catch (e) { toast(errorText(e), "err"); }
  } }));
  inner.append(actions);
  dlg.append(inner);
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
export const confirmDialog = (text, okText = "تأكيد") =>
  new Promise((resolve) => {
    const dlg = el("dialog", { class: "sheet" });
    const done = (v) => { dlg.close(); dlg.remove(); resolve(v); };
    dlg.append(el("div", { class: "inner" },
      el("h3", { text: "تأكيد" }), el("p", { text }),
      el("div", { class: "row", style: "margin-top:12px" },
        el("button", { class: "btn ghost", text: "إلغاء", onclick: () => done(false) }),
        el("button", { class: "btn danger", text: okText, onclick: () => done(true) }))));
    document.body.append(dlg); dlg.showModal();
  });

/* ---------- formatting ---------- */
export const TZ = "Africa/Cairo";
export const ms = (v) => (!v ? 0 : typeof v === "number" ? v : typeof v.toMillis === "function" ? v.toMillis() : v.seconds ? v.seconds * 1000 : 0);
const dFmt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const dtFmt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: TZ });
const tFmt = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit", timeZone: TZ });
const rFmt = new Intl.RelativeTimeFormat("ar", { numeric: "auto" });
export const fmtDate = (v) => (ms(v) ? dFmt.format(new Date(ms(v))) : "—");
export const fmtDateTime = (v) => (ms(v) ? dtFmt.format(new Date(ms(v))) : "—");
export const fmtTime = (v) => (ms(v) ? tFmt.format(new Date(ms(v))) : "—");
export function relTime(v) {
  const t = ms(v); if (!t) return "";
  const diff = Math.round((t - Date.now()) / 60000);
  if (Math.abs(diff) < 60) return rFmt.format(diff, "minute");
  if (Math.abs(diff) < 1440) return rFmt.format(Math.round(diff / 60), "hour");
  return rFmt.format(Math.round(diff / 1440), "day");
}
export const todayKey = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const monthKey = (d = new Date()) => todayKey(d).slice(0, 7);
export const num = (v) => (v === 0 || v ? Number(v).toLocaleString("ar-EG") : "٠");

/* ---------- external links (PDF / Drive) ---------- */
export function linkInfo(raw) {
  const url = String(raw || "").trim();
  if (!url) return { valid: false, error: "مفيش رابط" };
  if (!/^https:\/\//i.test(url)) return { valid: false, error: "الرابط لازم يبدأ بـ https" };
  if (url.length > 2048) return { valid: false, error: "الرابط طويل جدًا" };
  let u;
  try { u = new URL(url); } catch { return { valid: false, error: "الرابط غير صحيح" }; }
  if (!u.hostname.includes(".")) return { valid: false, error: "الرابط غير صحيح" };
  const host = u.hostname.replace(/^www\./, "");
  let kind = "web", preview = url, download = url;
  const driveFile = u.pathname.match(/\/file\/d\/([\w-]{10,})/);
  const driveOpen = u.searchParams.get("id");
  const driveId = driveFile ? driveFile[1] : /drive\.google\.com$/.test(host) && driveOpen ? driveOpen : null;
  if (host === "drive.google.com" || host === "docs.google.com") {
    if (driveId) {
      kind = "drive";
      preview = `https://drive.google.com/file/d/${driveId}/preview`;
      download = `https://drive.google.com/uc?export=download&id=${driveId}`;
    } else if (/\/document\/d\//.test(u.pathname)) {
      kind = "docs"; preview = url;
    } else { kind = "drive-folder"; }
  } else if (/\.pdf($|\?)/i.test(url)) kind = "pdf";
  return { valid: true, kind, href: url, preview, download, host };
}
export const linkKindLabel = { drive: "درايف", pdf: "PDF", docs: "مستند", web: "رابط", "drive-folder": "مجلد درايف" };

/* ---------- firestore helpers ---------- */
export const now = () => F.serverTimestamp();
export const col = (name) => F.collection(db, name);
export const docRef = (name, id) => F.doc(db, name, id);
export async function getOne(name, id) {
  const s = await F.getDoc(docRef(name, id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
export async function getAll(name, { where = [], orderBy, dir = "desc", limit = 200 } = {}) {
  const parts = [col(name), ...where.map((w) => F.where(...w))];
  if (orderBy) parts.push(F.orderBy(orderBy, dir));
  parts.push(F.limit(limit));
  const snap = await F.getDocs(F.query(...parts));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function count(name, where = []) {
  const q = F.query(col(name), ...where.map((w) => F.where(...w)));
  const snap = await F.getCountFromServer(q);
  return snap.data().count;
}

/* ---------- session cache (fewer reads) ---------- */
const CACHE_KEY = "am_cache_v1";
const cache = (() => { try { return JSON.parse(sessionStorage.getItem(CACHE_KEY) || "{}"); } catch { return {}; } })();
export function cached(key, ttlMs, loader) {
  const hit = cache[key];
  if (hit && Date.now() - hit.at < ttlMs) return Promise.resolve(hit.v);
  return loader().then((v) => {
    cache[key] = { at: Date.now(), v };
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
    return v;
  });
}
export function dropCache(prefix = "") {
  for (const k of Object.keys(cache)) if (!prefix || k.startsWith(prefix)) delete cache[k];
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
}

/* ---------- theme ---------- */
export { icon, FAVICON };
export function initTheme() {
  const saved = (() => { try { return localStorage.getItem("am_theme"); } catch { return null; } })();
  const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}
export function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("am_theme", next); } catch {}
  return next;
}

/* ---------- profile / roles ---------- */
export const ROLES = { student: "طالب", manager: "مسؤول قسم", owner: "مالك المنصة" };
export function watchProfile(uid, cb, onErr) {
  return F.onSnapshot(docRef("users", uid), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null),
    (e) => onErr && onErr(e));
}
export async function ensureProfile(user, data) {
  const ref = docRef("users", user.uid);
  // A missing profile document is refused by the read rule, so a failed read means "create it".
  let snap = null;
  try { snap = await F.getDoc(ref); } catch (e) { snap = null; }
  if (snap && snap.exists()) return { id: snap.id, ...snap.data() };
  const profile = { name: data.name || (user.email || "").split("@")[0], email: user.email, role: "student",
    departmentId: data.departmentId || "", level: data.level || "1", status: "active",
    aiPlanId: "", aiExpiry: 0, createdAt: now() };
  try {
    await F.setDoc(ref, profile, { merge: true });
    return { id: user.uid, ...profile };
  } catch (e) {
    // Someone (another tab, or the snapshot self-heal) may have created it a moment ago:
    // a merge write then counts as an update and the role/status fields are refused.
    const again = await F.getDoc(ref).catch(() => null);
    if (again && again.exists()) return { id: again.id, ...again.data() };
    throw e;
  }
}
export function planActive(me) { return !!me && ms(me.aiExpiry) > Date.now(); }
