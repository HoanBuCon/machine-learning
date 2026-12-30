// Gọi API của server.py. Số liệu người dùng gõ chỉ đi trong thân POST, không đặt lên URL.

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly field: string | null) {
    super(message);
  }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    const init: RequestInit = { method, headers: { Accept: "application/json" } };
    if (body !== undefined) {
      init.headers = { "Content-Type": "application/json", Accept: "application/json" };
      init.body = JSON.stringify(body);
    }
    res = await fetch(path, init);
  } catch {
    throw new ApiError("Không kết nối được máy chủ. Kiểm tra server.py còn chạy.", 0, null);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    throw new ApiError("Máy chủ trả về dữ liệu không đọc được.", res.status, null);
  }
  if (!res.ok) {
    const d = data as { loi?: string; truong?: string | null };
    throw new ApiError(d.loi ?? "Yêu cầu không thành công.", res.status, d.truong ?? null);
  }
  return data as T;
}

export interface TongQuan {
  du_lieu_tu: string; du_lieu_den: string; moc_kiem_tra: string;
  goc_nho_nhat: string; goc_lon_nhat: string; tam_du_bao: number[];
  so_tam_khop: number; so_tam: number; mo_hinh: string[];
}

export interface DongDuBao {
  h: number; thoi_diem: string; du_bao: number; thuc_te: number | null; trong_tap_kiem_tra: boolean;
  Naive: number | null; SNaive24: number | null; SNaive168: number | null;
}

export interface DiemChuoi { t: string; kwh: number | null }

export interface KetQuaDuBao {
  goc: string; lich_su: DiemChuoi[]; thuc_te_sau: DiemChuoi[]; du_bao: DongDuBao[];
  dac_trung: Record<string, number | null>;
}

export type SoLieu = { tong: Record<string, number>; phu: Record<string, Record<string, number>> };

export interface SoLieuGoc {
  goc: string; tong: Record<string, number | null>; phu: Record<string, Record<string, number | null>>;
  ten_cong_to: Record<string, string>; khoang_huan_luyen: [number, number];
}

export interface KetQuaTuNhap {
  goc: string; so_lieu: SoLieu; du_bao_moi: DongDuBao[]; du_bao_goc: DongDuBao[];
  ngoai_khoang_huan_luyen: string[]; khoang_huan_luyen: [number, number];
}

export interface DongKetQua {
  mo_hinh: string; nhom: "co_so" | "A0" | "A2/A3"; h: number;
  MAE: number; RMSE: number; MAPE: number; so_gio: number; mo_hinh_cuoi: boolean;
}

export interface DongDuLieu {
  t: string; kwh: number | null; sub1: number | null; sub2: number | null; sub3: number | null;
  khac: number | null; so_phut: number;
}

export interface TrangDuLieu {
  thang: string; cac_thang: string[]; trang: number; so_trang: number; tong_so_dong: number;
  so_gio_thieu: number; dong: DongDuLieu[]; tap: "kiem_tra" | "huan_luyen";
}

export interface TamMoHinh {
  mo_hinh: string; sieu_tham_so: Record<string, number>; so_mau_huan_luyen: number;
  khoang_huan_luyen: [string, string]; so_mau_kiem_tra: number; khoang_kiem_tra: [string, string];
  chi_so_kiem_tra: { MAE: number; RMSE: number; MAPE: number };
  chi_so_bao_cao: { MAE: number; RMSE: number; MAPE: number };
  lech_du_bao_lon_nhat_kwh: number; lech_khi_nap_lai_kwh: number; khop: boolean; file: string;
}

export interface ThongTinMoHinh {
  mo_ta: string; thoi_diem_tao: string; random_state: number; moc_kiem_tra: string;
  bo_dac_trung: string; dac_trung: string[]; nguong_lech_du_bao_kwh: number;
  phien_ban: Record<string, string>; tam_du_bao: Record<string, TamMoHinh>;
}

export const api = {
  tongQuan: () => request<TongQuan>("GET", "/api/tong-quan"),
  duBao: (goc: string) => request<KetQuaDuBao>("POST", "/api/du-bao", { goc }),
  soLieuGoc: (goc: string) => request<SoLieuGoc>("POST", "/api/so-lieu-goc", { goc }),
  duBaoTuNhap: (goc: string, soLieu: { tong: Record<string, string>; phu: Record<string, Record<string, string>> }) =>
    request<KetQuaTuNhap>("POST", "/api/du-bao-tu-nhap", { goc, ...soLieu }),
  ketQua: () => request<{ dong: DongKetQua[] }>("GET", "/api/ket-qua"),
  duLieu: (thang: string | null, trang: number) => {
    const q = new URLSearchParams({ trang: String(trang) });
    if (thang) q.set("thang", thang);
    return request<TrangDuLieu>("GET", `/api/du-lieu?${q.toString()}`);
  },
  moHinh: () => request<ThongTinMoHinh>("GET", "/api/mo-hinh"),
};
