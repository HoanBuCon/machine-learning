// Gọi API của server.py. Số liệu người dùng gõ chỉ đi trong thân POST, không đặt lên URL.
export class ApiError extends Error {
    status;
    field;
    constructor(message, status, field) {
        super(message);
        this.status = status;
        this.field = field;
    }
}
async function request(method, path, body) {
    let res;
    try {
        const init = { method, headers: { Accept: "application/json" } };
        if (body !== undefined) {
            init.headers = { "Content-Type": "application/json", Accept: "application/json" };
            init.body = JSON.stringify(body);
        }
        res = await fetch(path, init);
    }
    catch {
        throw new ApiError("Không kết nối được máy chủ. Kiểm tra server.py còn chạy.", 0, null);
    }
    let data = null;
    try {
        data = await res.json();
    }
    catch {
        throw new ApiError("Máy chủ trả về dữ liệu không đọc được.", res.status, null);
    }
    if (!res.ok) {
        const d = data;
        throw new ApiError(d.loi ?? "Yêu cầu không thành công.", res.status, d.truong ?? null);
    }
    return data;
}
export const api = {
    tongQuan: () => request("GET", "/api/tong-quan"),
    duBao: (goc) => request("POST", "/api/du-bao", { goc }),
    soLieuGoc: (goc) => request("POST", "/api/so-lieu-goc", { goc }),
    duBaoTuNhap: (goc, soLieu) => request("POST", "/api/du-bao-tu-nhap", { goc, ...soLieu }),
    ketQua: () => request("GET", "/api/ket-qua"),
    duLieu: (thang, trang) => {
        const q = new URLSearchParams({ trang: String(trang) });
        if (thang)
            q.set("thang", thang);
        return request("GET", `/api/du-lieu?${q.toString()}`);
    },
    moHinh: () => request("GET", "/api/mo-hinh"),
};
