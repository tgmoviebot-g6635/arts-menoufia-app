// Arts Menoufia — shared form + card builders (manager panel, owner panel).
import { el, field, select, linkInfo, linkKindLabel, fmtDate, fmtDateTime, icon } from "./core.js?v=20261212a";
import { LEVELS, CONTENT } from "./data.js?v=20261212a";

export function inputFor(f, value) {
  const v = value ?? "";
  if (f.type === "textarea") return el("textarea", { name: f.k, placeholder: f.label, value: v });
  if (f.type === "select") return select(f.options || [], v, { name: f.k });
  if (f.type === "level") return select([{ value: "", label: "كل الفرق" }, ...LEVELS], v, { name: f.k });
  if (f.type === "check") { const c = el("input", { type: "checkbox", name: f.k, checked: !!value, style: "width:auto;min-height:auto;margin:0" }); return c; }
  const t = f.type === "number" ? "number" : f.type === "url" ? "url" : f.type === "date" ? "date" : f.type === "time" ? "time" : "text";
  return el("input", { type: t, name: f.k, placeholder: f.label, value: v, inputmode: f.type === "number" ? "numeric" : null });
}

export function buildForm(spec, values = {}, opts = {}) {
  const form = el("form", { class: "card", autocomplete: "off" });
  const fields = spec.fields || [];
  for (const f of fields) {
    const node = inputFor(f, values[f.k]);
    if (f.type === "check") form.append(el("label", { class: "row", style: "margin:10px 4px;font-size:.85rem" }, node, el("span", { text: f.label })));
    else form.append(field(f.label + (f.req ? " *" : ""), node));
  }
  const read = () => {
    const out = {};
    for (const f of fields) {
      const node = form.querySelector(`[name="${f.k}"]`);
      let v = f.type === "check" ? !!node.checked : node.value.trim();
      if (f.req && !v) throw new Error("املأ: " + f.label);
      if (f.type === "url" && v) { const info = linkInfo(v); if (!info.valid) throw new Error(info.error); }
      out[f.k] = v;
    }
    return out;
  };
  return { node: form, read };
}

export function linkButtons(doc) {
  const info = linkInfo(doc.url);
  const box = el("div", { class: "row wrap-row", style: "margin-top:8px" });
  if (!info.valid) { box.append(el("span", { class: "chip warn", text: "الرابط غير متاح" })); return box; }
  if (info.kind === "drive") {
    box.append(el("a", { class: "mini brand", href: info.preview, target: "_blank", rel: "noopener", text: "معاينة" }));
    box.append(el("a", { class: "mini", href: info.href, target: "_blank", rel: "noopener", text: "فتح في درايف" }));
    box.append(el("span", { class: "chip muted", text: "درايف" }));
  } else {
    box.append(el("a", { class: "mini brand", href: info.href, target: "_blank", rel: "noopener", text: info.kind === "pdf" ? "فتح PDF" : "فتح الرابط" }));
    box.append(el("span", { class: "chip muted", text: linkKindLabel[info.kind] || info.host }));
  }
  return box;
}

export function itemCard(name, doc, { onEdit, onDelete } = {}) {
  const spec = CONTENT[name] || {};
  const title = (spec.title && spec.title(doc)) || doc.title || doc.name || "بدون عنوان";
  const sub = (spec.sub && spec.sub(doc)) || "";
  const card = el("article", { class: "item" },
    el("div", { class: "ic" }, icon(spec.icon || "file", { size: 20 })),
    el("div", { class: "body" },
      el("h3", { text: title }),
      sub ? el("p", { text: sub }) : "",
      doc.description ? el("p", { text: doc.description }) : "",
      el("small", { text: "أضيف " + fmtDateTime(doc.createdAt) })),
  );
  if (spec.link && doc.url) card.querySelector(".body").append(linkButtons(doc));
  if (onEdit || onDelete) {
    const tail = el("div", { class: "tail" });
    if (onEdit) tail.append(el("button", { class: "mini", text: "تعديل", onclick: () => onEdit(doc) }));
    if (onDelete) tail.append(el("button", { class: "mini", text: "حذف", onclick: () => onDelete(doc) }));
    card.append(tail);
  }
  return card;
}
