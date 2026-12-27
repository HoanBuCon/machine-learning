// Kiểm danh sách cấm trong THIET_KE.md. Chạy: node tools/lint-ui.mjs [tệp...]
// Không đối số: quét static/css/*.css và src/**/*.ts. Thoát 1 nếu có vi phạm.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");

/** Bỏ chú thích nhưng giữ số dòng. */
function stripComments(src, kind) {
  const keep = (m) => m.replace(/[^\n]/g, " ");
  let out = src.replace(/\/\*[\s\S]*?\*\//g, keep);
  if (kind === "ts") out = out.replace(/(^|[^:"'`])\/\/[^\n]*/g, (m, p) => p + " ".repeat(m.length - p.length));
  return out;
}

/** Tách khối @media để biết dòng nào nằm trong @media. */
function mediaLines(src) {
  const inside = new Set();
  const re = /@media[^{]*\{/g;
  let m;
  while ((m = re.exec(src))) {
    let depth = 1, i = re.lastIndex;
    while (i < src.length && depth > 0) { if (src[i] === "{") depth++; else if (src[i] === "}") depth--; i++; }
    const a = src.slice(0, m.index).split("\n").length, b = src.slice(0, i).split("\n").length;
    for (let k = a; k <= b; k++) inside.add(k);
  }
  return inside;
}

/** Mỗi luật: id, mô tả, áp cho loại tệp nào, hàm tìm trả về danh sách {line, text}. */
export const RULES = [
  { id: "gradient", msg: "Không dùng gradient.", on: ["css", "ts"], re: /\b(linear|radial|conic)-gradient\(/ },
  { id: "backdrop", msg: "Không dùng backdrop-filter (kính mờ).", on: ["css", "ts"], re: /backdrop-filter\s*:/ },
  { id: "radius", msg: "border-radius chỉ dùng var(--r-*) hoặc 0.", on: ["css"], decl: /^border(-[a-z]+)*-radius$/, ok: (v) => /^(var\(--r-[a-z0-9-]+\)|0)$/.test(v) },
  { id: "shadow", msg: "box-shadow chỉ dùng var(--shadow-overlay) hoặc none.", on: ["css"], decl: /^box-shadow$/, ok: (v) => /^(var\(--shadow-overlay\)|none)$/.test(v) },
  { id: "color-literal", msg: "Màu thô chỉ được khai báo trong tokens.css.", on: ["css", "ts"], skipTokens: true,
    re: /(#[0-9a-fA-F]{3,8}\b(?![\w-]))|\b(rgba?|hsla?|oklch|lab|lch)\(/ },
  { id: "transition-all", msg: "Không dùng transition: all.", on: ["css", "ts"], re: /transition(-property)?\s*:[^;]*\ball\b/ },
  { id: "bounce", msg: "Không dùng đường cong nảy (cubic-bezier có hệ số ngoài 0–1).", on: ["css"],
    test: (line) => [...line.matchAll(/cubic-bezier\(([^)]*)\)/g)].some((m) => m[1].split(",").map(Number).some((v, i) => (i % 2 === 1) && (v < 0 || v > 1))) },
  { id: "hover-scale", msg: "Không phóng to khi rê chuột.", on: ["css"], block: /:hover[^{]*\{[^}]*transform\s*:[^;}]*scale\(/g },
  { id: "uppercase", msg: "Không viết hoa toàn bộ.", on: ["css"], re: /text-transform\s*:\s*uppercase/ },
  { id: "letter-spacing", msg: "Không chỉnh khoảng cách chữ.", on: ["css"], decl: /^letter-spacing$/, ok: (v) => /^(normal|0)$/.test(v) },
  { id: "overflow", msg: "Chỉ khối .cuon (hoặc bảng .tbl-wrap) được cuộn.", on: ["css"], block: /([^{}]+)\{[^}]*overflow(-[xy])?\s*:\s*(auto|scroll)[^}]*\}/g,
    allow: (sel) => /\.cuon\b|\.tbl-wrap\b/.test(sel) },
  { id: "side-border", msg: "Không dùng viền một bên dày hoặc có màu nhấn.", on: ["css"],
    decl: /^border-(left|right|top|bottom)$/, ok: (v) => /^(var\(--border\) solid var\(--c-(line|control-border)\)|0|none)$/.test(v) },
  { id: "font-size", msg: "font-size chỉ dùng var(--fs-*) hoặc inherit.", on: ["css"], skipTokens: true, decl: /^font-size$/, ok: (v) => /^(var\(--fs-[a-z0-9-]+\)|inherit)$/.test(v) },
  { id: "font-weight", msg: "font-weight chỉ dùng var(--fw-*) hoặc inherit.", on: ["css"], skipTokens: true, decl: /^font-weight$/, ok: (v) => /^(var\(--fw-[a-z0-9-]+\)|inherit)$/.test(v) },
  { id: "raw-px", msg: "Kích thước px thô chỉ được ở tokens.css (trừ 0, 1px, 2px và trong @media).", on: ["css"], skipTokens: true, skipMedia: true,
    test: (line) => [...line.matchAll(/(?<![\w.-])(\d+(\.\d+)?)px\b/g)].some((m) => !["0", "1", "2"].includes(m[1])) },
  { id: "emoji", msg: "Không dùng emoji.", on: ["css", "ts", "html"], re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u },
  { id: "marketing", msg: "Không dùng câu chữ quảng cáo.", on: ["ts", "html"],
    re: /(tuyệt vời|đột phá|mạnh mẽ|hàng đầu|thông minh vượt trội|trải nghiệm liền mạch|Chào mừng|🚀|seamless|powerful|revolutionary|cutting-edge)/i },
];

export function lintText(src, file) {
  const kind = file.endsWith(".css") ? "css" : file.endsWith(".html") ? "html" : "ts";
  const isTokens = basename(file) === "tokens.css";
  const clean = stripComments(src, kind === "html" ? "css" : kind);
  const lines = clean.split("\n");
  const media = kind === "css" ? mediaLines(clean) : new Set();
  const out = [];
  for (const r of RULES) {
    if (!r.on.includes(kind)) continue;
    if (r.skipTokens && isTokens) continue;
    if (r.block) {
      for (const m of clean.matchAll(r.block)) {
        if (r.allow && r.allow(m[1] ?? "")) continue;
        out.push({ rule: r.id, msg: r.msg, line: clean.slice(0, m.index).split("\n").length + (m[0].match(/^\s*\n*/)?.[0].split("\n").length ?? 1) - 1 });
      }
      continue;
    }
    if (r.decl) {
      lines.forEach((line, i) => {
        for (const m of line.matchAll(/(?:^|[;{\s])([a-z-]+)\s*:\s*([^;{}]+?)\s*(?=;|}|$)/g)) {
          if (r.decl.test(m[1]) && !r.ok(m[2].replace(/\s+/g, " ").replace(/\s*!important$/, ""))) {
            out.push({ rule: r.id, msg: r.msg, line: i + 1, text: line.trim() });
          }
        }
      });
      continue;
    }
    lines.forEach((line, i) => {
      if (r.skipMedia && media.has(i + 1)) return;
      if (kind === "ts" && r.id === "color-literal" && /^\s*import\b/.test(line)) return;
      const hit = r.test ? r.test(line) : r.re.test(line);
      if (hit) out.push({ rule: r.id, msg: r.msg, line: i + 1, text: line.trim() });
    });
  }
  return out;
}

function walk(dir, exts) {
  const res = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) res.push(...walk(p, exts));
    else if (exts.some((e) => n.endsWith(e))) res.push(p);
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = process.argv.length > 2 ? process.argv.slice(2)
    : [...walk(join(ROOT, "static", "css"), [".css"]), ...walk(join(ROOT, "src"), [".ts"]), join(ROOT, "static", "index.html")];
  let n = 0;
  for (const f of files) {
    for (const v of lintText(readFileSync(f, "utf8"), f)) {
      n++;
      console.log(`${relative(ROOT, f)}:${v.line}  [${v.rule}] ${v.msg}${v.text ? "  → " + v.text.slice(0, 100) : ""}`);
    }
  }
  console.log(n ? `\n${n} vi phạm.` : `Không có vi phạm (${files.length} tệp).`);
  process.exit(n ? 1 : 0);
}
