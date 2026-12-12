// Arts Menoufia — data layer: collection specs + cached, paginated reads.
import { F, db, col, docRef, getAll, count, cached, dropCache, ms, todayKey, monthKey, linkInfo, now } from "./core.js?v=20261212a";

export const DEPTS_TTL = 5 * 60 * 1000;
export const PLANS_TTL = 10 * 60 * 1000;

/* Departments (cached: one read serves the whole session) */
export function loadDepartments(force = false) {
  if (force) dropCache("depts");
  return cached("depts", DEPTS_TTL, async () => {
    const list = await getAll("departments", { limit: 60 });
    return list.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name), "ar"));
  });
}

/* AI plans live in ai_plans/{free|monthly|yearly} */
export const DEFAULT_PLANS = {
  free: { id: "free", name: "المجاني", price: 0, durationDays: 0, dailyLimit: 5, features: ["٥ أسئلة يوميًا", "أسئلة دراسية", "تلخيص مختصر"], active: true },
  monthly: { id: "monthly", name: "بريميوم شهري", price: 50, durationDays: 30, dailyLimit: 60, features: ["٦٠ رسالة يوميًا", "تلخيص محاضرات", "شرح ملفات", "أسئلة تدريبية", "تنظيم مذاكرة"], active: true },
  yearly: { id: "yearly", name: "بريميوم سنوي", price: 450, durationDays: 365, dailyLimit: 60, features: ["كل مزايا الشهري", "سعر أقل", "أولوية في الدعم"], active: true },
};
export function loadPlans(force = false) {
  if (force) dropCache("plans");
  return cached("plans", PLANS_TTL, async () => {
    const out = { ...DEFAULT_PLANS };
    try {
      const snap = await F.getDocs(col("ai_plans"));
      for (const d of snap.docs) if (out[d.id]) out[d.id] = { ...out[d.id], ...d.data(), id: d.id };
    } catch (e) { /* rules or empty: defaults are fine */ }
    return out;
  });
}

/* Content collections the department manager and owner both edit */
export const LEVELS = [
  { value: "1", label: "الفرقة الأولى" }, { value: "2", label: "الفرقة الثانية" },
  { value: "3", label: "الفرقة الثالثة" }, { value: "4", label: "الفرقة الرابعة" },
];
export const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"].map((d) => ({ value: d, label: d }));
const F_LEVEL = { k: "level", label: "الفرقة", type: "level" };
const F_TITLE = { k: "title", label: "العنوان", req: true };

export const CONTENT = {
  files: {
    label: "الملفات", icon: "file", order: "createdAt",
    fields: [F_TITLE, F_LEVEL, { k: "subjectName", label: "المادة" }, { k: "description", label: "الوصف", type: "textarea" },
      { k: "url", label: "رابط الملف (PDF أو درايف)", type: "url", req: true }],
    title: (d) => d.title, sub: (d) => [d.subjectName, d.level && "الفرقة " + d.level].filter(Boolean).join(" · "), link: true,
  },
  lectures: {
    label: "المحاضرات", icon: "cap", order: "createdAt",
    fields: [F_TITLE, F_LEVEL, { k: "subjectName", label: "المادة" }, { k: "description", label: "الوصف", type: "textarea" },
      { k: "url", label: "رابط المحاضرة (اختياري)", type: "url" }],
    title: (d) => d.title, sub: (d) => [d.subjectName, d.level && "الفرقة " + d.level].filter(Boolean).join(" · "), link: true,
  },
  subjects: {
    label: "المواد", icon: "books", order: "name",
    fields: [{ k: "name", label: "اسم المادة", req: true }, { k: "code", label: "الكود" }, F_LEVEL, { k: "description", label: "وصف", type: "textarea" }],
    title: (d) => d.name, sub: (d) => [d.code, d.level && "الفرقة " + d.level].filter(Boolean).join(" · "),
  },
  lecture_schedules: {
    label: "جدول المحاضرات", icon: "calendar", order: "day",
    fields: [F_LEVEL, { k: "day", label: "اليوم", type: "select", options: DAYS, req: true }, { k: "startTime", label: "من", type: "time" },
      { k: "endTime", label: "إلى", type: "time" }, { k: "subjectName", label: "المادة", req: true }, { k: "place", label: "المكان" }],
    title: (d) => d.subjectName, sub: (d) => [d.day, d.startTime && d.startTime + (d.endTime ? " - " + d.endTime : ""), d.place].filter(Boolean).join(" · "),
  },
  exam_schedules: {
    label: "جدول الامتحانات", icon: "pencil", order: "date",
    fields: [F_LEVEL, { k: "subjectName", label: "المادة", req: true }, { k: "date", label: "التاريخ", type: "date", req: true },
      { k: "time", label: "الوقت", type: "time" }, { k: "place", label: "اللجنة/المكان" }, { k: "notes", label: "ملاحظات", type: "textarea" }],
    title: (d) => d.subjectName, sub: (d) => [d.date, d.time, d.place].filter(Boolean).join(" · "),
  },
  news: {
    label: "الأخبار", icon: "news", order: "createdAt",
    fields: [{ k: "title", label: "العنوان", req: true }, { k: "body", label: "الخبر", type: "textarea", req: true },
      { k: "pinned", label: "تثبيت في الأعلى", type: "check" }],
    title: (d) => d.title, sub: (d) => d.body, body: (d) => d.body,
  },
  activities: {
    label: "الأنشطة", icon: "sparkles", order: "createdAt",
    fields: [F_TITLE, { k: "body", label: "التفاصيل", type: "textarea" }, { k: "date", label: "التاريخ", type: "date" }, { k: "place", label: "المكان" }],
    title: (d) => d.title, sub: (d) => [d.date, d.place].filter(Boolean).join(" · "), body: (d) => d.body,
  },
  doctors: {
    label: "الدكاترة", icon: "users", order: "name",
    fields: [{ k: "name", label: "الاسم", req: true }, { k: "title", label: "الدرجة العلمية" }, { k: "subjectName", label: "المادة" },
      { k: "officeHours", label: "الساعات المكتبية" }, { k: "contact", label: "وسيلة تواصل" }],
    title: (d) => d.name, sub: (d) => [d.title, d.subjectName, d.officeHours].filter(Boolean).join(" · "),
  },
  books: {
    label: "الكتب", icon: "scroll", order: "createdAt",
    fields: [F_TITLE, { k: "author", label: "المؤلف" }, F_LEVEL, { k: "url", label: "رابط الكتاب", type: "url" }],
    title: (d) => d.title, sub: (d) => [d.author, d.level && "الفرقة " + d.level].filter(Boolean).join(" · "), link: true,
  },
};

/* Paginated read for one collection, scoped to a department. */
export async function page(name, { departmentId, level, pageSize = 12, cursor = null, orderField = "createdAt" } = {}) {
  const parts = [col(name)];
  if (departmentId) parts.push(F.where("departmentId", "==", departmentId));
  if (orderField) parts.push(F.orderBy(orderField, orderField === "name" || orderField === "day" || orderField === "date" ? "asc" : "desc"));
  if (cursor) parts.push(F.startAfter(cursor));
  parts.push(F.limit(pageSize));
  const snap = await F.getDocs(F.query(...parts));
  let items = snap.docs.map((d) => ({ id: d.id, ...d.data(), _ref: d.ref }));
  if (level) items = items.filter((x) => !x.level || String(x.level) === String(level));
  return { items, cursor: snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null };
}

/* Small lists: one read, sorted client-side (no composite indexes needed). */
export async function deptList(name, departmentId, limit = 120) {
  const items = await getAll(name, { where: [["departmentId", "==", departmentId]], limit });
  const spec = CONTENT[name];
  const key = spec?.order;
  if (key === "createdAt") items.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  else if (key === "date") items.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  else if (key === "day") items.sort((a, b) => DAYS.findIndex((d) => d.value === a.day) - DAYS.findIndex((d) => d.value === b.day));
  else if (key === "name") items.sort((a, b) => String(a.name || a.title || "").localeCompare(String(b.name || b.title || ""), "ar"));
  return items;
}

/* News: general (departmentId '') + own department, merged. */
export async function newsFor(departmentId, limit = 40) {
  const [general, own] = await Promise.all([
    getAll("news", { where: [["departmentId", "==", ""]], limit: 20 }).catch(() => []),
    departmentId ? getAll("news", { where: [["departmentId", "==", departmentId]], limit: 20 }).catch(() => []) : Promise.resolve([]),
  ]);
  return [...general, ...own].sort((a, b) => (b.pinned === true) - (a.pinned === true) || ms(b.createdAt) - ms(a.createdAt)).slice(0, limit);
}

export async function notificationsFor(uid, departmentId) {
  const q = (filters) => getAll("notifications", { where: filters, limit: 25 }).catch(() => []);
  const [all, dept, mine] = await Promise.all([
    q([["audience", "==", "all"]]),
    departmentId ? q([["audience", "==", "department"], ["departmentId", "==", departmentId]]) : [],
    q([["audience", "==", "user"], ["uid", "==", uid]]),
  ]);
  return [...all, ...dept, ...mine].sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 40);
}

/* Posts (community) */
export function watchPosts(cb, onErr, pageSize = 20) {
  const q = F.query(col("posts"), F.orderBy("createdAt", "desc"), F.limit(pageSize));
  return F.onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onErr);
}

/* AI usage + subscription state */
export const usageId = (uid) => uid;
export async function myUsage(uid) {
  const doc = await F.getDoc(docRef("ai_usage", uid)).catch(() => null);
  const data = doc && doc.exists() ? doc.data() : null;
  const day = todayKey();
  return { dayCount: data && data.day === day ? data.dayCount || 0 : 0, day, limit: data?.limit || 0 };
}
export async function mySubscription(uid) {
  const items = await getAll("subscriptions", { where: [["uid", "==", uid]], limit: 12 }).catch(() => []);
  return items.sort((a, b) => ms(b.createdAt) - ms(a.createdAt))[0] || null;
}
export async function myPayments(uid) {
  const items = await getAll("payments", { where: [["uid", "==", uid]], limit: 12 }).catch(() => []);
  return items.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
export async function submitPayment({ uid, email, name, planId, planName, amount, reference, code }) {
  return F.addDoc(col("payments"), {
    uid, email, name, planId, planName, amount: Number(amount) || 0, reference: reference || "",
    code: (code || "").toUpperCase(), method: "يدوي", status: "pending", month: monthKey(),
    createdAt: now(), kind: "request",
  });
}

/* Referral attribution (once per student, optional) */
export async function attributeReferral(uid, code, departmentId) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return { ok: true, skipped: true };
  const c = await F.getDoc(docRef("referral_codes", clean)).catch(() => null);
  if (!c || !c.exists() || c.data().active === false) return { ok: false, error: "الكود غير صحيح أو موقوف" };
  await F.setDoc(docRef("referral_attributions", uid), {
    code: clean, managerId: c.data().managerId || "", departmentId: c.data().departmentId || departmentId || "",
    createdAt: now(),
  });
  await F.updateDoc(docRef("users", uid), { referralCode: clean }).catch(() => {});
  return { ok: true, managerId: c.data().managerId };
}

/* Manager dashboard numbers: 4 cheap aggregation queries, no full collection scans */
export async function managerStats(managerId, departmentId) {
  const [students, files, subjects, conversions, code] = await Promise.all([
    count("users", [["departmentId", "==", departmentId]]).catch(() => 0),
    count("files", [["departmentId", "==", departmentId]]).catch(() => 0),
    count("subjects", [["departmentId", "==", departmentId]]).catch(() => 0),
    getAll("referral_conversions", { where: [["managerId", "==", managerId]], limit: 500 }).catch(() => []),
    getAll("referral_codes", { where: [["managerId", "==", managerId]], limit: 1 }).catch(() => []),
  ]);
  const months = {};
  for (const c of conversions) months[c.month || "—"] = (months[c.month || "—"] || 0) + 1;
  const reward = await F.getDoc(docRef("rewards", managerId)).catch(() => null);
  const r = reward && reward.exists() ? reward.data() : {};
  const earned = r.monthsEarned ?? Math.floor(conversions.length / 5);
  const used = r.monthsUsed ?? 0;
  return {
    students, files, subjects, conversions: conversions.length, months,
    code: code[0]?.id || code[0]?.code || "", earned, used, remaining: Math.max(0, earned - used),
  };
}

export { linkInfo };
