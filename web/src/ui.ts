// Component dùng chung. Mọi màn hình chỉ dựng giao diện qua các hàm này.

import { ApiError } from "./api.js";
import { h, nextId } from "./dom.js";
import { addHours, dtShort, isoDate, parts } from "./fmt.js";
import { icon, type IconName } from "./icons.js";

// ------------------------------------------------------------------ nút
type BtnKind = "primary" | "secondary" | "text" | "row";

export function button(label: string, opts: {
  kind?: BtnKind; size?: "sm"; icon?: IconName; type?: "button" | "submit"; onClick?: () => void;
  label?: string; disabled?: boolean;
} = {}): HTMLButtonElement {
  const kind = opts.kind ?? "secondary";
  const cls = ["btn", kind === "secondary" ? "" : `btn-${kind}`, opts.size ? `btn-${opts.size}` : ""].filter(Boolean).join(" ");
  const b = h("button", { class: cls, type: opts.type ?? "button", "aria-label": opts.label, disabled: opts.disabled },
    opts.icon ? icon(opts.icon) : null, label);
  if (opts.onClick) b.addEventListener("click", opts.onClick);
  return b;
}

/** Nút chỉ có icon: luôn có tên truy cập (aria-label) và tooltip cùng nội dung. */
export function iconButton(name: IconName, label: string, onClick?: () => void, tipPos?: "right"): HTMLButtonElement {
  const b = h("button", { class: "btn btn-icon", type: "button", "aria-label": label, "data-tip": label, "data-tip-pos": tipPos },
    icon(name));
  if (onClick) b.addEventListener("click", onClick);
  return b;
}

// ------------------------------------------------------------------ trường nhập
export interface Field { root: HTMLElement; control: HTMLInputElement | HTMLSelectElement; setError(msg: string | null): void }

export function field(label: string, control: HTMLInputElement | HTMLSelectElement, opts: {
  hint?: string; optional?: boolean; wrap?: HTMLElement; labelHidden?: boolean;
} = {}): Field {
  const id = control.id || nextId("f");
  control.id = id;
  const errId = `${id}-err`;
  const hintId = opts.hint ? `${id}-hint` : null;
  const err = h("div", { class: "fld-err", id: errId, hidden: true });
  const lab = h("label", { class: opts.labelHidden ? "vh" : "fld-label", for: id }, label,
    opts.optional ? h("span", { class: "fld-opt" }, " (tùy chọn)") : null);
  if (hintId) control.setAttribute("aria-describedby", hintId);
  const root = h("div", { class: "fld" }, lab, opts.wrap ?? control,
    hintId ? h("div", { class: "fld-hint", id: hintId }, opts.hint ?? "") : null, err);
  return {
    root, control,
    setError(msg) {
      err.replaceChildren();
      if (msg) {
        err.append(icon("error"), h("span", {}, msg));
        err.hidden = false;
        control.setAttribute("aria-invalid", "true");
        control.setAttribute("aria-describedby", [hintId, errId].filter(Boolean).join(" "));
      } else {
        err.hidden = true;
        control.removeAttribute("aria-invalid");
        if (hintId) control.setAttribute("aria-describedby", hintId); else control.removeAttribute("aria-describedby");
      }
    },
  };
}

/** Ô chọn: giữ <select> gốc (bàn phím, bộ chọn của điện thoại), chỉ thay dáng và mũi tên. */
export function select(options: { value: string; label: string }[], value: string, opts: { size?: "sm"; name?: string } = {}):
  { wrap: HTMLElement; el: HTMLSelectElement } {
  const el = h("select", { name: opts.name });
  for (const o of options) el.append(h("option", { value: o.value, selected: o.value === value }, o.label));
  el.value = value;
  const wrap = h("span", { class: opts.size ? "sel sel-sm" : "sel" }, el, icon("chevronDown"));
  return { wrap, el };
}

// ------------------------------------------------------------------ chọn thời điểm gốc
export interface OriginPicker { root: HTMLElement; value(): string | null; set(iso: string): void; setError(m: string | null): void; focus(): void }

export function originPicker(min: string, max: string, value: string | null, onEnter?: () => void): OriginPicker {
  const date = h("input", { class: "inp inp-date", type: "date", min: isoDate(min), max: isoDate(max), required: true });
  const hours = Array.from({ length: 24 }, (_, i) => ({ value: String(i).padStart(2, "0"), label: `${String(i).padStart(2, "0")}:00` }));
  const hourSel = select(hours, "18");
  hourSel.el.setAttribute("aria-label", "Giờ gốc");
  const fDate = field("Ngày", date);
  const fHour = field("Giờ", hourSel.el, { wrap: hourSel.wrap });
  const row = h("div", { class: "fld-row" }, fDate.root, fHour.root);
  const err = h("div", { class: "fld-err", hidden: true, id: nextId("goc-err") });
  const root = h("div", { class: "fld" }, row, err);
  const set = (iso: string) => { date.value = isoDate(iso); hourSel.el.value = String(parts(iso).hh).padStart(2, "0"); };
  if (value) set(value);
  if (onEnter) date.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } });
  return {
    root, set,
    value() { return date.value ? `${date.value}T${hourSel.el.value}:00` : null; },
    setError(m) {
      err.replaceChildren();
      err.hidden = !m;
      if (m) err.append(icon("error"), h("span", {}, m));
      if (m) { date.setAttribute("aria-invalid", "true"); date.setAttribute("aria-describedby", err.id); }
      else { date.removeAttribute("aria-invalid"); date.removeAttribute("aria-describedby"); }
    },
    focus() { date.focus(); },
  };
}

// ------------------------------------------------------------------ trạng thái
export function loading(text = "Đang tải"): HTMLElement {
  return h("div", { class: "loading", role: "status" }, icon("spinner", "spin"), text);
}

export function stateView(kind: "empty" | "filtered" | "error" | "notfound", title: string, text: string,
  action?: { label: string; onClick: () => void }): HTMLElement {
  const iconName: IconName = kind === "error" ? "error" : kind === "filtered" ? "search" : kind === "notfound" ? "info" : "inbox";
  return h("div", { class: kind === "error" ? "state state-err" : "state", role: kind === "error" ? "alert" : null },
    icon(iconName, "state-icon"),
    h("h2", { class: "state-title" }, title),
    h("p", { class: "state-text" }, text),
    action ? button(action.label, { onClick: action.onClick }) : null);
}

/** Lỗi tải: 404 không có nút "Thử lại"; lỗi khác có. */
export function errorView(e: unknown, retry: () => void): HTMLElement {
  const err = e instanceof ApiError ? e : new ApiError("Đã xảy ra lỗi không xác định.", 0, null);
  if (err.status === 404) return stateView("notfound", "Không tìm thấy", err.message);
  if (err.status === 503) return stateView("error", "Máy chủ chưa sẵn sàng", err.message);
  return stateView("error", "Không tải được dữ liệu", err.message, { label: "Thử lại", onClick: retry });
}

export function status(kind: "ok" | "warn" | "err" | "muted", text: string): HTMLElement {
  const name: IconName = kind === "ok" ? "checkCircle" : kind === "warn" ? "warning" : kind === "err" ? "error" : "info";
  return h("span", { class: `stt stt-${kind}` }, icon(name), text);
}

export function note(text: string | Node, kind: "info" | "warn" = "info"): HTMLElement {
  return h("p", { class: kind === "warn" ? "note note-warn" : "note" }, icon(kind === "warn" ? "warning" : "info"), text);
}

// ------------------------------------------------------------------ bảng
export interface Column<T> {
  key: string; label: string; num?: boolean; rowHeader?: boolean;
  cell: (row: T) => string | Node;
}

export function table<T>(caption: string, cols: Column<T>[], rows: T[], opts: { inPanel?: boolean } = {}): HTMLElement {
  const capId = nextId("cap");
  const thead = h("thead", {}, h("tr", {}, cols.map((c) =>
    h("th", { scope: "col", class: c.num ? "num" : null }, c.label))));
  const tbody = h("tbody", {}, rows.map((r) => h("tr", {}, cols.map((c) => {
    const content = c.cell(r);
    return c.rowHeader
      ? h("th", { scope: "row", class: c.num ? "num" : null }, content)
      : h("td", { class: c.num ? "num" : null }, content);
  }))));
  const t = h("table", { class: opts.inPanel ? "tbl tbl-in-panel" : "tbl", "aria-labelledby": capId },
    h("caption", { class: "vh", id: capId }, caption), thead, tbody);
  return h("div", { class: "tbl-wrap" }, t);
}

/** Bảng kèm danh sách hai dòng. Khi bảng không đủ chỗ trong vùng chứa (đo thật bằng ResizeObserver),
 *  hiện danh sách hai dòng thay vì ép cuộn ngang. */
export function adaptiveTable(tbl: HTMLElement, list: HTMLElement): HTMLElement {
  const box = h("div", { class: "rt" }, tbl, list);
  let lastW = -1;
  const fit = () => {
    const w = box.clientWidth;
    if (w === lastW || w === 0) return;
    lastW = w;
    delete box.dataset["narrow"];
    const t = tbl.querySelector("table");
    if (t && t.scrollWidth > w) box.dataset["narrow"] = "";
  };
  new ResizeObserver(fit).observe(box);
  return box;
}

/** Danh sách hai dòng thay bảng nhiều cột khi không đủ chỗ. */
export function list2<T>(label: string, rows: T[], top: (r: T) => [string | Node, string | Node], sub: (r: T) => (string | Node)[]): HTMLElement {
  return h("ul", { class: "list2", "aria-label": label }, rows.map((r) => {
    const [a, b] = top(r);
    return h("li", {}, h("div", { class: "list2-top" }, h("span", {}, a), h("span", { class: "num" }, b)),
      h("div", { class: "list2-sub" }, sub(r).map((s) => h("span", {}, s))));
  }));
}

/** Phần hiếm dùng, gập lại mặc định. */
export function disclosure(title: string, ...body: Node[]): HTMLDetailsElement {
  return h("details", { class: "more" }, h("summary", {}, icon("chevronRight"), title), ...body);
}

export function pagination(page: number, pages: number, info: string, go: (p: number) => void): HTMLElement {
  const prev = button("Trang trước", { kind: "text", size: "sm", icon: "chevronLeft", disabled: page <= 1, onClick: () => go(page - 1) });
  const next = button("Trang sau", { kind: "text", size: "sm", disabled: page >= pages, onClick: () => go(page + 1) });
  next.append(icon("chevronRight"));
  const infoEl = h("span", { class: "pg-info", "aria-live": "polite" }, info);
  // Chỉ một trang thì không cần nút chuyển trang.
  if (pages <= 1) return h("div", { class: "pg" }, infoEl);
  return h("nav", { class: "pg", "aria-label": "Phân trang" },
    infoEl, h("span", { class: "tab" }, `Trang ${page}/${pages}`), prev, next);
}

// ------------------------------------------------------------------ biểu đồ đường SVG
const NS = "http://www.w3.org/2000/svg";
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export interface ChartInput {
  start: string;                                  // giờ đầu trục x
  hours: number;                                  // số giờ trên trục
  actual: { t: string; kwh: number | null }[];
  origin: string;
  forecast: { t: string; kwh: number }[];
  label: string;
}

function hourIndex(start: string, t: string): number {
  const a = parts(start), b = parts(t);
  return (Date.UTC(b.y, b.m - 1, b.d, b.hh) - Date.UTC(a.y, a.m - 1, a.d, a.hh)) / 3_600_000;
}

const CHART_H = 280;

export function lineChart(d: ChartInput): HTMLElement {
  const box = h("div", {});
  let lastW = -1;
  new ResizeObserver(() => {
    const w = Math.round(box.clientWidth);
    if (w > 0 && w !== lastW) { lastW = w; box.replaceChildren(chartSvg(d, w)); }
  }).observe(box);
  const sample = (cls: string, dot = false) => {
    const g = s("svg", { width: 24, height: 8, viewBox: "0 0 24 8", "aria-hidden": "true" });
    g.append(s("line", { x1: 0, x2: 24, y1: 4, y2: 4, class: cls }));
    if (dot) g.append(s("circle", { cx: 12, cy: 4, r: 3, class: "p-pred" }));
    return g;
  };
  const legend = h("div", { class: "legend", "aria-hidden": "true" },
    h("span", {}, sample("s-actual"), "Thực tế (kWh)"),
    h("span", {}, sample("s-pred", true), "Dự báo của mô hình"),
    h("span", {}, sample("origin"), "Thời điểm gốc"),
    d.actual.some((p) => p.kwh === null) ? h("span", {}, "Đoạn trống: giờ thiếu số liệu đo") : null);
  return h("figure", {}, box, legend);
}

function chartSvg(d: ChartInput, W: number): SVGSVGElement {
  const H = CHART_H, L = 32, R = 8, T = 8, B = 24;
  const values = [...d.actual.map((p) => p.kwh ?? 0), ...d.forecast.map((p) => p.kwh)];
  const yMax = Math.max(1, Math.ceil(Math.max(...values) * 2) / 2);
  const x = (i: number) => L + (i / d.hours) * (W - L - R);
  const y = (v: number) => T + (1 - v / yMax) * (H - T - B);
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "chart", role: "img", "aria-label": d.label });
  const step = yMax <= 2 ? 0.5 : 1;
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    svg.append(s("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "grid" }));
    const tx = s("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end", class: "axis-text" });
    tx.textContent = v.toLocaleString("vi-VN");
    svg.append(tx);
  }
  // Vạch trục thời gian ở 00:00 mỗi ngày; màn rộng thêm 12:00. Nhãn hẹp chỉ ghi ngày.
  const wide = W >= 560;
  for (let i = 0; i <= d.hours; i++) {
    const t = addHours(d.start, i);
    const hh = parts(t).hh;
    if (hh !== 0 && !(wide && hh === 12)) continue;
    svg.append(s("line", { x1: x(i), x2: x(i), y1: H - B, y2: H - B + 4, class: "grid" }));
    const tx = s("text", { x: x(i), y: H - 6, "text-anchor": "middle", class: "axis-text" });
    tx.textContent = wide ? dtShort(t) : dtShort(t).split(" ")[1] ?? "";
    svg.append(tx);
  }
  const oi = hourIndex(d.start, d.origin);
  svg.append(s("line", { x1: x(oi), x2: x(oi), y1: T, y2: H - B, class: "origin" }));
  let path = "", pen = false;
  for (const p of d.actual) {
    if (p.kwh === null) { pen = false; continue; }
    path += `${pen ? "L" : "M"}${x(hourIndex(d.start, p.t)).toFixed(1)} ${y(p.kwh).toFixed(1)} `;
    pen = true;
  }
  svg.append(s("path", { d: path, class: "s-actual" }));
  const o = d.actual.find((p) => p.t === d.origin);
  if (o && o.kwh !== null) {
    const pts = [{ i: oi, v: o.kwh }, ...d.forecast.map((p) => ({ i: hourIndex(d.start, p.t), v: p.kwh }))];
    svg.append(s("path", { d: pts.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" "), class: "s-pred" }));
  }
  for (const p of d.forecast) svg.append(s("circle", { cx: x(hourIndex(d.start, p.t)), cy: y(p.kwh), r: 4, class: "p-pred" }));
  return svg;
}
