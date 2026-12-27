// Tên hiển thị cho khóa kỹ thuật (tên cột đặc trưng, siêu tham số). Không để lộ khóa ra giao diện.
const SUB = { sub1: "Khu bếp", sub2: "Phòng giặt", sub3: "Nước nóng và điều hòa" };
export function featLabel(k) {
    let m = /^lag_(\d+)$/.exec(k);
    if (m)
        return m[1] === "0" ? "Điện năng giờ gốc t" : `Điện năng giờ t − ${m[1]}`;
    m = /^roll_(mean|std)_(\d+)$/.exec(k);
    if (m)
        return `${m[1] === "mean" ? "Trung bình" : "Độ lệch chuẩn"} ${m[2]} giờ gần nhất`;
    m = /^(sub\d)_lag_(\d)$/.exec(k);
    if (m)
        return `${SUB[m[1] ?? ""] ?? m[1]} ${m[2] === "0" ? "tại t" : "tại t − 1"}`;
    const fixed = {
        same_hour_prev_day: "Cùng giờ mục tiêu, ngày trước",
        same_hour_prev_week: "Cùng giờ mục tiêu, tuần trước",
        hour: "Giờ của mục tiêu",
        dayofweek: "Thứ của mục tiêu (0 = thứ hai)",
        month: "Tháng của mục tiêu",
        is_weekend: "Mục tiêu rơi vào cuối tuần",
        is_holiday: "Mục tiêu là ngày lễ",
        near_holiday: "Mục tiêu liền kề ngày lễ",
    };
    return fixed[k] ?? k;
}
export function paramLabel(k) {
    const map = {
        n_estimators: "Số cây",
        learning_rate: "Tốc độ học",
        max_depth: "Độ sâu tối đa",
        min_child_weight: "Tổng trọng số tối thiểu ở lá",
        subsample: "Tỉ lệ lấy mẫu dòng",
        colsample_bytree: "Tỉ lệ lấy mẫu cột mỗi cây",
        reg_lambda: "Hệ số điều chuẩn L2 (λ)",
    };
    return map[k] ?? k;
}
export function groupLabel(g) {
    return g === "co_so" ? "Mô hình cơ sở" : g === "A0" ? "A0: cấu hình ban đầu" : "A2/A3: sau cải tiến";
}
export function groupShort(g) {
    return g === "co_so" ? "Cơ sở" : g;
}
