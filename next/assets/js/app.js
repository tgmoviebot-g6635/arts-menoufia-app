// Arts Menoufia — student app (single page, hash routes, lazy views).
import { auth, db, A, F, $, $$, el, clear, field, select, skeleton, emptyState, errorState, toast,
  sheet, confirmDialog, errorText, fmtDate, fmtDateTime, relTime, num, todayKey, monthKey, ms,
  linkInfo, initTheme, toggleTheme, cached, dropCache, watchProfile, ensureProfile, planActive, now,
  col, docRef, getOne, getAll, count, icon, FAVICON, AI_URL_FALLBACK } from "./core.js?v=20261212a";
import * as D from "./data.js?v=20261212a";
import { itemCard, linkButtons } from "./forms.js?v=20261212a";

initTheme();
const S = { healed: false, user: null, me: null, depts: [], plans: D.DEFAULT_PLANS, unsub: null, stopPosts: null, booted: false };
const view = $("#view");
const appbar = $("#appbar"), tabs = $("#tabs");

/* ---------------- auth screen ---------------- */
function authScreen() {
  appbar.hidden = true; tabs.hidden = true;
  clear(view);
  const tabIn = el("button", { text: "دخول", "aria-pressed": "true" });
  const tabUp = el("button", { text: "حساب جديد", "aria-pressed": "false" });
  const name = el("input", { type: "text", placeholder: "اسمك", autocomplete: "name" });
  const email = el("input", { type: "email", placeholder: "البريد الإلكتروني", autocomplete: "email", inputmode: "email" });
  const pass = el("input", { type: "password", placeholder: "كلمة السر", autocomplete: "current-password" });
  const dept = select([{ value: "", label: "اختر قسمك" }], "", { "aria-label": "القسم" });
  const level = select(D.LEVELS, "1", { "aria-label": "الفرقة" });
  const code = el("input", { type: "text", placeholder: "كود الإحالة (اختياري)", style: "text-transform:uppercase" });
  const loginBtn = el("button", { class: "btn", text: "دخول" });
  const signupBtn = el("button", { class: "btn", text: "إنشاء الحساب", hidden: true });
  const resetBtn = el("button", { class: "btn ghost", text: "نسيت كلمة السر؟" });
  const upOnly = [name, field("القسم", dept), field("الفرقة", level), field("كود الإحالة (اختياري)", code), signupBtn];
  const msg = el("p", { class: "small", role: "status", style: "min-height:1.4em;color:var(--err)" });

  const setMode = (up) => {
    tabUp.setAttribute("aria-pressed", String(up)); tabIn.setAttribute("aria-pressed", String(!up));
    upOnly.forEach((n) => (n.hidden = !up));
    loginBtn.hidden = up; resetBtn.hidden = up; msg.textContent = "";
  };
  tabIn.onclick = () => setMode(false); tabUp.onclick = () => setMode(true);
  setMode(false);

  const busy = async (btn, fn) => {
    btn.disabled = true; msg.textContent = "";
    try { await fn(); } catch (e) { msg.textContent = errorText(e); } finally { btn.disabled = false; }
  };
  loginBtn.onclick = () => busy(loginBtn, () => A.signInWithEmailAndPassword(auth, email.value.trim(), pass.value));
  resetBtn.onclick = () => busy(resetBtn, async () => {
    if (!email.value.trim()) throw new Error("اكتب بريدك الأول");
    await A.sendPasswordResetEmail(auth, email.value.trim());
    toast("بعتنا رابط إعادة تعيين كلمة السر على بريدك", "ok");
  });
  signupBtn.onclick = () => busy(signupBtn, async () => {
    if (!name.value.trim()) throw new Error("اكتب اسمك");
    if (dept.options.length > 1 && !dept.value) throw new Error("اختر قسمك");
    if (pass.value.length < 6) throw new Error("كلمة السر 6 حروف على الأقل");
    let cred;
    try { cred = await A.createUserWithEmailAndPassword(auth, email.value.trim(), pass.value); }
    catch (e) {
      if (e.code !== "auth/email-already-in-use") throw e;
      cred = await A.signInWithEmailAndPassword(auth, email.value.trim(), pass.value);
    }
    await ensureProfile(cred.user, { name: name.value.trim(), departmentId: dept.value, level: level.value });
    const c = code.value.trim().toUpperCase();
    if (c) {
      try { const r = await D.attributeReferral(cred.user.uid, c, dept.value); if (!r.ok) toast(r.error, "err"); }
      catch { toast("الكود مش اتسجل، تقدر تضيفه بعدين من حسابك", "err"); }
    }
  });

  const card = el("div", { class: "card hero", style: "margin-top:26px;text-align:center" },
    el("div", { class: "brandmark" }, icon("cap", { size: 34 })),
    el("h1", { text: "آداب المنوفية" }),
    el("p", { class: "small", text: "منصة طلاب كلية الآداب — جامعة المنوفية" }));
  const form = el("div", { class: "card" },
    el("div", { class: "seg" }, tabIn, tabUp),
    name, email, pass, ...upOnly.slice(1),
    loginBtn, signupBtn, resetBtn, msg);
  view.append(card, form, el("p", { class: "small", style: "text-align:center;margin-top:18px" },
    "لو نسيت بياناتك أو محتاج مساعدة، كلّم مسؤول قسمك."));

  D.loadDepartments().then((list) => {
    S.depts = list;
    clear(dept);
    dept.append(el("option", { value: "", text: "اختر قسمك" }));
    for (const d of list) dept.append(el("option", { value: d.id, text: (d.icon ? d.icon + " " : "") + d.name }));
  }).catch(() => toast("تعذر تحميل الأقسام، حدّث الصفحة", "err"));
}

/* ---------------- shell ---------------- */
function showShell() { appbar.hidden = false; tabs.hidden = false; }

function setNav(route) {
  for (const b of $$("#tabs button")) b.setAttribute("aria-current", b.dataset.route === route ? "page" : "false");
}

/* ---------------- boot ---------------- */
A.onAuthStateChanged(auth, async (user) => {
  S.user = user;
  if (S.unsub) { S.unsub(); S.unsub = null; }
  if (S.stopPosts) { S.stopPosts(); S.stopPosts = null; }
  if (!user) { S.me = null; authScreen(); return; }
  showShell();
  clear(view); view.append(skeleton(3));
  S.unsub = watchProfile(user.uid, async (me) => {
    if (!me) {
      // Auth user without a users/{uid} document (e.g. signed up before the rules were live): create it.
      try {
        me = await ensureProfile(user, {});
        toast("جهزنا ملفك الشخصي", "ok");
      } catch (e) {
        console.warn("[profile] cannot create profile", user.uid, e && e.code);
        clear(view);
        view.append(el("div", { class: "card" }, el("h2", { text: "تعذر تجهيز ملفك" }),
          el("p", { class: "small", text: e && e.code === "permission-denied"
            ? "الحساب موجود بس قاعدة البيانات رفضت إنشاء الملف الشخصي. اتأكد من نشر القواعد (rules) أو كلّم مسؤول القسم."
            : errorText(e) }),
          el("p", { class: "small mono", text: "uid: " + user.uid }),
          el("button", { class: "btn", text: "حاول تاني", onclick: () => location.reload() })));
        return;
      }
    }
    if (me.status === "disabled") {
      clear(view);
      view.append(el("div", { class: "card" }, el("h2", { text: "الحساب موقوف" }),
        el("p", { class: "small", text: "حسابك موقوف من إدارة المنصة. كلّم مسؤول قسمك أو مالك المنصة." }),
        el("button", { class: "btn ghost", text: "خروج", onclick: () => A.signOut(auth) })));
      return;
    }
    const first = !S.me;
    S.me = me;
    if (first) {
      D.loadDepartments().then((d) => (S.depts = d)).catch(() => {});
      D.loadPlans().then((p) => (S.plans = p)).catch(() => {});
      paintAvatar();
      D.notificationsFor(S.user.uid, me.departmentId).then((n) => { S.lastNoteAt = ms(n[0] && n[0].createdAt); paintAlertDot(); }).catch(() => {});
      route();
    } else {
      paintAvatar();
      paintAlertDot();
    }
  }, async (e) => {
    console.warn("[profile] read failed", user.uid, e && e.code);
    // A profile document that does not exist yet is refused by the read rule; the create rule
    // still allows the owner of the uid to create it. Try that once, then re-subscribe.
    if (e && e.code === "permission-denied" && !S.healed) {
      S.healed = true;
      try {
        await F.setDoc(docRef("users", user.uid), {
          name: (user.email || "طالب").split("@")[0], email: user.email || "", role: "student",
          status: "active", departmentId: "", level: "1", aiPlanId: "", aiExpiry: 0, createdAt: now(),
        }, { merge: true });
        if (S.unsub) S.unsub();
        S.unsub = null;
        toast("جهزنا ملفك الشخصي", "ok");
        location.reload();
        return;
      } catch (err) {
        console.warn("[profile] self-heal failed", user.uid, err && err.code);
      }
    }
    clear(view);
    view.append(el("div", { class: "card" }, el("h2", { text: "تعذر تحميل بياناتك" }),
      el("p", { class: "small", text: e && e.code === "permission-denied"
        ? "قاعدة البيانات رفضت قراءة ملفك الشخصي. جرّب تسجيل الخروج والدخول، أو كلّم مسؤول القسم."
        : errorText(e) }),
      el("p", { class: "small mono", text: "uid: " + user.uid }),
      el("button", { class: "btn", text: "حاول تاني", onclick: () => location.reload() }),
      el("button", { class: "btn ghost", style: "margin-top:8px", text: "خروج", onclick: () => A.signOut(auth) })));
  });
});

/* ---------------- router ---------------- */
const routes = {
  home: () => renderHome(),
  dept: (arg) => renderDept(arg),
  schedule: () => renderSchedule(),
  ai: () => renderAi(),
  me: () => renderMe(),
  news: () => renderNews(),
  community: () => renderCommunity(),
  alerts: () => renderAlerts(),
  files: () => renderDept("", "files"),
};
function currentRoute() {
  const h = location.hash.replace(/^#\/?/, "");
  const [name, arg] = h.split("/");
  return { name: routes[name] ? name : "home", arg: arg ? decodeURIComponent(arg) : "" };
}
export async function route() {
  const { name, arg } = currentRoute();
  if (!S.user) { authScreen(); return; }
  if (!S.me) { clear(view); view.append(skeleton(3)); return; } // waiting for the profile snapshot
  setNav(["home", "dept", "schedule", "ai", "me"].includes(name) ? name : "");
  clear(view); view.append(skeleton(3));
  try {
    const node = await routes[name](arg);
    clear(view); view.append(node);
    window.scrollTo({ top: 0 });
    paintAlertDot();
  } catch (e) {
    clear(view); view.append(errorState(e, () => route()));
  }
}
window.addEventListener("hashchange", route);
$("#btnTheme").onclick = () => {
  const t = toggleTheme();
  const b = $("#btnTheme"); b.textContent = ""; b.append(icon(t === "dark" ? "sun" : "moon", { size: 19 }));
};
$("#btnAlerts").onclick = () => (location.hash = "#/alerts");
const avBtn = $("#btnAvatar");
if (avBtn) avBtn.onclick = () => (location.hash = "#/me");
for (const b of $$("#tabs button")) b.onclick = () => (location.hash = "#/" + b.dataset.route);


/* ---------------- profile photo (device only, no Storage) ---------------- */
const PHOTO_KEY = (uid) => "am_photo_" + uid;
function readPhoto(uid) { try { return localStorage.getItem(PHOTO_KEY(uid)) || ""; } catch { return ""; } }
function writePhoto(uid, dataUrl) {
  try { dataUrl ? localStorage.setItem(PHOTO_KEY(uid), dataUrl) : localStorage.removeItem(PHOTO_KEY(uid)); return true; }
  catch (e) { return false; }
}
const initialOf = (name, email) => (String(name || email || "ط").trim()[0] || "ط").toUpperCase();

// Resize + compress on the device before anything is stored (max 256px, JPEG q0.82).
async function shrinkImage(file, size = 256, quality = 0.82) {
  if (!file || !/^image\//.test(file.type)) throw new Error("اختار صورة صحيحة");
  if (file.size > 12 * 1024 * 1024) throw new Error("الصورة كبيرة جدًا (أقصى ١٢ ميجا)");
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch {
    bmp = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img); img.onerror = () => rej(new Error("الصورة مش مقروءة"));
      img.src = URL.createObjectURL(file);
    });
  }
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL("image/jpeg", quality);
}

function avatarNode({ size = 44, photo = "", name = "", email = "", cls = "" } = {}) {
  const node = el("span", { class: "avatar " + cls, style: `width:${size}px;height:${size}px` });
  if (photo) { const img = el("img", { src: photo, alt: "" }); node.append(img); }
  else node.append(el("span", { class: "avatar-letter", text: initialOf(name, email) }));
  return node;
}

/* ---------------- helpers ---------------- */
const deptName = (id) => S.depts.find((d) => d.id === id)?.name || "";
const myDept = () => S.depts.find((d) => d.id === S.me?.departmentId) || null;
const planLabel = () => (planActive(S.me) ? (S.plans[S.me.aiPlanId]?.name || "بريميوم") : "المجاني");
function planChip() {
  return el("span", { class: "chip " + (planActive(S.me) ? "ok" : "muted") }, icon("sparkles", { size: 13 }), planActive(S.me) ? planLabel() : "باقة مجانية");
}
function sectionHead(title, action) {
  return el("div", { class: "section-head" }, el("h2", { text: title }), action || "");
}
function listOrState(node, items, emptyText, icon) {
  clear(node);
  if (!items.length) node.append(emptyState(emptyText, icon || "🗂️"));
  else for (const it of items) node.append(it);
  return node;
}
function paintAvatar() {
  const av = $("#btnAvatar");
  if (!av || !S.user) return;
  av.textContent = "";
  av.append(avatarNode({ size: 34, photo: readPhoto(S.user.uid), name: S.me && S.me.name, email: S.user.email }));
}
function paintAlertDot() {
  const seen = Number(localStorage.getItem("am_seen_notes") || 0);
  const dot = $("#alertDot");
  if (!dot) return;
  dot.hidden = !(seen < (S.lastNoteAt || 0));
}

/* ---------------- home ---------------- */
async function renderHome() {
  const me = S.me;
  if (!me) return el("div", { class: "card" }, skeleton(2));
  const dept = myDept();
  const box = el("div");
  box.append(el("section", { class: "card hero" },
    el("div", { class: "row" },
      el("div", { class: "grow" },
        el("h1", { text: "أهلًا " + (me.name || "") }),
        el("p", { class: "small", text: dept ? dept.name + " · الفرقة " + (me.level || "1") : "اختر قسمك من حسابك" })),
      el("span", { class: "hero-ic" }, dept?.icon && !/^[a-z]+$/.test(dept.icon) ? dept.icon : icon("building", { size: 30 }))),
    el("div", { class: "row wrap-row", style: "margin-top:10px" }, planChip(),
      el("span", { class: "chip row-chip", text: "الفرقة " + (me.level || "1") }))));

  const tiles = [
    ["files", "file", "الملفات"], ["news", "news", "الأخبار"], ["schedule", "calendar", "المواعيد"],
    ["community", "community", "المجتمع"], ["ai", "sparkles", "المساعد"], ["me", "user", "حسابي"],
  ];
  const grid = el("div", { class: "tiles", style: "margin:6px 0 4px" });
  for (const [r, ic, label] of tiles)
    grid.append(el("button", { class: "tile", onclick: () => (location.hash = "#/" + r) },
      el("span", { class: "ic" }, icon(ic, { size: 22 })), label));
  box.append(grid);

  const newsBox = el("div", { class: "card" }, skeleton(2));
  box.append(sectionHead("آخر الأخبار", el("button", { text: "الكل", onclick: () => (location.hash = "#/news") })), newsBox);

  const schedBox = el("div", { class: "card" }, skeleton(2));
  box.append(sectionHead("مواعيد قريبة", el("button", { text: "الجدول", onclick: () => (location.hash = "#/schedule") })), schedBox);

  (async () => {
    try {
      const [news, exams] = await Promise.all([
        D.newsFor(me.departmentId, 3),
        me.departmentId ? D.deptList("exam_schedules", me.departmentId, 40) : [],
      ]);
      clear(newsBox);
      if (!news.length) newsBox.append(emptyState("مفيش أخبار منشورة لسه", "news"));
      else for (const n of news) newsBox.append(el("div", { style: "padding:8px 0;border-bottom:1px solid var(--line)" },
        el("h3", { text: n.title }), el("p", { class: "small", text: (n.body || "").slice(0, 110) }),
        el("small", { text: relTime(n.createdAt) })));
      clear(schedBox);
      const upcoming = exams.filter((x) => !x.date || x.date >= todayKey()).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 3);
      if (!upcoming.length) schedBox.append(emptyState("مفيش امتحانات مسجلة", "pencil"));
      else for (const x of upcoming) schedBox.append(el("div", { class: "kv" },
        el("span", { text: (x.subjectName || "") + (x.place ? " · " + x.place : "") }),
        el("b", { text: (x.date || "") + (x.time ? " " + x.time : "") })));
    } catch (e) { clear(newsBox); newsBox.append(errorState(e)); clear(schedBox); }
  })();
  return box;
}

/* ---------------- department / content ---------------- */
const DEPT_TABS = [
  { key: "subjects", label: "المواد" }, { key: "files", label: "الملفات" }, { key: "lectures", label: "المحاضرات" },
  { key: "doctors", label: "الدكاترة" }, { key: "books", label: "الكتب" },
];
async function renderDept(arg, forcedTab) {
  const me = S.me;
  if (!me) return el("div", { class: "card" }, skeleton(2));
  const deptId = arg && S.depts.some((d) => d.id === arg) ? arg : me.departmentId || S.depts[0]?.id;
  if (!deptId) return el("div", { class: "card" }, emptyState("لسه مفيش أقسام مضافة. كلّم مالك المنصة.", "building"));
  const dept = S.depts.find((d) => d.id === deptId);
  const tab = forcedTab || new URLSearchParams(location.hash.split("?")[1] || "").get("tab") || "subjects";
  const box = el("div");
  box.append(el("section", { class: "card hero" },
    el("div", { class: "row" }, el("span", { style: "font-size:2rem" }, dept?.icon || "🏛️"),
      el("div", { class: "grow" }, el("h1", { text: dept?.name || "قسم" }),
        el("p", { class: "small", text: dept?.description || "كل مواد وملفات القسم" })))));
  if (S.depts.length > 1) {
    const sel = select(S.depts.map((d) => ({ value: d.id, label: (d.icon || "") + " " + d.name })), deptId, { "aria-label": "اختر القسم" });
    sel.onchange = () => (location.hash = "#/dept/" + sel.value);
    box.append(sel);
  }
  const seg = el("div", { class: "seg" });
  for (const t of DEPT_TABS) {
    const b = el("button", { text: t.label, "aria-pressed": String(t.key === tab), onclick: () => {
      for (const x of seg.children) x.setAttribute("aria-pressed", String(x === b));
      paint(t.key);
    } });
    seg.append(b);
  }
  box.append(seg);
  const content = el("div");
  box.append(content);

  async function paint(key) {
    clear(content); content.append(skeleton(3));
    try {
      if (key === "files") return await paintFiles(content, deptId);
      const items = await D.deptList(key, deptId);
      clear(content);
      if (!items.length) return content.append(emptyState("مفيش " + (D.CONTENT[key]?.label || "محتوى") + " لسه في القسم ده", D.CONTENT[key]?.icon));
      for (const it of items) content.append(itemCard(key, it));
    } catch (e) { clear(content); content.append(errorState(e, () => paint(key))); }
  }
  paint(tab);
  return box;
}

async function paintFiles(node, deptId) {
  const search = el("input", { type: "search", placeholder: "ابحث باسم الملف أو المادة" });
  const list = el("div");
  const more = el("button", { class: "btn ghost", text: "تحميل المزيد", hidden: true });
  let cursor = null, all = [];
  const draw = () => {
    clear(list);
    const q = search.value.trim().toLowerCase();
    const shown = q ? all.filter((f) => ((f.title || "") + " " + (f.subjectName || "")).toLowerCase().includes(q)) : all;
    if (!shown.length) list.append(emptyState(q ? "مفيش نتائج للبحث" : "مفيش ملفات في القسم لسه", "📄"));
    else for (const f of shown) list.append(itemCard("files", f));
    more.hidden = !cursor || !!q;
  };
  const load = async () => {
    more.disabled = true;
    try {
      const r = await D.page("files", { departmentId: deptId, pageSize: 12, cursor });
      all = cursor ? [...all, ...r.items] : r.items; cursor = r.cursor;
    } catch (e) {
      if (e.code === "failed-precondition") {
        const items = await D.deptList("files", deptId, 60);
        all = [...all, ...items.filter((i) => !all.some((x) => x.id === i.id))]; cursor = null;
      } else throw e;
    } finally { more.disabled = false; draw(); }
  };
  more.onclick = () => load().catch((e) => toast(errorText(e), "err"));
  search.oninput = draw;
  node.append(search, list, more);
  await load();
}

/* ---------------- schedule ---------------- */
async function renderSchedule() {
  if (!S.me) return el("div", { class: "card" }, skeleton(2));
  const deptId = S.me.departmentId;
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "مواعيدك"));
  if (!deptId) return el("div", { class: "card" }, emptyState("اختار قسمك من حسابك الأول", "building"));
  const seg = el("div", { class: "seg" });
  const lecturesBtn = el("button", { text: "المحاضرات", "aria-pressed": "true" });
  const examsBtn = el("button", { text: "الامتحانات", "aria-pressed": "false" });
  seg.append(lecturesBtn, examsBtn);
  const body = el("div");
  box.append(seg, body);

  const paint = async (kind) => {
    lecturesBtn.setAttribute("aria-pressed", String(kind === "lecture_schedules"));
    examsBtn.setAttribute("aria-pressed", String(kind === "exam_schedules"));
    clear(body); body.append(skeleton(3));
    try {
      const items = await D.deptList(kind, deptId, 120);
      clear(body);
      if (!items.length) return body.append(emptyState("مفيش " + (kind === "exam_schedules" ? "امتحانات" : "محاضرات") + " مسجلة لسه", kind === "exam_schedules" ? "📝" : "🗓️"));
      if (kind === "lecture_schedules") {
        for (const d of D.DAYS) {
          const day = items.filter((x) => x.day === d.value);
          if (!day.length) continue;
          body.append(sectionHead(d.label));
          for (const x of day) body.append(el("div", { class: "item" },
            el("div", { class: "ic" }, icon("cap", { size: 20 })),
            el("div", { class: "body" }, el("h3", { text: x.subjectName || "" }),
              el("p", { text: [x.startTime, x.endTime].filter(Boolean).join(" - ") + (x.place ? " · " + x.place : "") }),
              el("small", { text: "الفرقة " + (x.level || "كل الفرق") }))));
        }
      } else {
        for (const x of items) body.append(el("div", { class: "item" },
          el("div", { class: "ic" }, icon("pencil", { size: 20 })),
          el("div", { class: "body" }, el("h3", { text: x.subjectName || "" }),
            el("p", { text: [x.date, x.time, x.place].filter(Boolean).join(" · ") }),
            x.notes ? el("small", { text: x.notes }) : "")));
      }
    } catch (e) { clear(body); body.append(errorState(e, () => paint(kind))); }
  };
  lecturesBtn.onclick = () => paint("lecture_schedules");
  examsBtn.onclick = () => paint("exam_schedules");
  paint("lecture_schedules");
  return box;
}

/* ---------------- news + activities ---------------- */
async function renderNews() {
  if (!S.me) return el("div", { class: "card" }, skeleton(2));
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "الأخبار والأنشطة"));
  const newsBox = el("div"), actBox = el("div"), srcBox = el("div");
  box.append(newsBox, sectionHead("الأنشطة"), actBox, sectionHead("المصادر الرسمية"), srcBox);
  (async () => {
    try {
      const [news, acts] = await Promise.all([D.newsFor(S.me.departmentId), D.deptList("activities", S.me.departmentId, 40)]);
      clear(newsBox);
      if (!news.length) newsBox.append(emptyState("مفيش أخبار لسه", "news"));
      for (const n of news) newsBox.append(el("article", { class: "card" },
        n.pinned ? el("span", { class: "chip", text: "📌 مثبت" }) : "",
        el("h2", { text: n.title }), el("p", { text: n.body || "" }),
        el("small", { text: fmtDateTime(n.createdAt) })));
      clear(actBox);
      if (!acts.length) actBox.append(emptyState("مفيش أنشطة لسه", "sparkles"));
      for (const a of acts) actBox.append(el("article", { class: "card" },
        el("h3", { text: a.title }), el("p", { class: "small", text: [a.date, a.place].filter(Boolean).join(" · ") }),
        el("p", { text: a.body || "" })));
    } catch (e) { clear(newsBox); newsBox.append(errorState(e)); }
    try {
      const sources = await getAll("official_sources", { limit: 20 });
      clear(srcBox);
      if (!sources.length) srcBox.append(emptyState("مفيش مصادر مضافة", "link"));
      for (const so of sources) srcBox.append(el("a", { class: "item", href: so.url, target: "_blank", rel: "noopener" },
        el("div", { class: "ic" }, icon("link", { size: 20 })),
        el("div", { class: "body" }, el("h3", { text: so.title || so.url }), el("p", { text: so.description || so.url }))));
    } catch { clear(srcBox); srcBox.append(emptyState("مفيش مصادر مضافة", "link")); }
  })();
  return box;
}

/* ---------------- community ---------------- */
async function renderCommunity() {
  if (!S.me) return el("div", { class: "card" }, skeleton(2));
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "مجتمع الطلاب"));
  const post = el("textarea", { placeholder: "اكتب لزمايلك…", maxlength: "500" });
  const send = el("button", { class: "btn", text: "نشر" });
  box.append(el("div", { class: "card" }, post, send));
  const list = el("div", { class: "chat" }, skeleton(3));
  box.append(list);

  send.onclick = async () => {
    const text = post.value.trim();
    if (!text) return toast("اكتب حاجة الأول", "err");
    send.disabled = true;
    try {
      await F.addDoc(col("posts"), { uid: S.user.uid, name: S.me.name || "طالب", departmentId: S.me.departmentId || "", text, createdAt: now() });
      post.value = ""; toast("تم النشر", "ok");
    } catch (e) { toast(errorText(e), "err"); } finally { send.disabled = false; }
  };
  if (S.stopPosts) S.stopPosts();
  S.stopPosts = D.watchPosts((posts) => {
    clear(list);
    if (!posts.length) return list.append(emptyState("مفيش منشورات لسه. ابدأ أنت.", "community"));
    for (const p of posts) {
      const mine = p.uid === S.user.uid;
      list.append(el("article", { class: "card tight" },
        el("div", { class: "row" }, el("b", { class: "small", text: p.name || "طالب" }), el("span", { class: "grow" }),
          el("small", { text: relTime(p.createdAt) })),
        el("p", { style: "margin:6px 0 0", text: p.text }),
        mine || S.me.role === "owner" ? el("div", { class: "row", style: "margin-top:8px" },
          el("span", { class: "grow" }),
          el("button", { class: "mini", text: "حذف", onclick: async () => {
            if (!(await confirmDialog("تحذف المنشور؟"))) return;
            try { await F.deleteDoc(docRef("posts", p.id)); } catch (e) { toast(errorText(e), "err"); }
          } })) : ""));
    }
  }, (e) => { clear(list); list.append(errorState(e)); });
  return box;
}

/* ---------------- AI assistant ---------------- */
const AI_GREETING = "اسألني أي حاجة في موادك، أو الصق جزء من محاضرة وأنا ألخصه وأعملك أسئلة.";
async function aiConfig() {
  const cfg = await cached("appcfg2", 10 * 60000, async () => {
    const s = await getOne("settings", "app").catch(() => null);
    return { workerUrl: (s?.aiWorkerUrl || AI_URL_FALLBACK || "").replace(/\/$/, ""), support: s?.supportContact || "" };
  });
  if (!cfg.workerUrl) dropCache("appcfg2");
  return cfg;
}
async function renderAi() {
  if (!S.me) return el("div", { class: "card" }, skeleton(2));
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "مساعد المذاكرة"));
  const plan = planActive(S.me) ? S.plans[S.me.aiPlanId] : S.plans.free;
  const usage = await D.myUsage(S.user.uid).catch(() => ({ dayCount: 0, limit: 0 }));
  const limit = plan?.dailyLimit || 5;
  const left = Math.max(0, limit - (usage.dayCount || 0));
  const banner = el("div", { class: "card tight" },
    el("div", { class: "row" }, planChip(), el("span", { class: "grow" }),
      el("small", { text: `المتبقي اليوم: ${num(left)} من ${num(limit)}` })),
    !planActive(S.me) ? el("p", { class: "small", style: "margin:6px 0 0" },
      "الباقة المجانية محدودة. ", el("a", { href: "#/me", text: "ترقية الباقة" })) : "");
  box.append(banner);

  const chat = el("div", { class: "chat" });
  const key = "am_chat_" + S.user.uid;
  let history = [];
  try { history = JSON.parse(localStorage.getItem(key) || "[]"); } catch {}
  const push = (who, text, kind = "") => {
    const b = el("div", { class: "bubble " + (kind || who), text });
    chat.append(b); b.scrollIntoView({ block: "end", behavior: "smooth" });
    return b;
  };
  if (!history.length) push("ai", AI_GREETING); else for (const m of history.slice(-20)) push(m.who, m.text);
  const save = () => { try { localStorage.setItem(key, JSON.stringify(history.slice(-20))); } catch {} };

  const ta = el("textarea", { placeholder: "اكتب سؤالك…", rows: "1" });
  const send = el("button", { class: "btn", text: "إرسال" });
  box.append(chat, el("div", { class: "composer" }, ta, send));
  const chips = el("div", { class: "row wrap-row", style: "margin:8px 0" });
  for (const p of ["لخّص محاضرة", "اعمل أسئلة تدريبية", "خطة مذاكرة للأسبوع", "اشرح نقطة صعبة"])
    chips.append(el("button", { class: "mini", text: p, onclick: () => { ta.value = p + ": "; ta.focus(); } }));
  box.append(chips);

  send.onclick = async () => {
    const text = ta.value.trim();
    if (!text) return;
    const cfg = await aiConfig();
    if (!cfg.workerUrl) {
      push("ai", "المساعد مش متفعّل لسه: إدارة المنصة لازم تربط خدمة الذكاء الاصطناعي أول. كلّم مسؤول القسم.", "err");
      return;
    }
    ta.value = ""; push("me", text); history.push({ who: "me", text }); save();
    const out = push("ai", "…"); send.disabled = true;
    try {
      const token = await S.user.getIdToken();
      const res = await fetch(cfg.workerUrl + "/ai", {
        method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) { out.className = "bubble err"; out.textContent = "خلصت رسايلك النهاردة. ترقّى الباقة من حسابك وكمّل."; }
      else if (!res.ok) { out.className = "bubble err"; out.textContent = data.error || "المساعد مش متاح دلوقتي، جرّب تاني بعد شوية."; }
      else {
        out.textContent = data.text || "(رد فاضي)";
        history.push({ who: "ai", text: out.textContent }); save();
        if (data.usage) banner.querySelector("small").textContent = `المتبقي اليوم: ${num(Math.max(0, data.usage.limit - data.usage.used))} من ${num(data.usage.limit)}`;
      }
    } catch (e) { out.className = "bubble err"; out.textContent = "تعذر الاتصال بالمساعد. اتأكد من الإنترنت."; }
    finally { send.disabled = false; }
  };
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send.click(); } };
  return box;
}

/* ---------------- profile / subscription ---------------- */
async function renderMe() {
  const me = S.me;
  if (!me) return el("div", { class: "card" }, skeleton(2));
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "حسابي"));
  const nameInput = el("input", { type: "text", value: me.name || "", placeholder: "اسمك" });
  const levelSel = select(D.LEVELS, String(me.level || "1"));
  const deptSel = select(S.depts.map((d) => ({ value: d.id, label: (d.icon || "") + " " + d.name })), me.departmentId || "");
  let staged = readPhoto(S.user.uid);
  const avatarBox = el("div", { class: "avatar-edit" });
  const paintAv = () => {
    avatarBox.textContent = "";
    avatarBox.append(avatarNode({ size: 92, photo: staged, name: nameInput.value, email: me.email }));
  };
  const file = el("input", { type: "file", accept: "image/*", hidden: true });
  file.onchange = async () => {
    try {
      if (!file.files || !file.files[0]) return;
      staged = await shrinkImage(file.files[0]);
      paintAv();
      toast("الصورة اتظبطت، اضغط حفظ البيانات", "ok");
    } catch (e) { toast(errorText(e), "err"); }
    finally { file.value = ""; }
  };
  const pick = el("button", { class: "mini brand", onclick: () => file.click() }, icon("user", { size: 15 }), " اختيار صورة");
  const clearPhoto = el("button", { class: "mini", text: "إزالة", onclick: () => { staged = ""; paintAv(); } });
  const saveBtn = el("button", { class: "btn", text: "حفظ البيانات" });
  saveBtn.onclick = async () => {
    const name = nameInput.value.trim();
    if (name.length < 2) return toast("اكتب اسمك (حرفين على الأقل)", "err");
    saveBtn.disabled = true;
    try {
      await F.updateDoc(docRef("users", S.user.uid), { name, level: levelSel.value, departmentId: deptSel.value, updatedAt: now() });
      const stored = writePhoto(S.user.uid, staged);
      paintAv(); paintAvatar();
      toast(stored ? "تم حفظ بياناتك وصورتك" : "الاسم اتحفظ، لكن الصورة مش اتحفظت (مساحة الجهاز ممتلئة)", stored ? "ok" : "err");
    } catch (e) { toast(errorText(e), "err"); } finally { saveBtn.disabled = false; }
  };
  nameInput.oninput = paintAv;
  paintAv();
  box.append(el("section", { class: "card" },
    el("h2", { text: "بياناتك" }), el("p", { class: "small", text: me.email || "" }),
    el("div", { class: "avatar-row" }, avatarBox, el("div", { class: "avatar-actions" }, pick, clearPhoto, file)),
    field("الاسم", nameInput), field("القسم", deptSel), field("الفرقة", levelSel), saveBtn,
    el("p", { class: "small", text: "الصورة بتتحفظ على جهازك فقط (مفيش رفع للسحابة)." })));

  const sub = await D.mySubscription(S.user.uid).catch(() => null);
  const usage = await D.myUsage(S.user.uid).catch(() => ({ dayCount: 0 }));
  const plan = planActive(me) ? S.plans[me.aiPlanId] : S.plans.free;
  box.append(el("section", { class: "card" },
    el("h2", { text: "اشتراك المساعد" }),
    el("div", { class: "row" }, planChip(), el("span", { class: "grow" }), el("small", { text: `استخدمت اليوم ${num(usage.dayCount || 0)}` })),
    el("div", { class: "kv" }, el("span", { text: "الباقة" }), el("b", { text: plan?.name || "المجاني" })),
    el("div", { class: "kv" }, el("span", { text: "ينتهي في" }), el("b", { text: planActive(me) ? fmtDate(me.aiExpiry) : "—" })),
    el("div", { class: "kv" }, el("span", { text: "الحد اليومي" }), el("b", { text: num(plan?.dailyLimit || 5) }))));

  const planSel = select([["monthly", S.plans.monthly], ["yearly", S.plans.yearly]].map(([k, p]) => ({ value: k, label: `${p.name} — ${p.price} ج` })), "monthly");
  const refInput = el("input", { type: "text", placeholder: "رقم عملية التحويل (فودافون كاش/إنستاباي)" });
  const codeInput = el("input", { type: "text", placeholder: "كود إحالة مسؤول القسم (اختياري)", style: "text-transform:uppercase" });
  const reqBtn = el("button", { class: "btn", text: "إرسال طلب الاشتراك" });
  reqBtn.onclick = async () => {
    if (!refInput.value.trim()) return toast("اكتب رقم عملية التحويل", "err");
    reqBtn.disabled = true;
    try {
      await D.submitPayment({ uid: S.user.uid, email: me.email, name: me.name, planId: planSel.value,
        planName: S.plans[planSel.value]?.name || planSel.value, amount: S.plans[planSel.value]?.price || 0,
        reference: refInput.value.trim(), code: codeInput.value.trim() || me.referralCode || "" });
      refInput.value = ""; toast("وصل الطلب، هيتراجع ويتفعل قريب", "ok"); route();
    } catch (e) { toast(errorText(e), "err"); } finally { reqBtn.disabled = false; }
  };
  box.append(el("section", { class: "card" },
    el("h2", { text: "ترقية الباقة" }),
    el("p", { class: "small", text: "حوّل المبلغ على رقم المحفظة اللي هيوصلك من مسؤول القسم، وبعدين ابعت رقم العملية هنا. التفعيل يدوي من إدارة المنصة." }),
    field("الباقة", planSel), field("رقم العملية", refInput), field("كود الإحالة", codeInput), reqBtn));

  const pays = await D.myPayments(S.user.uid).catch(() => []);
  if (pays.length) {
    const box2 = el("div", { class: "card" }, el("h2", { text: "طلباتي" }));
    for (const p of pays) box2.append(el("div", { class: "kv" },
      el("span", { text: (p.planName || p.planId || "") + " · " + fmtDate(p.createdAt) }),
      el("b", { text: p.status === "paid" ? "مفعّل" : p.status === "refunded" ? "مسترد" : p.status === "canceled" ? "ملغي" : "قيد المراجعة" })));
    box.append(box2);
  }

  const att = await getOne("referral_attributions", S.user.uid).catch(() => null);
  const refBox = el("section", { class: "card" }, el("h2", { text: "كود الإحالة" }));
  if (att?.code) refBox.append(el("p", { class: "small", text: "مسجل بكود: " }), el("b", { class: "mono", text: att.code }));
  else {
    const inp = el("input", { type: "text", placeholder: "اكتب كود مسؤول قسمك", style: "text-transform:uppercase" });
    const btn = el("button", { class: "btn ghost", text: "تسجيل الكود" });
    btn.onclick = async () => {
      try { const r = await D.attributeReferral(S.user.uid, inp.value, me.departmentId); if (r.ok) toast("تم تسجيل الكود", "ok"); else toast(r.error, "err"); }
      catch (e) { toast(errorText(e), "err"); }
    };
    refBox.append(el("p", { class: "small", text: "الكود اختياري تمامًا." }), inp, btn);
  }
  box.append(refBox);

  const singleBuild = /ArtsMenoufia/i.test(location.pathname);
  if (me.role === "manager" || me.role === "owner") {
    box.append(el("section", { class: "card" }, el("h2", { text: "لوحات الإدارة" }),
      singleBuild
        ? el("p", { class: "small", text: "لوحة " + (me.role === "owner" ? "المالك" : "مسؤول القسم") + " ليها ملف لوحدها: " + (me.role === "owner" ? "ArtsMenoufia-Owner.html" : "ArtsMenoufia-Manager.html") })
        : el("a", { class: "btn ghost", href: me.role === "owner" ? "owner.html" : "manager.html", text: me.role === "owner" ? "لوحة المالك" : "لوحة مسؤول القسم" })));
  }
  box.append(el("button", { class: "btn ghost", style: "margin-top:12px", text: "تسجيل الخروج", onclick: () => A.signOut(auth) }));
  return box;
}

/* ---------------- notifications ---------------- */
async function renderAlerts() {
  if (!S.me) return el("div", { class: "card" }, skeleton(2));
  const box = el("div");
  box.append(el("h1", { style: "margin:16px 4px" }, "الإشعارات"));
  const list = el("div");
  box.append(list);
  try {
    const notes = await D.notificationsFor(S.user.uid, S.me.departmentId);
    clear(list);
    if (!notes.length) list.append(emptyState("مفيش إشعارات", "bell"));
    for (const n of notes) list.append(el("article", { class: "card tight" },
      el("div", { class: "row" }, el("b", { text: n.title || "إشعار" }), el("span", { class: "grow" }), el("small", { text: relTime(n.createdAt) })),
      el("p", { class: "small", style: "margin:4px 0 0", text: n.body || "" })));
    if (notes.length) localStorage.setItem("am_seen_notes", String(Date.now()));
  } catch (e) { clear(list); list.append(errorState(e, () => route())); }
  return box;
}

/* icons: nav, header, favicon */
const NAV_ICONS = { home: "home", dept: "books", schedule: "calendar", ai: "sparkles", me: "user" };
function paintIcons() {
  for (const b of $$("#tabs button")) {
    const slot = b.querySelector(".ic");
    if (slot) { slot.textContent = ""; slot.append(icon(NAV_ICONS[b.dataset.route] || "folder", { size: 22 })); }
  }
  const bell = $("#btnAlerts"), th = $("#btnTheme");
  if (bell) { const t = bell.textContent; bell.textContent = ""; bell.append(icon("bell", { size: 20 })); }
  if (th) { th.textContent = ""; th.append(icon("moon", { size: 19 })); }
  const av = $("#btnAvatar");
  if (av) { av.textContent = ""; av.append(avatarNode({ size: 34, photo: readPhoto(S.user ? S.user.uid : ""), name: S.me && S.me.name, email: S.user && S.user.email })); }
  const mark = document.querySelector("header.app .mark");
  if (mark) { mark.textContent = ""; mark.append(icon("cap", { size: 17 })); }
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = FAVICON;
  const apple = document.createElement("link");
  apple.rel = "apple-touch-icon"; apple.href = FAVICON; document.head.append(apple);
  const man = document.createElement("link");
  man.rel = "manifest"; man.href = "manifest.webmanifest"; document.head.append(man);
}
paintIcons();

/* start */
if (!location.hash) location.hash = "#/home";
route();
