// Trang chủ: một việc chính (chọn thời điểm gốc rồi dự báo), gợi ý chỉ điền, một dòng liên kết.

import { api, type TongQuan } from "../api.js";
import { h } from "../dom.js";
import { dt, weekday } from "../fmt.js";
import type { Ctx } from "../main.js";
import * as store from "../store.js";
import { button, errorView, loading, originPicker } from "../ui.js";

// Các giờ có số liệu thật trong tập kiểm tra 2010 (tests/test_api.py kiểm tra từng giờ).
export const GOI_Y = ["2010-01-15T18:00", "2010-03-07T09:00", "2010-07-14T12:00", "2010-10-20T07:00"];

export function pageTongQuan(ctx: Ctx): void {
  ctx.setTitle("Tổng quan");
  const load = () => {
    ctx.content.replaceChildren(loading());
    api.tongQuan().then((d) => draw(ctx, d), (e) => ctx.content.replaceChildren(errorView(e, load)));
  };
  load();
}

function draw(ctx: Ctx, d: TongQuan): void {
  const picker = originPicker(d.goc_nho_nhat, d.goc_lon_nhat, store.get("goc") ?? null, () => submit());
  const submit = () => {
    const v = picker.value();
    if (!v) { picker.setError("Chọn ngày gốc."); picker.focus(); return; }
    if (v < d.goc_nho_nhat || v > d.goc_lon_nhat) {
      picker.setError(`Chọn từ ${dt(d.goc_nho_nhat)} đến ${dt(d.goc_lon_nhat)}.`);
      picker.focus();
      return;
    }
    store.set("goc", v);
    ctx.navigate("/du-bao");
  };
  const form = h("form", { class: "home-form", novalidate: true }, picker.root,
    button("Dự báo", { kind: "primary", type: "submit" }));
  form.addEventListener("submit", (e) => { e.preventDefault(); submit(); });

  const chips = h("div", { class: "chips", role: "group", "aria-label": "Gợi ý thời điểm (chỉ điền vào ô chọn)" },
    GOI_Y.map((g) => {
      const b = h("button", { class: "chip", type: "button" }, `${weekday(g)}, ${dt(g)}`);
      b.addEventListener("click", () => { picker.set(g); picker.setError(null); picker.focus(); });
      return b;
    }));

  ctx.content.replaceChildren(h("div", { class: "home" },
    h("div", {},
      h("p", { class: "home-title" }, "Dự báo điện năng của hộ gia đình cho 1, 6, 12 và 24 giờ tới"),
      h("p", { class: "home-sub" },
        `Chọn một giờ gốc trong năm 2010 (tập kiểm tra của báo cáo). Mô hình chỉ dùng số liệu đến giờ đó.`)),
    form,
    h("div", {}, h("p", { class: "small muted", id: "goi-y" }, "Gợi ý"), chips),
    h("p", { class: "home-link" },
      h("span", {}, `Mô hình lưu lại khớp với báo cáo ở ${d.so_tam_khop}/${d.so_tam} tầm dự báo.`),
      h("a", { href: "/mo-hinh" }, "Xem đối chiếu"),
      h("a", { href: "/ket-qua" }, "Kết quả kiểm tra"))));
}
