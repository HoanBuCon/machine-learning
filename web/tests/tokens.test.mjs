// Đọc thẳng static/css/tokens.css: xám trung tính phải R = G = B, các cặp màu phải đủ tương phản WCAG 2.2 AA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../static/css/tokens.css", import.meta.url), "utf8");

/** Trích token màu hex trong một khối selector. */
export function block(src, selector) {
  const i = src.indexOf(selector + " {");
  assert.ok(i >= 0, `không thấy khối ${selector}`);
  let depth = 0, j = src.indexOf("{", i);
  const start = j;
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}" && --depth === 0) break; }
  const body = src.slice(start + 1, j);
  const tokens = {}, neutral = new Set();
  for (const line of body.split("\n")) {
    const m = /--(c-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/.exec(line);
    if (!m) continue;
    tokens[m[1]] = m[2];
    if (line.includes("@neutral")) neutral.add(m[1]);
  }
  return { tokens, neutral };
}

const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const lum = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const light = block(SRC, ":root");
const dark = block(SRC, ':root[data-theme="dark"]');
const dk = { tokens: { ...light.tokens, ...dark.tokens }, neutral: new Set([...light.neutral, ...dark.neutral]) };

// [chữ/hình, nền, ngưỡng]. 4.5 cho chữ thường; 3 cho thành phần giao diện và đồ họa (WCAG 1.4.11).
const PAIRS = [
  ...["c-bg", "c-panel", "c-raised", "c-input", "c-hover", "c-selected"].map((bg) => ["c-text", bg, 4.5]),
  ...["c-bg", "c-panel", "c-raised", "c-input", "c-hover", "c-selected"].map((bg) => ["c-text-2", bg, 4.5]),
  ["c-on-primary", "c-primary", 4.5], ["c-on-primary", "c-primary-hover", 4.5],
  ["c-focus", "c-bg", 3], ["c-focus", "c-panel", 3], ["c-focus", "c-input", 3],
  ["c-control-border", "c-bg", 3], ["c-control-border", "c-panel", 3],
  ["c-brand", "c-bg", 3], ["c-brand", "c-panel", 3],
  ...["c-success", "c-warning", "c-danger"].flatMap((c) => [[c, "c-bg", 4.5], [c, "c-panel", 4.5], [c, "c-raised", 4.5]]),
];

for (const [name, theme] of [["sáng", light], ["tối", dk]]) {
  test(`${name}: token @neutral có R = G = B`, () => {
    assert.ok(theme.neutral.size >= 10);
    for (const k of theme.neutral) {
      const [r, g, b] = rgb(theme.tokens[k]);
      assert.ok(r === g && g === b, `${k} = ${theme.tokens[k]} không trung tính`);
    }
  });
  for (const [fg, bg, min] of PAIRS) {
    test(`${name}: ${fg} trên ${bg} ≥ ${min}`, () => {
      const a = theme.tokens[fg], b = theme.tokens[bg];
      assert.ok(a && b, `thiếu token ${fg} hoặc ${bg}`);
      const c = contrast(a, b);
      assert.ok(c >= min, `${a} trên ${b} chỉ đạt ${c.toFixed(2)}`);
    });
  }
}

test("hàm tương phản đúng với giá trị chuẩn", () => {
  assert.equal(contrast("#000000", "#FFFFFF").toFixed(1), "21.0");
  assert.equal(contrast("#767676", "#FFFFFF").toFixed(2), "4.54");
});
