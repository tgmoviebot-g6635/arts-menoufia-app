// Arts Menoufia — department manager dashboard (own department only; rules enforce it).
import { auth, A, F, $, el, clear, field, select, skeleton, emptyState, errorState, toast, sheet,
  confirmDialog, errorText, fmtDate, fmtDateTime, num, initTheme, toggleTheme, watchProfile, ms, now,
  col, docRef, getOne, getAll, count, icon, FAVICON } from "./core.js?v=20261212a";
import * as D from "./data.js?v=20261212a";
import { buildForm, itemCard } from "./forms.js?v=20261212a";

initTheme();
const view = $("#view"), appbar = $("#appbar");
$("#btnTheme").onclick = () => { const t = toggleTheme(); const b = $("#btnTheme"); b.textContent = ""; b.append(icon(t === "dark" ? "sun" : "moon", { size: 19 })); };
const l=document.querySelector('link[rel="icon"]'); if(l) l.href=FAVICON;
const hb=document.querySelector("#btnHome"); if(hb){hb.textContent="";hb.append(icon("home",{size:19}));}
const S = { user: null, me: null, depts: [], stats: null };

A.onAuthStateChanged(auth, (user) => {
  S.user = user;
  if (!user) return loginScreen();
  appbar.hidden = false;
  watchProfile(user.uid, async (me) => {
    S.me = me;
    if (!me || !["manager", "owner"].includes(me.role)) return denied();
    if (!me.departmentId) return denied("حسابك مش مربوط بقسم. كلّم مالك المنصة يحدد قسمك.");
    try { S.depts = await D.loadDepartments(); } catch {}
    draw();
  }, (e) => { clear(view); view.append(errorState(e)); });
});

function loginScreen() {
  appbar.hidden = true;
  const email = el("input", { type: "email", placeholder: "البريد الإلكتروني" });
  const pass = el("input", { type: "password", placeholder: "كلمة السر" });
  const btn = el("button", { class: "btn", text: "دخول" });
  btn.onclick = async () => {
    btn.disabled = true;
    try { await A.signInWithEmailAndPassword(auth, email.value.trim(), pass.value); }
    catch (e) { toast(errorText(e), "err"); } finally { btn.disabled = false; }
  };
  clear(view);
  view.append(el("section", { class: "card hero", style: "margin-top:26px;text-align:center" },
    el("div", { class: "brandmark" }, icon("layers", { size: 32 })), el("h1", { text: "لوحة مسؤول القسم" }),
    el("p", { class: "small", text: "لإدارة محتوى قسمك ومتابعة اشتراكات كود الإحالة" })),
    el("div", { class: "card" }, email, pass, btn,
      el("p", { class: "small", text: "نفس بيانات دخول التطبيق." })));
}

function denied(msg) {
  clear(view);
  view.append(el("div", { class: "card" }, el("h2", { text: "مش مسموح" }),
    el("p", { class: "small", text: msg || "الصفحة دي لمسؤولي الأقسام فقط." }),
    el("button", { class: "btn ghost", text: "خروج", onclick: () => A.signOut(auth) })));
}

async function draw() {
  clear(view); view.append(skeleton(3));
  const dept = S.depts.find((d) => d.id === S.me.departmentId);
  const box = el("div");
  const singleBuild = /ArtsMenoufia/i.test(location.pathname);
  box.append(el("section", { class: "card hero" },
    el("div", { class: "row" }, el("span", { class: "hero-ic" }, icon("building", { size: 28 })),
      el("div", { class: "grow" }, el("h1", { text: dept?.name || "قسمك" }),
        el("p", { class: "small", text: S.me.name + " · مسؤول القسم" })))));

  const statsBox = el("div", { class: "card" }, skeleton(2));
  box.append(statsBox);
  const contentBox = el("div");
  box.append(contentBox);
  clear(view); view.append(box);

  try {
    S.stats = await D.managerStats(S.user.uid, S.me.departmentId);
    const st = S.stats;
    clear(statsBox);
    statsBox.append(el("h2", { text: "ملخص القسم" }));
    const grid = el("div", { class: "grid3", style: "margin:10px 0" });
    for (const [n, l] of [[st.students, "طالب"], [st.files, "ملف"], [st.subjects, "مادة"]])
      grid.append(el("div", { class: "stat" }, el("span", { class: "n", text: num(n) }), el("span", { class: "l", text: l })));
    statsBox.append(grid);
    statsBox.append(el("div", { class: "kv" }, el("span", { text: "اشتراكات ناجحة بكودك" }), el("b", { text: num(st.conversions) })));
    statsBox.append(el("div", { class: "kv" }, el("span", { text: "شهور مكتسبة" }), el("b", { text: num(st.earned) })));
    statsBox.append(el("div", { class: "kv" }, el("span", { text: "شهور مستخدمة" }), el("b", { text: num(st.used) })));
    statsBox.append(el("div", { class: "kv" }, el("span", { text: "شهور متبقية" }), el("b", { text: num(st.remaining) })));
    statsBox.append(el("div", { class: "kv" }, el("span", { text: "اشتراك AI ينتهي" }), el("b", { text: ms(S.me.aiExpiry) > Date.now() ? fmtDate(S.me.aiExpiry) : "غير مشترك" })));
    if (st.code) {
      const code = el("div", { class: "card tight", style: "margin-top:10px" },
        el("div", { class: "row" }, el("span", { class: "small", text: "كود الإحالة" }), el("span", { class: "grow" }),
          el("b", { class: "mono", text: st.code })),
        el("button", { class: "mini", text: "نسخ الكود", onclick: () => { navigator.clipboard?.writeText(st.code); toast("اتنسخ", "ok"); } }),
        el("p", { class: "small", text: "كل ٥ اشتراكات مدفوعة بالكود = شهر مجاني. المكافآت تراكمية." }));
      statsBox.append(code);
    }
    if (Object.keys(st.months).length) {
      const m = el("div", { style: "margin-top:10px" }, el("h3", { text: "السجل الشهري" }));
      for (const [k, v] of Object.entries(st.months).sort().reverse()) m.append(el("div", { class: "kv" }, el("span", { text: k }), el("b", { text: num(v) + " اشتراك" })));
      statsBox.append(m);
    }
  } catch (e) { clear(statsBox); statsBox.append(errorState(e, draw)); }

  contentBox.append(await contentManager());
}

/* -------- content CRUD for own department -------- */
async function contentManager() {
  const wrap = el("section", { class: "card" });
  wrap.append(el("h2", { text: "إدارة المحتوى" }), el("p", { class: "small", text: "تضيف وتعدل محتوى قسمك فقط." }));
  const seg = el("div", { class: "seg" });
  const body = el("div");
  wrap.append(seg, body);
  const keys = Object.keys(D.CONTENT);
  let active = keys[0];

  const paint = async (key) => {
    active = key;
    for (const b of seg.children) b.setAttribute("aria-pressed", String(b.dataset.k === key));
    clear(body); body.append(skeleton(2));
    try {
      const items = await D.deptList(key, S.me.departmentId, 100);
      clear(body);
      body.append(el("button", { class: "btn", text: "➕ إضافة " + D.CONTENT[key].label, onclick: () => editSheet(key, null, () => paint(key)) }));
      if (!items.length) body.append(emptyState("مفيش " + D.CONTENT[key].label + " لسه", D.CONTENT[key].icon));
      for (const it of items) body.append(itemCard(key, it, {
        onEdit: () => editSheet(key, it, () => paint(key)),
        onDelete: async () => {
          if (!(await confirmDialog("تحذف: " + (D.CONTENT[key].title(it) || it.title || "") + "؟"))) return;
          try { await F.deleteDoc(docRef(key, it.id)); toast("اتحذف", "ok"); paint(key); } catch (e) { toast(errorText(e), "err"); }
        },
      }));
    } catch (e) { clear(body); body.append(errorState(e, () => paint(key))); }
  };
  for (const k of keys) seg.append(el("button", { text: D.CONTENT[k].icon + " " + D.CONTENT[k].label, dataset: { k }, onclick: () => paint(k) }));
  paint(active);

  wrap.append(el("div", { class: "divider" }));
  const noteTitle = el("input", { type: "text", placeholder: "عنوان الإشعار" });
  const noteBody = el("textarea", { placeholder: "نص الإشعار لطلاب قسمك" });
  const noteBtn = el("button", { class: "btn ghost", text: "إرسال إشعار لقسمي" });
  noteBtn.onclick = async () => {
    if (!noteBody.value.trim()) return toast("اكتب نص الإشعار", "err");
    noteBtn.disabled = true;
    try {
      await F.addDoc(col("notifications"), { audience: "department", departmentId: S.me.departmentId,
        title: noteTitle.value.trim() || "إشعار من مسؤول القسم", body: noteBody.value.trim(),
        createdBy: S.user.uid, createdAt: now() });
      noteTitle.value = ""; noteBody.value = ""; toast("اتبعت", "ok");
    } catch (e) { toast(errorText(e), "err"); } finally { noteBtn.disabled = false; }
  };
  wrap.append(el("h3", { text: "إشعار لطلاب القسم" }), noteTitle, noteBody, noteBtn);
  return wrap;
}

function editSheet(key, doc, done) {
  const spec = D.CONTENT[key];
  const form = buildForm(spec, doc || {});
  const dlg = sheet((doc ? "تعديل " : "إضافة ") + spec.label, form.node, {
    okText: "حفظ",
    onOk: async () => {
      const values = form.read();
      const payload = { ...values, departmentId: S.me.departmentId, updatedAt: now() };
      if (doc) await F.updateDoc(docRef(key, doc.id), payload);
      else await F.addDoc(col(key), { ...payload, createdBy: S.user.uid, createdAt: now() });
      toast("تم الحفظ", "ok"); done();
    },
  });
  return dlg;
}
