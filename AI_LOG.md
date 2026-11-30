# AI_LOG – Nhật ký sử dụng AI

> Mức AI của bài này: Mức ___ (xem Hướng dẫn sử dụng AI của môn học; Mức 3 cho đồ án cá nhân / Mức 4 cho đồ án nhóm).
> Khai báo trung thực không bị trừ điểm. Không khai báo = vi phạm liêm chính học thuật.

| Ngày | Công cụ | Việc nhờ AI | Prompt (tóm tắt) | Kết quả dùng thế nào | Mình đã kiểm chứng / sửa gì | Commit/PR |
|---|---|---|---|---|---|---|
| 2026-11-29 | Antigravity | Kiểm tra tình trạng project và đối chiếu với đề bài PDF | Kiểm tra tình trạng project, công nghệ đã có và còn thiếu | Dùng bảng đối chiếu để lập danh sách cài đặt theo từng nhóm | Đọc trực tiếp `package.json` và file đề bài để đối chiếu | (chưa commit) |
| 2026-11-30 | Antigravity | Cài đặt `shadcn/ui` (Radix) và `next-themes` | Cài nhóm UI Components & Theme (bỏ qua biểu đồ và thông báo) | Dùng toàn bộ cấu hình `components.json`, `ThemeProvider`, `layout.tsx` | Kiểm tra `--font-sans` trong `globals.css`; chạy `build`, `lint`, `tsc --noEmit` đều pass | (chưa commit) |
| 2026-11-30 | Antigravity | Cài đặt và cấu hình Prisma ORM 7 + `@prisma/adapter-pg` | Cài đặt phần Database & ORM (Prisma 7, `schema.prisma`, `prisma.config.ts`, `seed.ts`) | Dùng `prisma.config.ts`, `src/lib/prisma.ts`, `prisma/seed.ts`, `.env.example` | Đổi `prisma7.config.ts` về `prisma.config.ts`; chạy `prisma generate`, `build`, `lint`, `tsc --noEmit` đều pass | (chưa commit) |
| 2026-11-30 | Antigravity | Khởi tạo Git, tài liệu quy trình (`AGENTS.md`, `AI_LOG.md`, PR template) và GitHub Actions CI | Tạo các file cấu hình Git, luật dự án, nhật ký AI, mẫu PR và workflow CI | Dùng toàn bộ file khung được tạo theo mẫu mục C của đề bài | Chạy `npm run lint` và `npm run typecheck` kiểm chứng | (chưa commit) |

## Tự đánh giá cuối bài
- Phần mình tự làm hoàn toàn:
- Phần AI giúp nhiều nhất và mình đã hiểu nó thế nào:
- Một lần AI sai và cách mình phát hiện:
