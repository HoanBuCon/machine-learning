// Bộ icon duy nhất của ứng dụng: nét 1,5 trên lưới 16 px, vẽ riêng cho dự án. Không emoji.
const PATHS = {
    home: "M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H10V10H6v3.5H3a.5.5 0 0 1-.5-.5z",
    forecast: "M2 12.5 6 8l3 2.5 5-6M10.5 4.5H14V8",
    edit: "M10.5 2.5l3 3L6 13H3v-3zM9 4l3 3",
    table: "M2.5 3h11v10h-11zM2.5 6.5h11M2.5 10h11M6.5 6.5V13",
    data: "M3 13.5V8M6.5 13.5V4.5M10 13.5V9.5M13.5 13.5V2.5",
    model: "M8 2 13.5 5v6L8 14 2.5 11V5zM2.5 5 8 8l5.5-3M8 8v6",
    more: "M3.5 8h.01M8 8h.01M12.5 8h.01",
    sun: "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1",
    moon: "M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z",
    monitor: "M2 3h12v8H2zM5.5 14h5M8 11v3",
    check: "M3 8.5 6.5 12 13 4.5",
    checkCircle: "M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM5.5 8.2l1.8 1.8 3.4-3.6",
    warning: "M8 2 14.5 13.5h-13zM8 6.5v3M8 11.5h.01",
    error: "M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM8 4.8v3.7M8 11h.01",
    info: "M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM8 7.5v4M8 5h.01",
    chevronDown: "M4 6l4 4 4-4",
    chevronRight: "M6 4l4 4-4 4",
    chevronLeft: "M10 4 6 8l4 4",
    panelLeft: "M2.5 3h11v10h-11zM6 3v10",
    bolt: "M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z",
    spinner: "M8 1.5A6.5 6.5 0 1 1 1.5 8",
    inbox: "M2 9.5 4 3h8l2 6.5V13H2zM2 9.5h3.5l1 1.5h3l1-1.5H14",
    search: "M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM14 14l-3.5-3.5",
    reset: "M2.5 8a5.5 5.5 0 1 0 1.7-4M2.5 2.5v3h3",
};
export function icon(name, cls = "") {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    if (cls)
        svg.setAttribute("class", cls);
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", PATHS[name]);
    svg.append(path);
    return svg;
}
