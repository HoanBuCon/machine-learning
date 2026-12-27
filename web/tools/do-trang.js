// Đo trang đang mở. Dán vào console (hoặc chạy qua công cụ trình duyệt); trả về một đối tượng báo cáo.
// Kiểm: cuộn ngang, khoảng cách lệch thang 2/4/8/12/16/24/32, mép trái lệch, vùng bấm nhỏ, cỡ chữ ngoài thang.
(() => {
  const SCALE = [0, 1, 2, 4, 8, 12, 16, 24, 32, 40, 48, 56, 64];
  const FONT = [12, 13, 14, 16, 18, 24];
  const coarse = matchMedia("(pointer: coarse)").matches;
  const minTap = coarse ? 44 : 24;
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const all = [...document.querySelectorAll("#app *")].filter(vis);

  const spacing = [];
  for (const el of all) {
    const s = getComputedStyle(el);
    for (const p of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginBottom", "rowGap", "columnGap"]) {
      const v = parseFloat(s[p]);
      if (Number.isFinite(v) && v > 0 && !SCALE.includes(Math.round(v))) spacing.push(`${name(el)} ${p}=${v}`);
    }
  }
  const fonts = [...new Set(all.filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    .map((el) => parseFloat(getComputedStyle(el).fontSize)))].filter((v) => !FONT.includes(v));

  const taps = [...document.querySelectorAll("#app a[href], #app button, #app select, #app input, #app summary")].filter(vis)
    .filter((el) => { const r = el.getBoundingClientRect(); return r.height < minTap || (el.tagName !== "A" && r.width < minTap); })
    .filter((el) => !(el.tagName === "A" && el.closest("p, .home-link")))   // liên kết trong câu văn: ngoại lệ của WCAG 2.5.8
    .map((el) => { const r = el.getBoundingClientRect(); return `${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`; });

  const main = document.querySelector("main");
  const lefts = main ? [...main.querySelectorAll("h1, h2, .sec-sub, .filters, .home-title, legend")].filter(vis)
    .filter((el) => !el.closest(".rec-panel"))
    .map((el) => Math.round(el.getBoundingClientRect().left)) : [];

  return {
    rong: innerWidth, cao: innerHeight, pointer: coarse ? "coarse" : "fine",
    cuonNgang: document.documentElement.scrollWidth > innerWidth ? document.documentElement.scrollWidth - innerWidth : 0,
    khoangCachLechThang: spacing.slice(0, 20), soKhoangCachLech: spacing.length,
    coChuNgoaiThang: fonts,
    vungBamNho: taps.slice(0, 20), soVungBamNho: taps.length,
    mepTrai: [...new Set(lefts)],
  };
})();
