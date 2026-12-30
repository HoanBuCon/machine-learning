// Trạng thái giữa các trang. Thời điểm gốc và bộ lọc nằm trong sessionStorage, không đặt lên URL.
const KEY = "du-bao-dien-nang";
function read() {
    try {
        return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    }
    catch {
        return {};
    }
}
export function get(k) {
    return read()[k];
}
export function set(k, v) {
    const s = read();
    if (v === undefined)
        delete s[k];
    else
        s[k] = v;
    try {
        sessionStorage.setItem(KEY, JSON.stringify(s));
    }
    catch {
        /* trình duyệt chặn lưu trữ: bỏ qua, trang vẫn dùng được */
    }
}
const THEME_KEY = "giao-dien";
export function getTheme() {
    const v = localStorage.getItem(THEME_KEY);
    return v === "sang" || v === "toi" ? v : "he-thong";
}
export function applyTheme(t) {
    try {
        localStorage.setItem(THEME_KEY, t);
    }
    catch { /* bỏ qua */ }
    const dark = t === "toi" || (t === "he-thong" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset["theme"] = dark ? "dark" : "light";
}
