// Khung ứng dụng: thanh bên, thanh trên, thanh đáy (điện thoại), định tuyến, menu giao diện.

import { clear, h } from "./dom.js";
import { icon, type IconName } from "./icons.js";
import { applyTheme, getTheme, type Theme } from "./store.js";
import { iconButton } from "./ui.js";
import { pageDuBao } from "./pages/du-bao.js";
import { pageDuLieu } from "./pages/du-lieu.js";
import { pageKetQua } from "./pages/ket-qua.js";
import { pageMoHinh } from "./pages/mo-hinh.js";
import { pageThuSoLieu } from "./pages/thu-so-lieu.js";
import { pageTongQuan } from "./pages/tong-quan.js";
import { stateView } from "./ui.js";

export interface Ctx {
  content: HTMLElement;
  setTitle(title: string): void;
  setActions(...nodes: Node[]): void;
  navigate(path: string): void;
  /** Gọi lại khi rời trang (huỷ yêu cầu đang chờ). */
  signal: AbortSignal;
}

interface Route { path: string; label: string; short: string; icon: IconName; group: "Dùng mô hình" | "Đánh giá"; render(ctx: Ctx): void }

const ROUTES: Route[] = [
  { path: "/", label: "Tổng quan", short: "Tổng quan", icon: "home", group: "Dùng mô hình", render: pageTongQuan },
  { path: "/du-bao", label: "Dự báo", short: "Dự báo", icon: "forecast", group: "Dùng mô hình", render: pageDuBao },
  { path: "/thu-so-lieu", label: "Thử số liệu", short: "Thử số liệu", icon: "edit", group: "Dùng mô hình", render: pageThuSoLieu },
  { path: "/ket-qua", label: "Kết quả kiểm tra", short: "Kết quả", icon: "table", group: "Đánh giá", render: pageKetQua },
  { path: "/du-lieu", label: "Dữ liệu theo giờ", short: "Dữ liệu", icon: "data", group: "Đánh giá", render: pageDuLieu },
  { path: "/mo-hinh", label: "Mô hình", short: "Mô hình", icon: "model", group: "Đánh giá", render: pageMoHinh },
];
const BOTTOM = ["/", "/du-bao", "/ket-qua", "/du-lieu"];
const APP_NAME = "Dự báo điện năng";

const app = document.getElementById("app") as HTMLElement;
const SB_KEY = "thanh-ben";
const tablet = matchMedia("(min-width: 768px) and (max-width: 1023px)");

// ------------------------------------------------------------------ menu (giao diện, "Thêm")
function closeMenus(except?: HTMLElement): void {
  document.querySelectorAll<HTMLElement>(".menu").forEach((m) => {
    if (m === except) return;
    m.hidden = true;
    m.parentElement?.querySelector("[aria-haspopup]")?.setAttribute("aria-expanded", "false");
  });
}

function menu(trigger: HTMLButtonElement, items: () => HTMLElement[], up = false): HTMLElement {
  const m = h("div", { class: up ? "menu menu-up" : "menu", role: "menu", hidden: true });
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  const focusables = () => Array.from(m.querySelectorAll<HTMLElement>("[role^=menuitem]"));
  const open = () => {
    closeMenus(m);
    m.replaceChildren(...items());
    m.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const checked = m.querySelector<HTMLElement>("[aria-checked=true]") ?? focusables()[0];
    checked?.focus();
  };
  trigger.addEventListener("click", (e) => { e.stopPropagation(); if (m.hidden) open(); else closeMenus(); });
  m.addEventListener("keydown", (e) => {
    const list = focusables();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); closeMenus(); trigger.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === "Tab") { closeMenus(); }
  });
  return h("div", { class: "menu-wrap" }, trigger, m);
}

const THEMES: { v: Theme; label: string; icon: IconName }[] = [
  { v: "sang", label: "Sáng", icon: "sun" }, { v: "toi", label: "Tối", icon: "moon" },
  { v: "he-thong", label: "Theo hệ thống", icon: "monitor" },
];

function themeItems(after?: () => void): HTMLElement[] {
  const cur = getTheme();
  return THEMES.map((t) => {
    const b = h("button", { class: "menu-item", type: "button", role: "menuitemradio", "aria-checked": String(t.v === cur), tabindex: -1 },
      icon(t.icon), t.label, icon("check", "menu-check"));
    b.addEventListener("click", () => { applyTheme(t.v); closeMenus(); refreshThemeIcon(); after?.(); });
    return b;
  });
}

let themeBtn: HTMLButtonElement;
function refreshThemeIcon(): void {
  const t = THEMES.find((x) => x.v === getTheme()) ?? THEMES[2]!;
  themeBtn.replaceChildren(icon(t.icon));
  const label = `Giao diện: ${t.label}`;
  themeBtn.setAttribute("aria-label", label);
  themeBtn.dataset["tip"] = label;
}

// ------------------------------------------------------------------ khung
function link(r: Route, cls: string, label: string): HTMLAnchorElement {
  const a = h("a", { class: cls, href: r.path, "data-path": r.path }, icon(r.icon), h("span", { class: cls === "sb-link" ? "sb-label" : "" }, label));
  if (cls === "sb-link") { a.dataset["tip"] = r.label; a.dataset["tipPos"] = "right"; }
  return a;
}

themeBtn = iconButton("monitor", "Giao diện");
const themeMenu = menu(themeBtn, () => themeItems());
refreshThemeIcon();

const collapseBtn = iconButton("panelLeft", "Thu gọn thanh bên", () => toggleSidebar(), "right");
const sidebar = h("aside", { class: "sb", "aria-label": "Điều hướng chính" },
  h("div", { class: "sb-head" }, icon("bolt", "sb-logo"), h("span", { class: "sb-name" }, APP_NAME), collapseBtn),
  h("nav", { class: "sb-nav cuon", "aria-label": "Các trang" }, (["Dùng mô hình", "Đánh giá"] as const).map((g) =>
    h("div", { class: "sb-group" }, h("div", { class: "sb-group-title", id: `g-${g.replace(/\s/g, "-")}` }, h("span", {}, g)),
      h("ul", { "aria-labelledby": `g-${g.replace(/\s/g, "-")}` }, ROUTES.filter((r) => r.group === g).map((r) => h("li", {}, link(r, "sb-link", r.label))))))));

const titleEl = h("h1", { id: "tieu-de-trang", tabindex: -1 });
const actionsEl = h("div", { class: "tb-actions" });
const topbar = h("header", { class: "tb" }, titleEl, actionsEl, themeMenu);
const content = h("main", { class: "content", id: "noi-dung", "aria-labelledby": "tieu-de-trang" });

const moreBtn = h("button", { class: "bb-item", type: "button", "aria-label": "Thêm trang và giao diện" }, icon("more"), "Thêm");
const moreMenu = menu(moreBtn, () => [
  ...ROUTES.filter((r) => !BOTTOM.includes(r.path)).map((r) => {
    const a = h("a", { class: "menu-item", href: r.path, role: "menuitem", tabindex: -1 }, icon(r.icon), r.label);
    a.addEventListener("click", (e) => { e.preventDefault(); closeMenus(); navigate(r.path); });
    return a;
  }),
  h("div", { class: "menu-sep", role: "separator" }),
  ...themeItems(),
], true);
const bottombar = h("nav", { class: "bb", "aria-label": "Điều hướng chính (điện thoại)" },
  ROUTES.filter((r) => BOTTOM.includes(r.path)).map((r) => link(r, "bb-item", r.short)), moreMenu);

const skip = h("a", { class: "skip", href: "#noi-dung" }, "Bỏ qua tới nội dung");
skip.addEventListener("click", (e) => { e.preventDefault(); titleEl.focus(); });
app.replaceChildren(skip, sidebar, h("div", { class: "main" }, topbar, content), bottombar);

function setSidebar(mode: "full" | "rail"): void {
  app.dataset["sb"] = mode;
  const label = mode === "rail" ? "Mở rộng thanh bên" : "Thu gọn thanh bên";
  collapseBtn.setAttribute("aria-label", label);
  collapseBtn.dataset["tip"] = label;
  collapseBtn.setAttribute("aria-expanded", String(mode === "full"));
}

function toggleSidebar(): void {
  if (tablet.matches) {   // tablet: mở đè lên nội dung, tự thu khi chuyển trang
    if ("sbOpen" in app.dataset) delete app.dataset["sbOpen"]; else app.dataset["sbOpen"] = "";
    collapseBtn.setAttribute("aria-expanded", String("sbOpen" in app.dataset));
    return;
  }
  const next = app.dataset["sb"] === "rail" ? "full" : "rail";
  try { localStorage.setItem(SB_KEY, next); } catch { /* bỏ qua */ }
  setSidebar(next);
}
setSidebar(localStorage.getItem(SB_KEY) === "rail" ? "rail" : "full");

// ------------------------------------------------------------------ định tuyến
let controller = new AbortController();

function render(): void {
  controller.abort();
  controller = new AbortController();
  closeMenus();
  delete app.dataset["sbOpen"];
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const route = ROUTES.find((r) => r.path === path);
  document.querySelectorAll<HTMLAnchorElement>("a[data-path]").forEach((a) => {
    if (a.dataset["path"] === path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  moreBtn.toggleAttribute("data-current", !!route && !document.querySelector(".bb a[aria-current]"));
  clear(content);
  actionsEl.replaceChildren();
  const ctx: Ctx = {
    content,
    // Tiêu đề tab chỉ dùng tên trang cố định, không chứa dữ liệu người dùng nhập.
    setTitle(t) { titleEl.textContent = t; document.title = `${route?.label ?? "Không tìm thấy trang"} · ${APP_NAME}`; },
    setActions(...nodes) { actionsEl.replaceChildren(...nodes); },
    navigate,
    signal: controller.signal,
  };
  if (!route) {
    ctx.setTitle("Không tìm thấy trang");
    content.append(stateView("notfound", "Không có trang này", "Địa chỉ không khớp trang nào của ứng dụng. Chọn một trang ở thanh điều hướng."));
    return;
  }
  ctx.setTitle(route.label);
  route.render(ctx);
}

export function navigate(path: string): void {
  if (path !== location.pathname) history.pushState({}, "", path);
  render();
  window.scrollTo(0, 0);
  titleEl.focus({ preventScroll: true });
}

document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (!a || a.target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.hash) return;
  e.preventDefault();
  navigate(url.pathname);
});
document.addEventListener("click", () => closeMenus());
window.addEventListener("popstate", render);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (getTheme() === "he-thong") applyTheme("he-thong"); });
render();
