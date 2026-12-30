// Trạng thái giữa các trang. Thời điểm gốc và bộ lọc nằm trong sessionStorage, không đặt lên URL.

const KEY = "du-bao-dien-nang";

interface State {
  goc?: string;
  ketQua?: { tam: string; nhom: string; trang: number };
  duLieu?: { thang: string | null; trang: number };
}

function read(): State {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as State;
  } catch {
    return {};
  }
}

export function get<K extends keyof State>(k: K): State[K] {
  return read()[k];
}

export function set<K extends keyof State>(k: K, v: State[K]): void {
  const s = read();
  if (v === undefined) delete s[k]; else s[k] = v;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* trình duyệt chặn lưu trữ: bỏ qua, trang vẫn dùng được */
  }
}

// ------------------------------------------------------------------ giao diện sáng/tối
export type Theme = "sang" | "toi" | "he-thong";
const THEME_KEY = "giao-dien";

export function getTheme(): Theme {
  const v = localStorage.getItem(THEME_KEY);
  return v === "sang" || v === "toi" ? v : "he-thong";
}

export function applyTheme(t: Theme): void {
  try { localStorage.setItem(THEME_KEY, t); } catch { /* bỏ qua */ }
  const dark = t === "toi" || (t === "he-thong" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset["theme"] = dark ? "dark" : "light";
}
