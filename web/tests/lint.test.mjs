// Mỗi luật trong danh sách cấm có một ví dụ vi phạm và một ví dụ hợp lệ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RULES, lintText } from "../tools/lint-ui.mjs";

const CASES = {
  "gradient": { bad: ".a { background: linear-gradient(red, blue); }", good: ".a { background: var(--c-panel); }" },
  "backdrop": { bad: ".a { backdrop-filter: blur(8px); }", good: ".a { background: var(--c-raised); }" },
  "radius": { bad: ".a { border-radius: 10px; }", good: ".a { border-radius: var(--r-control); }" },
  "shadow": { bad: ".a { box-shadow: 0 1px 2px var(--c-line); }", good: ".a { box-shadow: var(--shadow-overlay); }" },
  "color-literal": { bad: ".a { color: #ff0000; }", good: ".a { color: var(--c-text); }" },
  "transition-all": { bad: ".a { transition: all var(--dur); }", good: ".a { transition: background-color var(--dur); }" },
  "bounce": { bad: ".a { transition: transform var(--dur) cubic-bezier(.3, 1.6, .5, 1); }", good: ".a { transition: transform var(--dur) cubic-bezier(.2, 0, 0, 1); }" },
  "hover-scale": { bad: ".a:hover { transform: scale(1.05); }", good: ".a:hover { background: var(--c-hover); }" },
  "uppercase": { bad: ".a { text-transform: uppercase; }", good: ".a { text-transform: none; }" },
  "letter-spacing": { bad: ".a { letter-spacing: var(--s-2); }", good: ".a { letter-spacing: normal; }" },
  "overflow": { bad: ".a { overflow: auto; }", good: ".cuon { overflow: auto; }" },
  "side-border": { bad: ".a { border-left: var(--s-4) solid var(--c-brand); }", good: ".a { border-left: var(--border) solid var(--c-line); }" },
  "font-size": { bad: ".a { font-size: 15px; }", good: ".a { font-size: var(--fs-14); }" },
  "font-weight": { bad: ".a { font-weight: 700; }", good: ".a { font-weight: var(--fw-medium); }" },
  "raw-px": { bad: ".a { margin: 12px; }", good: ".a { margin: var(--s-12); border: 1px solid var(--c-line); }\n@media (min-width: 768px) { .a { margin: 0; } }" },
  "emoji": { bad: "export const t = \"Xong 🎉\";", good: "export const t = \"Xong\";", file: "x.ts" },
  "marketing": { bad: "export const t = \"Trải nghiệm liền mạch\";", good: "export const t = \"Dự báo điện năng\";", file: "x.ts" },
};

test("mọi luật đều có ca kiểm", () => {
  assert.deepEqual(RULES.map((r) => r.id).sort(), Object.keys(CASES).sort());
});

for (const [id, c] of Object.entries(CASES)) {
  const file = c.file ?? "app.css";
  test(`${id}: ví dụ vi phạm bị bắt`, () => {
    assert.ok(lintText(c.bad, file).some((v) => v.rule === id), `không bắt được: ${c.bad}`);
  });
  test(`${id}: ví dụ hợp lệ không bị bắt`, () => {
    const hits = lintText(c.good, file).filter((v) => v.rule === id);
    assert.deepEqual(hits, [], `bắt nhầm: ${c.good}`);
  });
}

test("tokens.css được khai báo màu thô và px", () => {
  const src = ":root { --c-text: #171717; --s-12: 12px; }";
  assert.deepEqual(lintText(src, "static/css/tokens.css").filter((v) => ["color-literal", "raw-px"].includes(v.rule)), []);
});
