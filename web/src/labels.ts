// Tên hiển thị cho khóa kỹ thuật (tên cột đặc trưng, siêu tham số). Không để lộ khóa ra giao diện.

const SUB: Record<string, string> = { sub1: "Khu bếp", sub2: "Phòng giặt", sub3: "Nước nóng và điều hòa" };

export function featLabel(k: string): string {
  let m = /^lag_(\d+)$/.exec(k);
  if (m) return m[1] === "0" ? "Điện năng giờ gốc t" : `Điện năng giờ t − ${m[1]}`;
  m = /^roll_(mean|std)_(\d+)$/.exec(k);
  if (m) return `${m[1] === "mean" ? "Trung bình" : "Độ lệch chuẩn"} ${m[2]} giờ gần nhất`;
  m = /^(sub\d)_lag_(\d)$/.exec(k);
  if (m) return `${SUB[m[1] ?? ""] ?? m[1]} ${m[2] === "0" ? "tại t" : "tại t − 1"}`;
  const fixed: Record<string, string> = {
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

export function paramLabel(k: string): string {
  const map: Record<string, string> = {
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

export function groupLabel(g: "co_so" | "A0" | "A2/A3"): string {
  return g === "co_so" ? "Mô hình cơ sở" : g === "A0" ? "A0: cấu hình ban đầu" : "A2/A3: sau cải tiến";
}

export function groupShort(g: "co_so" | "A0" | "A2/A3"): string {
  return g === "co_so" ? "Cơ sở" : g;
}
