// Arts Menoufia — one inline SVG icon set (24px grid, 1.7 stroke, currentColor).
const P = {
  home: "M3 11.2 12 4l9 7.2M5.6 9.8V20h12.8V9.8M9.6 20v-5.4h4.8V20",
  books: "M4 5.5c2.6-.8 5.2-.8 7.6.6v13c-2.4-1.4-5-1.4-7.6-.6zM20 5.5c-2.6-.8-5.2-.8-7.6.6v13c2.4-1.4 5-1.4 7.6-.6z",
  calendar: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v4M16 3.5v4",
  sparkles: "M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7zM18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z",
  user: "M12 12.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM4.8 20.2c.6-3.4 3.6-5.4 7.2-5.4s6.6 2 7.2 5.4",
  bell: "M6.5 17V11a5.5 5.5 0 0 1 11 0v6l1.5 1.6H5zM10 20.6a2.2 2.2 0 0 0 4 0",
  moon: "M20 14.3A8.3 8.3 0 0 1 9.7 4 8.5 8.5 0 1 0 20 14.3z",
  sun: "M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM12 2.8v2M12 19.2v2M4.4 4.4l1.4 1.4M18.2 18.2l1.4 1.4M2.8 12h2M19.2 12h2M4.4 19.6l1.4-1.4M18.2 5.8l1.4-1.4",
  file: "M6.5 3.5h7.2L18.5 8v12.5h-12zM13.4 3.6V8h4.8M9 12.5h6M9 16h6",
  news: "M4 5.5h13.5V19H4zM17.5 9H20v8.5a1.5 1.5 0 0 1-2.5 1.2M7 9h7M7 12.5h7M7 16h4",
  users: "M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM2.8 19.5c.5-3 3.1-4.8 6.2-4.8s5.7 1.8 6.2 4.8M16.4 5.6a3 3 0 0 1 0 5.8M17.6 14.9c2.1.5 3.4 2.2 3.7 4.6",
  cap: "M2.8 9.4 12 5l9.2 4.4L12 13.8zM6.4 11.4V16c3.4 2 7.8 2 11.2 0v-4.6M21.2 9.4v5",
  folder: "M3.5 6.5h5.2l2 2.4h9.8V19H3.5z",
  alert: "M12 4 21 19.5H3zM12 9.6v4.4M12 17h.01",
  plus: "M12 5.5v13M5.5 12h13",
  trash: "M5.5 7.5h13M9.5 7.5V5h5v2.5M7 7.5 8 20h8l1-12.5M10.5 11v5.5M13.5 11v5.5",
  pencil: "M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.8 6.7 17.3 10.2",
  link: "M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1.2 1.2M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1.2-1.2",
  check: "M5 12.8 9.6 17.4 19 8",
  lock: "M6.5 10.5h11V20h-11zM8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5M12 14v2.6",
  chart: "M4 20V4M4 20h16M8 16.5v-4M12.5 16.5V8M17 16.5v-6.5",
  gift: "M3.8 9.5h16.4V13H3.8zM5.4 13V20h13.2v-7M12 9.5V20M12 9.5C10 9.5 7.6 9 7.6 7.2A2 2 0 0 1 12 6.4a2 2 0 0 1 4.4.8c0 1.8-2.4 2.3-4.4 2.3z",
  card: "M3.5 7.5h17V18h-17zM3.5 11h17M6.5 14.5h3",
  settings: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM12 3.5l1 2.2 2.4-.6 1.1 2.1 2.2 1-.6 2.4 1.6 1.8-1.6 1.8.6 2.4-2.2 1-1.1 2.1-2.4-.6-1 2.2-1-2.2-2.4.6-1.1-2.1-2.2-1 .6-2.4L3 12.4l1.6-1.8-.6-2.4 2.2-1 1.1-2.1 2.4.6z",
  scroll: "M6 4.5h12v14a1.5 1.5 0 0 0 1.5 1.5H7.5A1.5 1.5 0 0 1 6 18.5zM9 8h6M9 11.5h6M9 15h4",
  building: "M4.5 20V6.5L12 3.5l7.5 3V20M9 20v-5h6v5M8 9.5h1.5M14.5 9.5H16M8 12.5h1.5M14.5 12.5H16",
  community: "M4 6.5h16v9.5H9.5L5.5 19v-3H4zM8 10h8M8 12.8h5",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2",
  search: "M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM16 16l4 4",
  logout: "M14.5 8V5.5h-10V20h10V17.5M10 12h10.5M17.5 9 21 12l-3.5 3",
  shield: "M12 3.5 19 6v6c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5V6zM9 12l2.2 2.2L15.5 10",
  database: "M12 7.5c4 0 7-1 7-2.2S16 3 12 3 5 4 5 5.3 8 7.5 12 7.5zM5 5.3v13.4c0 1.2 3 2.3 7 2.3s7-1.1 7-2.3V5.3M5 12c0 1.2 3 2.3 7 2.3s7-1.1 7-2.3",
  layers: "M12 3.5 3.5 8l8.5 4.5L20.5 8zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5",
  arrow: "M9 5.5 15.5 12 9 18.5",
  more: "M6 12h.01M12 12h.01M18 12h.01",
};
export const ICONS = Object.keys(P);
export function icon(name, { size = 20, cls = "", stroke = 1.7, fill = "none" } = {}) {
  const d = P[name] || P.folder;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("fill", fill);
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", stroke);
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (cls) svg.setAttribute("class", cls);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
// Launcher / favicon mark, as an inline SVG string (crimson tile + white cap glyph).
export const FAVICON = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d21f3c"/><stop offset="1" stop-color="#7d0d1e"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 26 32 17l18 9-18 9z"/><path d="M22 30v9c5.6 3.2 14.4 3.2 20 0v-9"/><path d="M50 26v10"/></g></svg>`);
