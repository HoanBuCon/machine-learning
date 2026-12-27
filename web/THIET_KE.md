# Tài liệu thiết kế: web demo dự báo điện năng

Phạm vi: giao diện demo cho mô hình cuối của báo cáo (XGBoost, 4 tầm dự báo). Web chỉ hiển thị những gì
có trong dữ liệu và kết quả của dự án (`data/processed/hourly.parquet`, `ket_qua/`, `mo_hinh/`). Không có
đăng nhập, không ghi dữ liệu.

## 1. Nguồn đã khảo sát

Đọc trang gốc ngày 27/12/2026 bằng trình duyệt; giá trị dưới đây chép từ chính trang đó.

| Nguồn | Trang đã đọc | Lấy gì |
|---|---|---|
| IBM Carbon | Data table, mục Style/Specifications (carbondesignsystem.com) | Hàng bảng 24/32/40/48/64 px; đầu cột luôn cùng chiều cao với hàng; phân trang cao bằng hàng bảng; chữ đầu cột 14/600, chữ hàng 14/400; khoảng cách cột 16 px. |
| Microsoft Fluent 2 | Layout (fluent2.microsoft.design/layout) | Thang khoảng cách gốc 4 px; nhóm nội dung bằng khoảng trống thay cho đường kẻ; vùng chạm tối thiểu 44 × 44 cho iOS và web. |
| Atlassian | Foundations/Spacing, Foundations/Elevation (atlassian.design) | Thang 2, 4, 8, 12, 16, 24, 32 px, mỗi bậc có vai trò riêng: nhỏ cho đệm trong control, vừa cho component, lớn cho bố cục. Bóng chỉ đi cùng bề mặt "raised" và "overlay"; overlay dành cho dialog, menu thả xuống; chế độ tối dùng bề mặt sáng dần theo độ cao thay vì chỉ dựa vào bóng. |
| SAP Fiori | Object Page Floorplan (sap.com/design-system/fiori-design-web, bản v1.154) | Trang bản ghi: tiêu đề, hành động chung ở đầu trang, breadcrumb chỉ cho các cấp đi xuống; nhóm nhãn–giá trị không quá 5 cặp; trang tìm nhiều mục dùng List report, không dùng object page. |
| Salesforce Lightning (SLDS 1) | Data Tables (v1.lightningdesignsystem.com) | Đầu cột là `th scope="col"`; ô đầu tiên không phải thao tác của mỗi hàng là `th scope="row"`; bảng có tên qua `aria-labelledby`. |
| ServiceNow Horizon | Chỉ thấy mục lục (horizon.servicenow.com); trang thành phần trả 404 | Không lấy số liệu. Mục lục cho thấy họ có mẫu "Contextual side bar", "Filtering", "Loading", "Page templates". Không đọc thêm vì trang yêu cầu đồng ý cookie khi tiếp tục duyệt. |

Không đọc lại trong phiên này, dùng theo hiểu biết chung và ghi rõ: WCAG 2.2 (1.4.3 tương phản chữ 4.5:1,
1.4.11 tương phản thành phần 3:1, 2.4.11 focus không bị che, 2.5.8 vùng chạm tối thiểu 24 px).

Không lấy mẫu từ trang trưng bày giao diện do AI sinh ra.

## 2. Hướng thiết kế

Công cụ phân tích nội bộ kiểu doanh nghiệp: xám trung tính, mật độ vừa, bảng là trung tâm. Người dùng là
giảng viên và nhóm khi vấn đáp: cần thấy ngay dự báo, giá trị thực, sai số và nguồn gốc con số.

Thứ tự ưu tiên: đúng và rõ trạng thái > quét nhanh > hành động cạnh đối tượng > truy cập được > đẹp.

## 3. Token màu

Mọi màu trong `static/css/tokens.css`. Component chỉ dùng `var(--c-*)`. Xám trung tính có R = G = B
(kiểm bằng `tests/tokens.test.mjs`).

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `--c-bg` | #FFFFFF | #1C1C1C | nền trang |
| `--c-panel` | #F7F7F7 | #161616 | thanh bên, panel phải |
| `--c-raised` | #FFFFFF | #272727 | lớp nổi: menu, tooltip |
| `--c-input` | #EFEFEF | #292929 | ô nhập, ô chọn, nút phụ trên nền trang |
| `--c-input-on-panel` | #FFFFFF | #292929 | ô nhập đặt trên panel (sáng hơn panel) |
| `--c-hover` | #EFEFEF | #2A2A2A | hover hàng, mục menu |
| `--c-selected` | #E8E8E8 | #333333 | mục đang chọn |
| `--c-line` | #E2E2E2 | #343434 | đường kẻ, viền lớp nổi |
| `--c-text` | #171717 | #ECECEC | chữ chính |
| `--c-text-2` | #5C5C5C | #A6A6A6 | chữ phụ |
| `--c-primary` / `--c-on-primary` | #1F1F1F / #FFFFFF | #ECECEC / #171717 | nút primary |
| `--c-focus` | #171717 | #ECECEC | viền focus 2 px |
| `--c-brand` | #0B62C4 | #5AA2F0 | logo; đường dự báo trên biểu đồ. Không dùng cho chữ, nút, nền lớn |
| `--c-success` | #1A7F37 | #4AC26B | chữ, icon "khớp", "mô hình cuối" |
| `--c-warning` | #8A5A00 | #D9A43A | chữ, icon cảnh báo ngoài khoảng huấn luyện |
| `--c-danger` | #C4232D | #F47067 | lỗi trường, lỗi tải |

Màu thương hiệu xanh vì phổ biến ở công cụ doanh nghiệp (SAP, Microsoft), và vì cam/vàng trùng nghĩa với
warning. Màu ngữ nghĩa luôn đi kèm icon và chữ. "Thông tin" dùng xám.

Chế độ tối là xám than, không đen tuyệt đối. Ba lựa chọn Sáng, Tối, Theo hệ thống, lưu trong
`localStorage`; một đoạn script nhỏ trong `<head>` đặt `data-theme` trước lần vẽ đầu nên không nháy.

**Hạn chế đã biết:** mảng `--c-input` #EFEFEF trên nền trắng chỉ đạt khoảng 1,16:1, dưới mức 3:1 của WCAG
1.4.11. Bù bằng: nhãn luôn hiển thị phía trên, chữ gợi ý, viền focus 2 px đạt trên 15:1, và viền thật
`--c-control-border` (#767676 sáng, #8F8F8F tối) khi `prefers-contrast: more`.

## 4. Chữ

Be Vietnam Pro (giấy phép OFL, tự host ở `static/fonts/`), đủ dấu tiếng Việt. Ba độ đậm 400, 500, 600.

| Token | Cỡ / dòng | Dùng cho |
|---|---|---|
| `--fs-12` | 12 / 16 | chú thích biểu đồ, đơn vị |
| `--fs-13` | 13 / 20 | chữ phụ, nhãn trường, đầu bảng |
| `--fs-14` | 14 / 20 | chữ thân, ô bảng, nút |
| `--fs-16` | 16 / 24 | tiêu đề mục |
| `--fs-18` | 18 / 24 | tiêu đề trang |
| `--fs-hero` | 24 / 32 | duy nhất câu chính ở trang Tổng quan |

Viết hoa kiểu câu, không giãn chữ. Số, mã, ngày giờ dùng `font-variant-numeric: tabular-nums`. Số thập
phân dùng dấu phẩy theo tiếng Việt.

## 5. Bảng số đo (px), một bảng cho mọi trang

| Nhóm | Giá trị |
|---|---|
| Khoảng cách | 2, 4, 8, 12, 16, 24, 32 (`--s-2` … `--s-32`) |
| Control | cao 32; nhỏ 28; hành động trong hàng bảng 24 |
| Đệm ngang | nút 12; nút nhỏ 8; ô nhập 8 |
| Bảng | hàng 36; đầu bảng 32 (Carbon cho phép đầu cột bằng hàng; ở đây đầu bảng thấp hơn hàng 4 px theo yêu cầu dự án); hàng menu 32 |
| Icon | 16, nét 1,5 |
| Bo góc | nhãn 4; control và khối 6; dialog và ô soạn lớn 12; tròn hẳn chỉ cho nút gửi và gợi ý |
| Lề trang | `--page-x`: 16; 24 từ 1024 |
| Khung | thanh bên 232; thanh bên thu gọn 56; thanh trên 48; panel phải 352; cột đọc 740 |
| Vùng chạm | 44 khi `pointer: coarse`; desktop giữ 32 |

Mọi phần tử bám mép trái lề trang (tiêu đề, bộ lọc, chữ cột đầu, phân trang, breadcrumb) dùng chung
`--page-x`. Kiểm bằng `tools/do-trang.js` (đo `getBoundingClientRect` và `getComputedStyle`).

## 6. Mặt phẳng, viền, hộp

- Phân vùng bằng bố cục, nền và đường kẻ 1 px. Không thẻ viền bo góc bao từng nhóm, không hộp trong hộp.
- Ô nhập, ô chọn, nút phụ là mảng màu không viền. Viền chỉ cho lớp nổi (menu, tooltip), đường chia, ô
  đánh dấu.
- Mục đang chọn: nền `--c-selected` và chữ 500. Không vạch màu ở cạnh.
- Bóng `--shadow-overlay` chỉ cho lớp nổi tạm thời (theo Atlassian Elevation).

## 7. Khung ứng dụng

- Thanh bên cao hết màn hình: logo, tên "Dự báo điện năng", nút thu gọn; hai nhóm "Dự báo" và "Đánh giá".
- Thanh trên mỏng 48 px trên nền trang: breadcrumb bên trái, nút chọn giao diện bên phải. Mép phải của
  nút trùng mép phải nội dung.
- Không banner, không nhãn "Demo".

| Nhóm | Mục | Đường dẫn | Mẫu trang |
|---|---|---|---|
| Dự báo | Tổng quan | `/` | Trang chủ |
| Dự báo | Dự báo | `/du-bao` | Bản ghi |
| Dự báo | Thử số liệu | `/thu-so-lieu` | Form |
| Đánh giá | Kết quả kiểm tra | `/ket-qua` | Danh sách |
| Đánh giá | Dữ liệu theo giờ | `/du-lieu` | Danh sách |
| Đánh giá | Mô hình | `/mo-hinh` | Bản ghi |

Thời điểm gốc người dùng chọn và số liệu tự nhập không đưa vào URL hay tiêu đề tab; chúng nằm trong
`sessionStorage` và thân yêu cầu POST.

## 8. Mẫu trang

- **Danh sách** (Kết quả kiểm tra, Dữ liệu theo giờ): tiêu đề > bộ lọc một hàng > bảng sát mép, đầu bảng
  dính > phân trang liền đáy, cao bằng hàng bảng (Carbon). Chữ căn trái, số căn phải. Bảng yên: chỉ "Mô
  hình cuối" và "Thiếu số liệu" nổi lên, bằng icon và chữ, không nền màu.
- **Bản ghi** (Dự báo, Mô hình): cột trái là nội dung để đọc (biểu đồ, bảng dự báo); panel phải 352 là
  thao tác (chọn thời điểm, nút primary "Dự báo"), thuộc tính (tối đa 5 cặp mỗi nhóm, theo Fiori), rồi phần
  hiếm dùng gập lại (giá trị 27 đặc trưng).
- **Form** (Thử số liệu): một cột, nhãn phía trên, lỗi ngay dưới trường và đưa focus tới trường đầu tiên
  bị lỗi. Kết quả ghi "chưa được kiểm chứng" vì MAE của báo cáo chỉ đo trên số liệu thực.
- **Trang chủ**: một việc chính ở giữa (chọn thời điểm và dự báo), vài gợi ý chỉ điền chứ không gửi, một
  dòng liên kết tới kết quả đối chiếu mô hình. Không lưới thẻ KPI, không biểu đồ trang trí, không hiệu ứng.
- **Mỗi trang tối đa một nút primary.**
- **Trạng thái:** tải, rỗng, lỗi (có "Thử lại"), không khớp bộ lọc (có "Xóa bộ lọc"), 404 (không có "Thử
  lại"). Ứng dụng không có phân quyền nên không có trạng thái "không có quyền"; đây là chỗ lệch có lý do.

## 9. Component

Nút (primary, phụ, chữ; cỡ 32/28/24), ô chọn giữ `<select>` gốc và thay mũi tên, ô nhập số, nhóm trường,
bảng, phân trang, trạng thái, menu chọn giao diện, tooltip cho nút chỉ có icon, vùng cuộn `.cuon` (cuộn gốc
của trình duyệt, rãnh trong suốt, con trượt bo tròn; lint chặn `overflow: auto|scroll` ở chỗ khác), biểu đồ
đường SVG. Một bộ icon nét tự vẽ ở `src/icons.ts`, không emoji.

## 10. Responsive

- Dưới 1024: trang bản ghi thành một cột. Khối chọn thời điểm gốc lên đầu, phần còn lại của panel xuống
  dưới nội dung chính.
- Dưới 768: thanh đáy 4 mục (Tổng quan, Dự báo, Kết quả, Dữ liệu) và "Thêm". "Thêm" được đánh dấu khi
  trang hiện tại nằm trong menu của nó.
- Bảng không phụ thuộc mốc màn hình. `adaptiveTable` đo bảng thật bằng `ResizeObserver`. Khi bảng rộng hơn
  vùng chứa, nó hiện danh sách hai dòng cùng dữ liệu thay vì cuộn ngang.
- 768–1023: thanh bên chỉ còn icon; mở ra thì tự thu khi sang trang khác.
- Từ 1024: đầy đủ. Không cuộn ngang trang từ 320.

## 11. Truy cập và chuyển động

WCAG 2.2 AA ở cả hai chế độ. Dùng hoàn toàn bằng bàn phím; có liên kết "Bỏ qua tới nội dung". Đầu bảng
dính có `scroll-padding-top` để không che phần tử đang focus. Chuyển động 150 ms, chỉ `opacity` và
`transform`; tắt khi `prefers-reduced-motion`.

## 12. Danh sách cấm (lint: `tools/lint-ui.mjs`)

gradient; `backdrop-filter`; bo góc ngoài token; bóng ngoài `--shadow-overlay`; màu thô ngoài
`tokens.css`; `transition: all`, đường cong nảy, `scale` khi hover; emoji; câu tiếp thị; số px thô trong CSS
component (phải qua token, trừ viền 1 px và 2 px); `text-transform: uppercase`, `letter-spacing`; vùng cuộn
ngoài `.cuon`; viền màu dày ở một cạnh; cỡ chữ và độ đậm ngoài thang. Mỗi luật có ví dụ vi phạm và hợp lệ
trong `tests/lint.test.mjs`.

## 13. Kiểm tra đã chạy và chỗ lệch

Lệnh `npm run check` (typecheck, lint, test, build) và `python -m unittest discover -s web/tests` đều đạt.

- `tests/tokens.test.mjs` đọc thẳng `tokens.css`. Nó kiểm R = G = B cho mọi token `@neutral` và tương phản ở
  cả hai chế độ. Chữ và màu trạng thái phải đạt 4,5:1 trên nền, panel và nền nổi. Viền focus và màu nhấn
  phải đạt 3:1.
- Phá thử có chủ ý, rồi đã khôi phục:
  - `--c-text-2: #8C8C8C` làm 6 test tương phản hỏng.
  - `--c-panel: #F7F7F8` làm test R = G = B hỏng.
  - Thêm gradient, `border-radius: 9px` và `padding: 13px` vào `app.css` thì lint bắt cả ba.
- `tests/test_api.py` kiểm các điều sau:
  - Bốn giờ gợi ý đều nằm trong tập mẫu đánh giá.
  - Khoảng 300 dự báo qua API trùng cột `A2/A3 XGBoost` và ba mô hình cơ sở trong
    `ket_qua/test_predictions.parquet` (lệch ≤ 1e-6).
  - "Thử số liệu" với số liệu không đổi cho đúng dự báo gốc.
  - Các lỗi đầu vào được bắt.
  - Gọi HTTP thật cho các mã 200, 400, 404, 405, 413 và 422.
- `tools/do-trang.js` đo 6 trang ở 320, 375, 768, 1024 và 1280 px. Kết quả:
  - Không cuộn ngang.
  - Không khoảng cách nào ngoài thang 2/4/8/12/16/24/32 (cùng các bội 40/48/56/64 của khung).
  - Không cỡ chữ ngoài thang.
  - Không vùng bấm dưới 24 px (dưới 44 px khi con trỏ thô).
  - Mép trái nội dung ở đúng một giá trị mỗi khổ: 16 px trên điện thoại, 72 px trên tablet (thanh icon 56 + 16).

- Bốn trạng thái được kiểm trên cả 6 trang:
  - Đang tải: giả lập mạng chậm.
  - Lỗi kèm "Thử lại": giả lập mất kết nối; bấm "Thử lại" thì tải được lại.
  - Trống: chưa chọn giờ gốc.
  - Đã lọc: bộ lọc trang Kết quả.
- Trang 404 không có "Thử lại". Dữ liệu theo giờ: nếu tháng lưu từ lần trước không còn, trang tự về tháng
  mặc định thay vì kẹt ở trang lỗi.
- Bàn phím: thứ tự Tab theo thứ tự đọc. Mọi phần tử nhận focus có viền 2 px. Menu giao diện mở bằng Enter,
  di chuyển bằng mũi tên, Esc đóng menu và trả focus về nút.

Chỗ lệch so với yêu cầu, có lý do:

- Đầu bảng cao 32, hàng cao 36. Carbon khuyên đầu bảng cùng cao với hàng; giữ 32 theo thang đo của đề.
- Không có trạng thái "không có quyền", vì ứng dụng không có đăng nhập.
- Bảng dự báo 8 cột cần khoảng 890 px. Ở 1280 px vùng chính chỉ còn 696 px, nên trang Dự báo hiện danh
  sách hai dòng. Bảng chỉ hiện từ khoảng 1480 px.
- Ô ngày dùng `<input type="date">` gốc của trình duyệt. Cách hiển thị ngày tùy trình duyệt.

Chưa kiểm:

- Trình đọc màn hình thật (NVDA, VoiceOver).
- Safari và Firefox. Mới chạy trên Chromium của khung trình duyệt trong ứng dụng.
- Chế độ `prefers-contrast: more` mới kiểm qua lint và CSS, chưa chụp.
