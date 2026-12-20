# Torrentio SubMatch VI v1.0.2

Addon cho Nuvio/Stremio dùng Torrentio P2P và đối chiếu tên phiên bản phim với phụ đề trên SubSource. Tối thiểu 20 seeders; ưu tiên tiếng Việt, nếu không có kết quả phù hợp thì tìm phụ đề ngôn ngữ khác. Chỉ sử dụng nguồn mà bạn có quyền truy cập.

## Cloudflare Workers

Deploy bằng Cloudflare Workers, kết nối repository này hoặc dán mã từ worker.js vào trình soạn thảo Worker. Đặt hai biến kiểu Secret trong Settings > Variables and Secrets:

- SUBSOURCE_API_KEY: API key riêng của bạn.
- ADDON_TOKEN: chuỗi ngẫu nhiên URL-safe (ít nhất 32 ký tự).

Sau khi triển khai, cài URL https://TEN-WORKER.TEN-BAN.workers.dev/TOKEN/manifest.json trong Nuvio. Giữ link riêng, không chia sẻ token hoặc API key.

Bộ lọc dựa trên tên release, không đảm bảo đồng bộ timing phụ đề. Gói Free có giới hạn CPU và lượt gọi API, do đó truy vấn lớn có thể không hoàn tất.

## Version
1.0.2 — source verified against deployment; no credentials are included.
