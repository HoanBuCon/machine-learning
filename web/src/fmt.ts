// Định dạng số và thời gian theo tiếng Việt (dấu phẩy thập phân, ngày/tháng/năm).

const nf = new Map<number, Intl.NumberFormat>();

export function num(v: number | null | undefined, digits = 3): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  let f = nf.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    nf.set(digits, f);
  }
  return f.format(v);
}

/** Hiệu số có dấu: +0,725 / −0,178 (dấu trừ U+2212). */
export function signed(v: number | null | undefined, digits = 3): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  const s = num(Math.abs(v), digits);
  return Number(s.replace(/\./g, "").replace(",", ".")) === 0 ? s : (v > 0 ? "+" : "−") + s;
}

export function int(v: number): string {
  return new Intl.NumberFormat("vi-VN").format(v);
}

/** "2010-01-15T18:00" → các phần theo giờ địa phương của dữ liệu (không đổi múi giờ). */
export function parts(iso: string): { y: number; m: number; d: number; hh: number } {
  const [date = "", time = "00:00"] = iso.replace(" ", "T").split("T");
  const [y, m, d] = date.split("-").map(Number);
  const hh = Number(time.slice(0, 2));
  return { y: y ?? 0, m: m ?? 1, d: d ?? 1, hh };
}

const WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

export function weekday(iso: string): string {
  const p = parts(iso);
  return WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] ?? "";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 18:00 15/01/2010 */
export function dt(iso: string): string {
  const p = parts(iso);
  return `${pad(p.hh)}:00 ${pad(p.d)}/${pad(p.m)}/${p.y}`;
}

/** 18:00 15/01 */
export function dtShort(iso: string): string {
  const p = parts(iso);
  return `${pad(p.hh)}:00 ${pad(p.d)}/${pad(p.m)}`;
}

export function hour(iso: string): string {
  return `${pad(parts(iso).hh)}:00`;
}

export function month(ym: string): string {
  const [y, m] = ym.split("-");
  return `${m}/${y}`;
}

export function isoDate(iso: string): string {
  return iso.slice(0, 10);
}

/** Cộng k giờ vào chuỗi "YYYY-MM-DDTHH:00" (lưới giờ của dữ liệu, không có giờ mùa hè). */
export function addHours(iso: string, k: number): string {
  const p = parts(iso);
  const t = new Date(Date.UTC(p.y, p.m - 1, p.d, p.hh + k));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:00`;
}
