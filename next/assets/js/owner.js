// Arts Menoufia — owner console. Every write here is checked again by Firestore rules.
import { auth, db, A, F, $, el, clear, field, select, skeleton, emptyState, errorState, toast, sheet,
  confirmDialog, errorText, fmtDate, fmtDateTime, num, monthKey, initTheme, toggleTheme, watchProfile, ms, now,
  col, docRef, getOne, getAll, count, planActive, icon, FAVICON } from "./core.js?v=20261212a";
import * as D from "./data.js?v=20261212a";
import { buildForm, itemCard } from "./forms.js?v=20261212a";

initTheme();
const view = $("#view"), appbar = $("#appbar");
$("#btnTheme").onclick = () => { const t = toggleTheme(); const b = $("#btnTheme"); b.textContent = ""; b.append(icon(t === "dark" ? "sun" : "moon", { size: 19 })); };
const l=document.querySelector('link[rel="icon"]'); if(l) l.href=FAVICON;
const hb=document.querySelector("#btnHome"); if(hb){hb.textContent="";hb.append(icon("home",{size:19}));}
const S = { user: null, me: null, depts: [], plans: null, section: "overview" };

A.onAuthStateChanged(auth, (user) => {
  S.user = user;
  if (!user) return loginScreen();
  appbar.hidden = false;
  watchProfile(user.uid, async (me) => {
    S.me = me;
    if (!me || me.role !== "owner") return denied();
    if (!S.depts.length) S.depts = await D.loadDepartments(true).catch(() => []);
    S.plans = await D.loadPlans(true).catch(() => ({ ...D.DEFAULT_PLANS }));
    draw();
  }, (e) => { clear(view); view.append(errorState(e)); });
});

function loginScreen() {
  appbar.hidden = true;
  const email = el("input", { type: "email", placeholder: "بريد المالك" });
  const pass = el("input", { type: "password", placeholder: "كلمة السر" });
  const btn = el("button", { class: "btn", text: "دخول" });
  btn.onclick = async () => {
    btn.disabled = true;
    try { await A.signInWithEmailAndPassword(auth, email.value.trim(), pass.value); }
    catch (e) { toast(errorText(e), "err"); } finally { btn.disabled = false; }
  };
  clear(view);
  view.append(el("section", { class: "card hero", style: "margin-top:26px;text-align:center" },
    el("div", { class: "brandmark" }, icon("shield", { size: 32 })), el("h1", { text: "لوحة مالك المنصة" }),
    el("p", { class: "small", text: "كل الصلاحيات: الأقسام، المسؤولين، الباقات، المدفوعات والمكافآت" })),
    el("div", { class: "card" }, email, pass, btn));
}
function denied() {
  clear(view);
  view.append(el("div", { class: "card" }, el("h2", { text: "مش مسموح" }),
    el("p", { class: "small", text: "الصفحة دي لمالك المنصة فقط." }),
    el("button", { class: "btn ghost", text: "خروج", onclick: () => A.signOut(auth) })));
}

const SECTIONS = [
  ["overview", "chart", "نظرة عامة"], ["departments", "building", "الأقسام"], ["managers", "user", "المسؤولون"],
  ["users", "users", "المستخدمون"], ["plans", "sparkles", "الباقات"], ["payments", "card", "المدفوعات"],
  ["rewards", "gift", "المكافآت"], ["content", "folder", "المحتوى"], ["notices", "bell", "الإشعارات"],
  ["settings", "settings", "الإعدادات"], ["audit", "scroll", "السجل"],
];

function draw() {
  clear(view);
  const seg = el("div", { class: "seg", style: "margin-top:12px" });
  for (const [k, ic, label] of SECTIONS)
    seg.append(el("button", { "aria-pressed": String(S.section === k), onclick: () => { S.section = k; draw(); } },
      icon(ic, { size: 15 }), " " + label));
  const body = el("div");
  view.append(el("h1", { style: "margin:6px 4px 0", text: "لوحة المالك" }), seg, body);
  const fn = { overview: overview, departments: departments, managers: managers, users: users, plans: plans,
    payments: payments, rewards: rewards, content: content, notices: notices, settings: settings, audit: audit }[S.section];
  body.append(skeleton(3));
  fn().then((node) => { clear(body); body.append(node); }).catch((e) => { clear(body); body.append(errorState(e, draw)); });
}

/* ---------- overview ---------- */
async function overview() {
  const box = el("div");
  const [users, depts, managers, files, pending, subs] = await Promise.all([
    count("users").catch(() => 0), count("departments").catch(() => 0),
    count("users", [["role", "==", "manager"]]).catch(() => 0), count("files").catch(() => 0),
    getAll("payments", { where: [["status", "==", "pending"]], limit: 50 }).catch(() => []),
    count("subscriptions").catch(() => 0),
  ]);
  const grid = el("div", { class: "grid3" });
  for (const [n, l] of [[users, "مستخدم"], [depts, "قسم"], [managers, "مسؤول"], [files, "ملف"], [subs, "اشتراك"], [pending.length, "طلب دفع"]])
    grid.append(el("div", { class: "stat" }, el("span", { class: "n", text: num(n) }), el("span", { class: "l", text: l })));
  box.append(el("div", { class: "card" }, el("h2", { text: "أرقام المنصة" }), grid));
  if (pending.length) box.append(el("div", { class: "card" }, el("h2", { text: "طلبات دفع محتاجة مراجعة" }),
    el("p", { class: "small", text: pending.length + " طلب في انتظار المراجعة" }),
    el("button", { class: "btn", text: "افتح المدفوعات", onclick: () => { S.section = "payments"; draw(); } })));
  const singleBuild = /ArtsMenoufia/i.test(location.pathname);
  box.append(el("div", { class: "card" }, el("h2", { text: "روابط سريعة" }),
    singleBuild
      ? el("p", { class: "small", text: "نسخة الملف الواحد: تطبيق الطلاب في ArtsMenoufia.html ولوحة المسؤول في ArtsMenoufia-Manager.html." })
      : el("div", {}, el("a", { class: "btn ghost", href: "index.html", text: "تطبيق الطلاب" }),
          el("a", { class: "btn ghost", style: "margin-top:8px", href: "manager.html", text: "لوحة مسؤول القسم" }))));
  return box;
}

/* ---------- departments ---------- */
async function departments() {
  const box = el("div", { class: "card" });
  const name = el("input", { type: "text", placeholder: "اسم القسم" });
  const icon = el("input", { type: "text", placeholder: "أيقونة (إيموجي) مثل 🏛️" });
  const desc = el("textarea", { placeholder: "وصف مختصر" });
  const add = el("button", { class: "btn", text: "إضافة قسم" });
  add.onclick = async () => {
    if (!name.value.trim()) return toast("اكتب اسم القسم", "err");
    add.disabled = true;
    try {
      await F.addDoc(col("departments"), { name: name.value.trim(), icon: icon.value.trim() || "🏛️",
        description: desc.value.trim(), order: S.depts.length, active: true, createdAt: now() });
      S.depts = await D.loadDepartments(true); name.value = icon.value = desc.value = "";
      toast("تمت الإضافة", "ok"); draw();
    } catch (e) { toast(errorText(e), "err"); } finally { add.disabled = false; }
  };
  const seed = el("button", { class: "btn ghost", text: "إضافة كل أقسام الكلية (١٤ قسم)" });
  seed.onclick = async () => {
    const names = ["اللغة العربية وآدابها", "اللغة الإنجليزية وآدابها", "اللغة الفرنسية وآدابها", "اللغة الألمانية وآدابها",
      "اللغة الفارسية وآدابها", "اللغة العبرية وآدابها", "التاريخ", "الجغرافيا", "الفلسفة", "علم النفس",
      "علم الاجتماع", "المكتبات والمعلومات", "الإعلام", "الآثار المصرية"];
    const have = new Set(S.depts.map((d) => d.name));
    seed.disabled = true;
    try {
      for (const [i, n] of names.entries()) {
        if (have.has(n)) continue;
        await F.addDoc(col("departments"), { name: n, icon: "🏛️", description: "", order: i, active: true, createdAt: now() });
      }
      S.depts = await D.loadDepartments(true); toast("تمت الإضافة", "ok"); draw();
    } catch (e) { toast(errorText(e), "err"); } finally { seed.disabled = false; }
  };
  box.append(el("h2", { text: "الأقسام" }), name, icon, desc, add, seed);
  const list = el("div");
  box.append(el("div", { class: "divider" }), list);
  if (!S.depts.length) list.append(emptyState("مفيش أقسام لسه", "building"));
  for (const d of S.depts) {
    list.append(el("div", { class: "item" },
      el("div", { class: "ic", text: d.icon || "🏛️" }),
      el("div", { class: "body" }, el("h3", { text: d.name }), el("p", { text: d.description || "" })),
      el("div", { class: "tail" },
        el("button", { class: "mini", text: "تعديل", onclick: () => deptSheet(d) }),
        el("button", { class: "mini", text: "حذف", onclick: async () => {
          if (!(await confirmDialog("تحذف قسم " + d.name + "؟ المحتوى المرتبط بيه مش هيتحذف تلقائيًا."))) return;
          try { await F.deleteDoc(docRef("departments", d.id)); S.depts = await D.loadDepartments(true); draw(); }
          catch (e) { toast(errorText(e), "err"); }
        } }))));
  }
  return box;
}
function deptSheet(d) {
  const name = el("input", { type: "text", value: d.name || "" });
  const icon = el("input", { type: "text", value: d.icon || "" });
  const desc = el("textarea", { value: d.description || "" });
  sheet("تعديل القسم", el("div", {}, field("الاسم", name), field("الأيقونة", icon), field("الوصف", desc)), {
    okText: "حفظ",
    onOk: async () => {
      await F.updateDoc(docRef("departments", d.id), { name: name.value.trim(), icon: icon.value.trim(), description: desc.value.trim(), updatedAt: now() });
      S.depts = await D.loadDepartments(true); draw(); toast("تم الحفظ", "ok");
    },
  });
}

/* ---------- managers ---------- */
async function managers() {
  const box = el("div", { class: "card" });
  box.append(el("h2", { text: "إضافة مسؤول قسم" }),
    el("p", { class: "small", text: "المسؤول لازم يكون عنده حساب في التطبيق الأول. المالك فقط يضيف المسؤولين." }));
  const email = el("input", { type: "email", placeholder: "بريد حساب المسؤول" });
  const dept = select([{ value: "", label: "اختر القسم" }, ...S.depts.map((d) => ({ value: d.id, label: d.name }))], "");
  const code = el("input", { type: "text", placeholder: "كود الإحالة مثل HISTORY10", style: "text-transform:uppercase" });
  const add = el("button", { class: "btn", text: "تعيين مسؤول" });
  add.onclick = async () => {
    const mail = email.value.trim().toLowerCase();
    const c = code.value.trim().toUpperCase();
    if (!mail || !dept.value) return toast("اكتب البريد واختار القسم", "err");
    if (!/^[A-Z0-9_-]{4,20}$/.test(c)) return toast("الكود 4-20 حرف/رقم بدون مسافات", "err");
    add.disabled = true;
    try {
      const found = await getAll("users", { where: [["email", "==", mail]], limit: 1 });
      if (!found.length) throw new Error("مفيش حساب بالبريد ده — لازم الطالب يعمل حساب الأول");
      const u = found[0];
      const exists = await getOne("referral_codes", c);
      if (exists) throw new Error("الكود مستخدم بالفعل");
      await F.updateDoc(docRef("users", u.id), { role: "manager", departmentId: dept.value, referralCode: c, status: "active", updatedAt: now() });
      await F.setDoc(docRef("referral_codes", c), { managerId: u.id, departmentId: dept.value, managerName: u.name || mail,
        active: true, createdAt: now(), createdBy: S.user.uid });
      await F.setDoc(docRef("rewards", u.id), { conversions: 0, monthsEarned: 0, monthsUsed: 0, monthsRemaining: 0, updatedAt: now() }, { merge: true });
      await log("manager.add", u.id, { code: c, departmentId: dept.value });
      email.value = code.value = ""; toast("تم تعيين المسؤول", "ok"); draw();
    } catch (e) { toast(errorText(e), "err"); } finally { add.disabled = false; }
  };
  box.append(email, field("القسم", dept), field("كود الإحالة", code), add);

  const list = el("div");
  box.append(el("div", { class: "divider" }), el("h3", { text: "المسؤولون الحاليون" }), list);
  const mgrs = await getAll("users", { where: [["role", "==", "manager"]], limit: 100 }).catch(() => []);
  if (!mgrs.length) list.append(emptyState("مفيش مسؤولين لسه", "user"));
  for (const m of mgrs) {
    const d = S.depts.find((x) => x.id === m.departmentId);
    list.append(el("div", { class: "item" },
      el("div", { class: "ic" }, icon("user", { size: 20 })),
      el("div", { class: "body" }, el("h3", { text: m.name || m.email }),
        el("p", { text: (d?.name || "بدون قسم") + " · كود: " + (m.referralCode || "—") }),
        el("small", { text: planActive(m) ? "AI لحد " + fmtDate(m.aiExpiry) : "بدون اشتراك AI" })),
      el("div", { class: "tail" },
        el("button", { class: "mini", text: "إيقاف", onclick: async () => {
          if (!(await confirmDialog("توقف صلاحيات " + (m.name || m.email) + "؟"))) return;
          try {
            await F.updateDoc(docRef("users", m.id), { role: "student", status: "active", updatedAt: now() });
            if (m.referralCode) await F.updateDoc(docRef("referral_codes", m.referralCode), { active: false });
            await log("manager.remove", m.id, { code: m.referralCode || "" });
            toast("تم الإيقاف", "ok"); draw();
          } catch (e) { toast(errorText(e), "err"); }
        } }))));
  }
  return box;
}

/* ---------- users ---------- */
async function users() {
  const box = el("div", { class: "card" });
  const q = el("input", { type: "search", placeholder: "ابحث بالبريد الإلكتروني بالظبط" });
  const search = el("button", { class: "btn ghost", text: "بحث" });
  const out = el("div");
  box.append(el("h2", { text: "المستخدمون" }), q, search, out);
  const find = async () => {
    const mail = q.value.trim().toLowerCase();
    if (!mail) return;
    clear(out); out.append(skeleton(2));
    try {
      const found = await getAll("users", { where: [["email", "==", mail]], limit: 5 });
      clear(out);
      if (!found.length) return out.append(emptyState("مفيش مستخدم بالبريد ده", "users"));
      for (const u of found) out.append(userCard(u));
    } catch (e) { clear(out); out.append(errorState(e)); }
  };
  search.onclick = find;
  q.onkeydown = (e) => e.key === "Enter" && find();
  const recent = await getAll("users", { where: [["role", "==", "owner"]], limit: 5 }).catch(() => []);
  if (recent.length) {
    out.append(el("h3", { text: "المالكون" }));
    for (const u of recent) out.append(userCard(u));
  }
  return box;
}
function userCard(u) {
  const d = S.depts.find((x) => x.id === u.departmentId);
  const card = el("div", { class: "item" },
    el("div", { class: "ic" }, icon(u.role === "owner" ? "shield" : u.role === "manager" ? "user" : "cap", { size: 20 })),
    el("div", { class: "body" }, el("h3", { text: u.name || u.email }),
      el("p", { text: (u.email || "") + " · " + (d?.name || "بدون قسم") }),
      el("small", { text: `الدور: ${["owner", "manager", "student"].includes(u.role) ? { owner: "مالك", manager: "مسؤول", student: "طالب" }[u.role] : u.role} · AI: ${planActive(u) ? fmtDate(u.aiExpiry) : "مجاني"}` })),
    el("div", { class: "tail" },
      el("button", { class: "mini", text: "تمديد ٣٠ يوم", onclick: async () => {
        try {
          const base = Math.max(ms(u.aiExpiry), Date.now());
          await F.updateDoc(docRef("users", u.id), { aiExpiry: base + 30 * 864e5, aiPlanId: u.aiPlanId || "monthly", updatedAt: now() });
          await log("user.extend", u.id, { days: 30 });
          toast("تم التمديد", "ok");
        } catch (e) { toast(errorText(e), "err"); }
      } }),
      el("button", { class: "mini", text: u.status === "disabled" ? "تفعيل" : "إيقاف", onclick: async () => {
        try {
          await F.updateDoc(docRef("users", u.id), { status: u.status === "disabled" ? "active" : "disabled", updatedAt: now() });
          await log("user.status", u.id, { status: u.status === "disabled" ? "active" : "disabled" });
          toast("تم", "ok");
        } catch (e) { toast(errorText(e), "err"); }
      } })));
  return card;
}

/* ---------- plans ---------- */
async function plans() {
  const box = el("div");
  const current = await D.loadPlans(true);
  for (const key of ["free", "monthly", "yearly"]) {
    const p = current[key];
    const card = el("div", { class: "card" });
    const price = el("input", { type: "number", value: p.price ?? 0, placeholder: "السعر بالجنيه" });
    const days = el("input", { type: "number", value: p.durationDays ?? 0, placeholder: "المدة بالأيام" });
    const limit = el("input", { type: "number", value: p.dailyLimit ?? 5, placeholder: "الحد اليومي للرسائل" });
    const features = el("textarea", { placeholder: "المميزات، كل ميزة في سطر", value: (p.features || []).join("\n") });
    const save = el("button", { class: "btn", text: "حفظ الباقة" });
    save.onclick = async () => {
      save.disabled = true;
      try {
        await F.setDoc(docRef("ai_plans", key), { name: p.name, price: Number(price.value) || 0,
          durationDays: Number(days.value) || 0, dailyLimit: Number(limit.value) || 5,
          features: features.value.split("\n").map((s) => s.trim()).filter(Boolean), active: true, updatedAt: now() }, { merge: true });
        await D.loadPlans(true); await log("plan.update", key, { price: price.value, limit: limit.value });
        toast("تم الحفظ", "ok");
      } catch (e) { toast(errorText(e), "err"); } finally { save.disabled = false; }
    };
    card.append(el("h2", { text: p.name || key }), field("السعر (جنيه)", price), field("المدة (أيام)", days),
      field("الحد اليومي", limit), field("المميزات", features), save);
    box.append(card);
  }
  return box;
}

/* ---------- payments ---------- */
async function payments() {
  const box = el("div");
  const all = await getAll("payments", { limit: 100 }).catch(() => []);
  const pending = all.filter((p) => p.status === "pending").sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
  const done = all.filter((p) => p.status !== "pending").sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 30);
  const pendCard = el("div", { class: "card" }, el("h2", { text: "طلبات في انتظار المراجعة" }));
  if (!pending.length) pendCard.append(emptyState("مفيش طلبات جديدة", "card"));
  for (const p of pending) pendCard.append(paymentRow(p, true));
  box.append(pendCard);
  const histCard = el("div", { class: "card" }, el("h2", { text: "آخر العمليات" }));
  if (!done.length) histCard.append(emptyState("مفيش عمليات مسجلة", "scroll"));
  for (const p of done) histCard.append(paymentRow(p, false));
  box.append(histCard);
  return box;
}

const STATUS_AR = { pending: "قيد المراجعة", paid: "مدفوع", refunded: "مسترد", canceled: "ملغي" };
function paymentRow(p, actions) {
  const row = el("div", { class: "item" },
    el("div", { class: "ic" }, icon("card", { size: 20 })),
    el("div", { class: "body" },
      el("h3", { text: (p.name || p.email || p.uid) + " — " + (p.planName || p.planId || "") }),
      el("p", { text: `عملية: ${p.reference || "—"} · ${p.amount || 0} ج · ${fmtDateTime(p.createdAt)}` }),
      el("small", { text: (p.code ? "كود: " + p.code + " · " : "") + (STATUS_AR[p.status] || p.status) })),
    el("div", { class: "tail" }));
  if (actions) {
    row.querySelector(".tail").append(
      el("button", { class: "mini brand", text: "تأكيد وتفعيل", onclick: async () => {
        if (!(await confirmDialog("تفعيل الاشتراك لـ " + (p.email || p.uid) + "؟"))) return;
        try { await approvePayment(p); toast("تم التفعيل", "ok"); draw(); } catch (e) { toast(errorText(e), "err"); }
      } }),
      el("button", { class: "mini", text: "إلغاء", onclick: async () => {
        try { await F.updateDoc(docRef("payments", p.id), { status: "canceled", reviewedAt: now(), reviewedBy: S.user.uid }); toast("اتلغى", "ok"); draw(); }
        catch (e) { toast(errorText(e), "err"); }
      } }));
  } else if (p.status === "paid") {
    row.querySelector(".tail").append(el("button", { class: "mini", text: "استرداد", onclick: async () => {
      if (!(await confirmDialog("تسجيل استرداد؟ هيتخصم الشهر من اشتراك الطالب ومن مكافآت المسؤول."))) return;
      try { await refundPayment(p); toast("تم الاسترداد", "ok"); draw(); } catch (e) { toast(errorText(e), "err"); }
    } }));
  }
  return row;
}

async function approvePayment(p) {
  const plan = S.plans[p.planId] || D.DEFAULT_PLANS[p.planId] || { durationDays: 30 };
  const days = Number(plan.durationDays) || 30;
  const userRef = docRef("users", p.uid);
  const payRef = docRef("payments", p.id);
  const convRef = docRef("referral_conversions", p.id);
  const code = String(p.code || "").toUpperCase();
  await F.runTransaction(db, async (tx) => {
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists()) throw new Error("حساب الطالب مش موجود");
    const codeSnap = code ? await tx.get(docRef("referral_codes", code)) : null;
    const convSnap = await tx.get(convRef);
    const managerId = codeSnap && codeSnap.exists() && codeSnap.data().active !== false ? codeSnap.data().managerId : "";
    const rewardSnap = managerId ? await tx.get(docRef("rewards", managerId)) : null;
    const u = uSnap.data();
    const expiry = Math.max(ms(u.aiExpiry), Date.now()) + days * 864e5;
    tx.update(userRef, { aiPlanId: p.planId, aiExpiry: expiry, updatedAt: now() });
    tx.update(payRef, { status: "paid", reviewedAt: now(), reviewedBy: S.user.uid, planName: plan.name || p.planId, amount: Number(p.amount) || 0 });
    tx.set(doc(col("subscriptions")), { uid: p.uid, email: p.email || u.email || "", planId: p.planId, planName: plan.name || p.planId,
      status: "active", startedAt: now(), expiresAt: expiry, source: "payment", paymentId: p.id,
      amount: Number(p.amount) || 0, month: p.month || monthKey(), createdAt: now() });
    if (managerId && !convSnap.exists()) {
      tx.set(convRef, { managerId, code, uid: p.uid, paymentId: p.id, planId: p.planId,
        amount: Number(p.amount) || 0, month: p.month || monthKey(), counted: true, createdAt: now() });
      const r = rewardSnap && rewardSnap.exists() ? rewardSnap.data() : { conversions: 0, monthsUsed: 0 };
      const conversions = (r.conversions || 0) + 1;
      const earned = Math.floor(conversions / 5);
      const used = r.monthsUsed || 0;
      tx.set(docRef("rewards", managerId), { conversions, monthsEarned: earned, monthsUsed: used,
        monthsRemaining: Math.max(0, earned - used), updatedAt: now() }, { merge: true });
      tx.set(doc(col("reward_transactions")), { managerId, type: "earn", months: 0, note: "اشتراك ناجح " + p.id,
        paymentId: p.id, conversions, createdAt: now(), createdBy: S.user.uid });
    }
  });
  await log("payment.approve", p.id, { uid: p.uid, planId: p.planId, days, code });
}

async function refundPayment(p) {
  const plan = S.plans[p.planId] || D.DEFAULT_PLANS[p.planId] || { durationDays: 30 };
  const days = Number(plan.durationDays) || 30;
  const userRef = docRef("users", p.uid);
  const convRef = docRef("referral_conversions", p.id);
  await F.runTransaction(db, async (tx) => {
    const uSnap = await tx.get(userRef);
    const convSnap = await tx.get(convRef);
    const managerId = convSnap.exists() ? convSnap.data().managerId : "";
    const rewardSnap = managerId ? await tx.get(docRef("rewards", managerId)) : null;
    if (uSnap.exists()) {
      const u = uSnap.data();
      const expiry = Math.max(Date.now(), ms(u.aiExpiry) - days * 864e5);
      tx.update(userRef, { aiExpiry: expiry, updatedAt: now() });
    }
    tx.update(docRef("payments", p.id), { status: "refunded", refundedAt: now(), reviewedBy: S.user.uid });
    if (convSnap.exists()) {
      tx.delete(convRef);
      if (managerId && rewardSnap && rewardSnap.exists()) {
        const r = rewardSnap.data();
        const conversions = Math.max(0, (r.conversions || 0) - 1);
        const earned = Math.floor(conversions / 5);
        const used = r.monthsUsed || 0;
        tx.set(docRef("rewards", managerId), { conversions, monthsEarned: earned, monthsUsed: used,
          monthsRemaining: Math.max(0, earned - used), updatedAt: now() }, { merge: true });
        tx.set(doc(col("reward_transactions")), { managerId, type: "adjust", months: 0,
          note: "استرداد العملية " + p.id, paymentId: p.id, conversions, createdAt: now(), createdBy: S.user.uid });
      }
    }
  });
  await log("payment.refund", p.id, { uid: p.uid });
}

/* ---------- rewards ---------- */
async function rewards() {
  const box = el("div", { class: "card" });
  box.append(el("h2", { text: "مكافآت المسؤولين" }),
    el("p", { class: "small", text: "كل ٥ اشتراكات مدفوعة وناجحة بكود المسؤول = شهر مجاني. المكافآت تراكمية ولا تُصفّر." }));
  const mgrs = await getAll("users", { where: [["role", "==", "manager"]], limit: 100 }).catch(() => []);
  if (!mgrs.length) return box.append(emptyState("مفيش مسؤولين", "gift"));
  for (const m of mgrs) {
    const r = (await getOne("rewards", m.id).catch(() => null)) || { conversions: 0, monthsEarned: 0, monthsUsed: 0, monthsRemaining: 0 };
    const d = S.depts.find((x) => x.id === m.departmentId);
    box.append(el("div", { class: "item" },
      el("div", { class: "ic" }, icon("gift", { size: 20 })),
      el("div", { class: "body" }, el("h3", { text: m.name || m.email }),
        el("p", { text: (d?.name || "") + " · كود " + (m.referralCode || "—") }),
        el("small", { text: `اشتراكات: ${num(r.conversions || 0)} · مكتسب: ${num(r.monthsEarned || 0)} · مستخدم: ${num(r.monthsUsed || 0)} · متبقي: ${num(r.monthsRemaining || 0)}` })),
      el("div", { class: "tail" },
        el("button", { class: "mini brand", text: "استخدام شهر", onclick: async () => {
          if ((r.monthsRemaining || 0) < 1) return toast("مفيش شهور متبقية", "err");
          if (!(await confirmDialog("تحوّل شهر مكافأة لاشتراك المسؤول ٣٠ يوم؟"))) return;
          try {
            const base = Math.max(ms(m.aiExpiry), Date.now());
            await F.updateDoc(docRef("users", m.id), { aiExpiry: base + 30 * 864e5, aiPlanId: m.aiPlanId || "monthly", updatedAt: now() });
            await F.updateDoc(docRef("rewards", m.id), { monthsUsed: (r.monthsUsed || 0) + 1,
              monthsRemaining: Math.max(0, (r.monthsRemaining || 0) - 1), updatedAt: now() }, { merge: true });
            await F.addDoc(col("reward_transactions"), { managerId: m.id, type: "use", months: 1, note: "شهر مجاني للمسؤول", createdAt: now(), createdBy: S.user.uid });
            await log("reward.use", m.id, {});
            toast("تم التفعيل", "ok"); draw();
          } catch (e) { toast(errorText(e), "err"); }
        } }))));
  }
  return box;
}

/* ---------- content review ---------- */
async function content() {
  const box = el("div", { class: "card" });
  box.append(el("h2", { text: "مراجعة المحتوى" }), el("p", { class: "small", text: "تشوف محتوى أي قسم وتحذف المخالف." }));
  const dept = select([{ value: "", label: "كل الأقسام" }, ...S.depts.map((d) => ({ value: d.id, label: d.name }))], S.depts[0]?.id || "");
  const kind = select(Object.keys(D.CONTENT).map((k) => ({ value: k, label: D.CONTENT[k].label })), "files");
  const out = el("div");
  box.append(field("القسم", dept), field("النوع", kind), out);
  const paint = async () => {
    clear(out); out.append(skeleton(2));
    try {
      const items = dept.value ? await D.deptList(kind.value, dept.value, 60) : await getAll(kind.value, { limit: 40 });
      clear(out);
      if (!items.length) return out.append(emptyState("مفيش محتوى", D.CONTENT[kind.value].icon));
      for (const it of items) out.append(itemCard(kind.value, it, {
        onDelete: async () => {
          if (!(await confirmDialog("تحذف العنصر ده؟"))) return;
          try { await F.deleteDoc(docRef(kind.value, it.id)); await log("content.delete", kind.value + "/" + it.id, {}); toast("اتحذف", "ok"); paint(); }
          catch (e) { toast(errorText(e), "err"); }
        },
      }));
    } catch (e) { clear(out); out.append(errorState(e, paint)); }
  };
  dept.onchange = paint; kind.onchange = paint;
  paint();
  return box;
}

/* ---------- notifications ---------- */
async function notices() {
  const box = el("div", { class: "card" });
  const audience = select([{ value: "all", label: "كل الطلاب" }, { value: "department", label: "قسم معين" }, { value: "user", label: "طالب معين" }], "all");
  const dept = select(S.depts.map((d) => ({ value: d.id, label: d.name })), S.depts[0]?.id || "");
  const userMail = el("input", { type: "email", placeholder: "بريد الطالب" });
  const title = el("input", { type: "text", placeholder: "العنوان" });
  const body = el("textarea", { placeholder: "نص الإشعار" });
  const send = el("button", { class: "btn", text: "إرسال" });
  const deptWrap = field("القسم", dept), userWrap = field("بريد الطالب", userMail);
  deptWrap.hidden = true; userWrap.hidden = true;
  audience.onchange = () => { deptWrap.hidden = audience.value !== "department"; userWrap.hidden = audience.value !== "user"; };
  send.onclick = async () => {
    if (!body.value.trim()) return toast("اكتب نص الإشعار", "err");
    send.disabled = true;
    try {
      const payload = { audience: audience.value, title: title.value.trim() || "إشعار", body: body.value.trim(), createdAt: now(), createdBy: S.user.uid };
      if (audience.value === "department") payload.departmentId = dept.value;
      if (audience.value === "user") {
        const found = await getAll("users", { where: [["email", "==", userMail.value.trim().toLowerCase()]], limit: 1 });
        if (!found.length) throw new Error("مفيش طالب بالبريد ده");
        payload.uid = found[0].id;
      }
      await F.addDoc(col("notifications"), payload);
      await log("notice.send", audience.value, { title: payload.title });
      title.value = body.value = ""; toast("اتبعت", "ok");
    } catch (e) { toast(errorText(e), "err"); } finally { send.disabled = false; }
  };
  box.append(el("h2", { text: "إشعار" }), field("المرسل إليهم", audience), deptWrap, userWrap, field("العنوان", title), field("النص", body), send);

  const list = el("div");
  box.append(el("div", { class: "divider" }), el("h3", { text: "آخر الإشعارات" }), list);
  const notes = await getAll("notifications", { limit: 20 }).catch(() => []);
  if (!notes.length) list.append(emptyState("مفيش إشعارات", "bell"));
  for (const n of notes.sort((a, b) => ms(b.createdAt) - ms(a.createdAt)))
    list.append(el("div", { class: "kv" }, el("span", { text: n.title + " · " + (n.audience === "all" ? "الكل" : n.audience === "department" ? (S.depts.find((d) => d.id === n.departmentId)?.name || "قسم") : "طالب") }), el("b", { text: fmtDate(n.createdAt) })));
  return box;
}

/* ---------- settings ---------- */
async function settings() {
  const box = el("div", { class: "card" });
  const cfg = (await getOne("settings", "app").catch(() => null)) || {};
  const worker = el("input", { type: "url", placeholder: "https://your-worker.workers.dev", value: cfg.aiWorkerUrl || "" });
  const support = el("input", { type: "text", placeholder: "وسيلة تواصل الدعم (واتساب/بريد)", value: cfg.supportContact || "" });
  const pay = el("input", { type: "text", placeholder: "رقم المحفظة للدفع (فودافون كاش/إنستاباي)", value: cfg.paymentInfo || "" });
  const save = el("button", { class: "btn", text: "حفظ الإعدادات" });
  save.onclick = async () => {
    save.disabled = true;
    try {
      await F.setDoc(docRef("settings", "app"), { aiWorkerUrl: worker.value.trim().replace(/\/$/, ""), supportContact: support.value.trim(),
        paymentInfo: pay.value.trim(), updatedAt: now() }, { merge: true });
      await log("settings.update", "app", {});
      toast("تم الحفظ", "ok");
    } catch (e) { toast(errorText(e), "err"); } finally { save.disabled = false; }
  };
  const status = el("p", { class: "small", text: "الحالة: لسه متجربش" });
  const test = el("button", { class: "btn ghost", text: "اختبار الاتصال بالمساعد" });
  test.onclick = async () => {
    const u = worker.value.trim().replace(/\/$/, "");
    if (!u) return toast("اكتب رابط الـ Worker الأول", "err");
    test.disabled = true; status.textContent = "بجرب…";
    try {
      const r = await fetch(u + "/health");
      const d = await r.json().catch(() => ({}));
      status.textContent = r.ok && d.ok ? "الحالة: متصل ✅ (" + (d.model || "") + ")" : "الحالة: رد غير متوقع (" + r.status + ")";
    } catch (e) { status.textContent = "الحالة: تعذر الوصول للرابط"; }
    finally { test.disabled = false; }
  };
  box.append(el("h2", { text: "إعدادات المنصة" }),
    el("p", { class: "small", text: "رابط الـ Worker اللي بيشيل مفتاح الذكاء الاصطناعي. المفتاح نفسه مش بيتحفظ هنا أبدًا — بيتخزن كـ secret على الـ Worker." }),
    field("رابط خدمة AI (Cloudflare Worker)", worker), test, status, field("الدعم", support), field("بيانات الدفع", pay), save);

  const srcTitle = el("input", { type: "text", placeholder: "اسم المصدر الرسمي" });
  const srcUrl = el("input", { type: "url", placeholder: "https://..." });
  const addSrc = el("button", { class: "btn ghost", text: "إضافة مصدر رسمي" });
  const srcList = el("div");
  addSrc.onclick = async () => {
    try {
      await F.addDoc(col("official_sources"), { title: srcTitle.value.trim(), url: srcUrl.value.trim(), createdAt: now(), createdBy: S.user.uid });
      srcTitle.value = srcUrl.value = ""; toast("تمت الإضافة", "ok"); paintSources();
    } catch (e) { toast(errorText(e), "err"); }
  };
  const paintSources = async () => {
    clear(srcList);
    const items = await getAll("official_sources", { limit: 30 }).catch(() => []);
    for (const s of items) srcList.append(el("div", { class: "kv" },
      el("a", { href: s.url, target: "_blank", rel: "noopener", text: s.title || s.url }),
      el("button", { class: "mini", text: "حذف", onclick: async () => {
        try { await F.deleteDoc(docRef("official_sources", s.id)); paintSources(); } catch (e) { toast(errorText(e), "err"); }
      } })));
  };
  box.append(el("div", { class: "divider" }), el("h3", { text: "المصادر الرسمية" }), srcTitle, srcUrl, addSrc, srcList);
  paintSources();
  return box;
}

/* ---------- audit ---------- */
async function audit() {
  const box = el("div", { class: "card" }, el("h2", { text: "سجل العمليات" }));
  const logs = await getAll("audit_logs", { limit: 40 }).catch(() => []);
  if (!logs.length) return box.append(emptyState("مفيش عمليات مسجلة", "scroll"));
  for (const l of logs.sort((a, b) => ms(b.createdAt) - ms(a.createdAt)))
    box.append(el("div", { class: "kv" }, el("span", { text: l.action + " · " + (l.target || "") }), el("b", { text: fmtDateTime(l.createdAt) })));
  return box;
}

async function log(action, target, details) {
  try {
    await F.addDoc(col("audit_logs"), { action, target: String(target || ""), details: details || {},
      actorUid: S.user.uid, actorRole: "owner", createdAt: now() });
  } catch {}
}
