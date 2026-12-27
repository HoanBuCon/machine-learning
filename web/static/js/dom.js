// Tạo phần tử DOM an toàn: chữ luôn qua textContent, không dùng innerHTML cho dữ liệu.
export function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false)
            continue;
        if (k.startsWith("on") && typeof v === "function") {
            el.addEventListener(k.slice(2).toLowerCase(), v);
        }
        else if (k === "class") {
            el.className = String(v);
        }
        else if (v === true) {
            el.setAttribute(k, "");
        }
        else {
            el.setAttribute(k, String(v));
        }
    }
    append(el, children);
    return el;
}
export function append(el, children) {
    for (const c of children.flat()) {
        if (c === null || c === undefined || c === false)
            continue;
        el.append(typeof c === "number" ? String(c) : c);
    }
}
export function clear(el) {
    while (el.firstChild)
        el.firstChild.remove();
}
let uid = 0;
export function nextId(prefix) {
    uid += 1;
    return `${prefix}-${uid}`;
}
