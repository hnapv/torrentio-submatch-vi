# Torrentio SubMatch VI v1.1.0

Addon Nuvio/Stremio cho nguồn Torrentio P2P, đối chiếu tên release với phụ đề SubSource. Chỉ sử dụng nguồn có quyền truy cập.

## Cấu hình

Sau khi deploy, mở `https://TEN-WORKER.TEN-BAN.workers.dev/TOKEN/configure` để tùy chỉnh seeders tối thiểu, ngôn ngữ, ưu tiên tiếng Việt, độ khớp tên, chất lượng và sắp xếp. Tạo và sao chép link manifest vào Nuvio. Giữ link riêng vì chứa token.

Link cũ `/TOKEN/manifest.json` vẫn tương thích: 20 seeders, ưu tiên tiếng Việt, fallback ngôn ngữ khác, khớp tên 100%. Mỗi link mới mang cấu hình riêng và không cần cơ sở dữ liệu.

## Cloudflare Workers

Dán worker.js vào Worker hoặc deploy bằng Wrangler; cấu hình hai Secrets trong Settings:

- SUBSOURCE_API_KEY: API key riêng.
- ADDON_TOKEN: chuỗi ngẫu nhiên URL-safe tối thiểu 32 ký tự.

Không đưa Secrets vào mã nguồn. Cloudflare Free có giới hạn CPU và subrequest. Độ khớp dưới 100% dựa trên các từ trong tên release, không đảm bảo đồng bộ timing.
