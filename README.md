# The Path Awakening

**The Path Awakening** là ứng dụng web full-stack kết hợp tựa game nhập vai hành động 2D Pixel Dark Fantasy (*Top-Down RPG*) lấy bối cảnh ngôi làng **Shivering Candle** bị bóng tối *Phantomite* đe dọa. Người chơi đăng ký tài khoản, quản lý 5 ô lưu (*Save I – Save V*), trải nghiệm Intro Cutscene 12 Vị Thần, thức tỉnh 1 trong 3 **Pathway Spark** (*Flamus*, *Aquamus*, *Bloomus*) và chinh phục chuỗi 7 nhiệm vụ chính (`MQ1`–`MQ7`) cùng 4 nhiệm vụ phụ (`SQ1`–`SQ4`). Hệ thống đi kèm **World Codex** công khai (`/codex`) và **Game Master Console** (`/gm`) hỗ trợ phân tích trực quan hóa dữ liệu và điều phối cân bằng thế giới thời gian thực.

- **Tác giả:** Nguyễn Trung Kiên — MSSV `23130144` (Đồ án cá nhân — PHY10615)
- **Production (Vercel):** https://the-path-awakening.vercel.app
- **Repository (GitHub):** https://github.com/NguyenTrungKien-Kos/the-path-awakening
- **Tài khoản Demo:**
  - **Player (`PLAYER`):** `player@pathawakening.demo` / `Player1234!`
  - **Game Master (`GAME_MASTER`):** `gm@pathawakening.demo` / `Master1234!`

---

## Ảnh chụp các màn hình chính

| Title Screen & Đăng nhập (`/`) | Chọn Save Slot (`/saves`) |
| :---: | :---: |
| ![Title & Login](docs/screenshots/01-title-login.png) | ![Save Slots](docs/screenshots/02-save-slots.png) |

| World Codex (`/codex`) | Game Master Dashboard (`/gm`) |
| :---: | :---: |
| ![World Codex](docs/screenshots/03-codex.png) | ![GM Dashboard](docs/screenshots/04-gm-dashboard.png) |

---

## Công nghệ & Phiên bản chính

| Nhóm | Công nghệ & Phiên bản | Vai trò |
| :--- | :--- | :--- |
| Framework | **Next.js `16.4.6`** (App Router, `src/proxy.ts`), **React `19.3.0`**, **TypeScript `^5`** | Server Components, Server Actions, Routing |
| Styling & UI | **Tailwind CSS `4.3.3`**, **shadcn/ui** (`radix-ui ^1.8.1`), **Lucide React `^1.84.0`** | Giao diện Dark Fantasy WCAG AA & Tiny Swords UI |
| Database & ORM | **PostgreSQL (Neon)**, **Prisma ORM `^7.10.1`**, `@prisma/adapter-pg` | 11 model nghiệp vụ (2 quan hệ n–n) + 4 bảng Auth |
| Xác thực & Phân quyền | **Better Auth `~1.7.0`** | Email/Password + GitHub OAuth, RBAC `PLAYER`/`GAME_MASTER` |
| Validation | **Zod `^4.6.7`** (`z.email()`, `z.flattenError()`) | Validate Server Actions & URL `searchParams` |
| Game Engine | **HTML5 `<canvas>` 2D**, **LDtk JSON parser**, **Web Audio API (`AudioBuffer` + `jsfxr`)** | Mô phỏng chiến đấu, AI quái/Boss, 3 chiêu thức/Pathway, 5 BGM bản đồ + Boss Battle BGM, SFX UI/kỹ năng & Touch Controls vòng cung |
| Kiểm thử | **Vitest `^5.1.2`**, **React Testing Library `^16.3.3`**, **Playwright `^1.65.1`** | 72 file test (427 unit/component tests) + 5 spec E2E (12 kịch bản Desktop & Mobile) |

---

## Hướng dẫn chạy Local

Yêu cầu môi trường: **Node.js 24** và kết nối tới PostgreSQL (Neon hoặc local Postgres).

1. **Cài đặt dependencies:**
   ```bash
   npm ci
   ```
2. **Tạo file `.env` từ mẫu `.env.example` và điền `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`:**
   ```bash
   cp .env.example .env
   ```
3. **Chạy migration và seed dữ liệu mẫu (16 vật phẩm, 7 quái & Boss, 11 nhiệm vụ, hội thoại 5 NPC, 6 slide Intro Cutscene, 3 Pathway & 9 kỹ năng, và 2 tài khoản demo):**
   ```bash
   npx prisma migrate dev
   npx prisma db seed
   ```
4. **Khởi động server phát triển:**
   ```bash
   npm run dev
   ```
   Truy cập [http://localhost:3000](http://localhost:3000).

---

## Chạy kiểm thử & Kiểm định chất lượng

```bash
# Kiểm tra ESLint và TypeScript
npm run lint
npm run typecheck

# Chạy toàn bộ Unit Test & Component Test (72 files / 427 tests)
npx vitest run

# Chạy bộ E2E Playwright (12 kịch bản trên 5 file spec: Desktop, Mobile Portrait & Mobile Landscape)
npx playwright test

# Build production
npm run build
```

---

## Checklist tính năng theo đề bài (PHY10615)

- ✅ **Next.js 16 App Router + TypeScript + Tailwind CSS v4 + shadcn/ui** (`src/proxy.ts` thay cho `middleware.ts`)
- ✅ **Prisma ORM 7 + PostgreSQL (Neon):** 11 model nghiệp vụ (`SaveSlot`, `SaveDeletionLog`, `Item`, `SaveInventory`, `Quest`, `SaveQuest`, `Monster`, `NpcDialogue`, `CutsceneSlide`, `PathwayProfile`, `PathwaySkill`) với 2 quan hệ n–n (`SaveInventory`, `SaveQuest`)
- ✅ **Better Auth 1.7 + RBAC phía server:** 2 vai trò `PLAYER` và `GAME_MASTER`, kiểm tra tập trung qua `requireUser()`, `requireGameMaster()`, `requireOwnedSaveSlot()` trong `src/lib/dal.ts`
- ✅ **CRUD cho ≥ 2 thực thể chính + Zod 4:** Quản lý `SaveSlot` (kèm `SaveDeletionLog`), và hệ thống GM CRUD cho `Item` (kèm upload sprite PNG/WebP vuông trong suốt tại `/gm/items`), `Quest`, `NpcDialogue`, `Monster`, `CutsceneSlide` (upload ảnh tại `/gm/cutscene`), `PathwayProfile`/`PathwaySkill` (`/gm/pathways`) cùng quản trị xóa `SaveSlot` (ghi `SaveDeletionLog`) và tài khoản `PLAYER` trên `/gm/players`
- ✅ **Tìm kiếm / Lọc / Phân trang qua URL `searchParams`:** Trang công khai `/codex` và các trang quản trị `/gm/*`
- ✅ **Trực quan hóa dữ liệu:** 3 biểu đồ SVG có nhãn Accessibility tại `/gm` (`Pathways Distribution`, `7 Main Quest Completion Funnel`, `Character Level Distribution & Save Status`)
- ✅ **Kiểm thử & CI:** 427 unit/component tests (`Vitest`), 12 test E2E (`Playwright` — Desktop & Mobile), workflow `.github/workflows/ci.yml` trên `main` và `scripts/vercel-build.mjs` (xử lý `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1`, chạy `prisma migrate deploy` trên production)
- ✅ **Hệ thống chiến đấu, Âm thanh & Mobile:** 3 chiêu thức/Pathway (`[K]`/`[U]`/`[I]`) chỉnh sửa trực tiếp qua `/gm/pathways` (hiển thị trên PC bằng bảng gỗ Tiny Swords `wood-table` cùng 3 nút vuông đỏ/xanh lá/xanh biển theo Pathway), mở khóa cổng qua bản đồ mới dần theo tiến trình nhận nhiệm vụ (`MQ`/`SQ`), hiệu ứng Slime khổng lồ rơi nổ cho Boss **The Big Wrecker**, nhạc nền riêng cho cả 5 bản đồ & Boss Battle BGM đồng bộ theo banner máu 2 Boss, ribbon **Ready for turn-in mission** (5s, không âm thanh) khi đạt đủ điều kiện trả nhiệm vụ, ribbon **Mission Complete** (5s) kèm nhạc chúc mừng hoàn thành nhiệm vụ / phá đảo Shivering Candle, bộ SFX UI/chiến đấu đã cắt khoảng lặng dùng Web Audio `AudioBuffer`, cùng giao diện **Mobile Portrait & Landscape** (`MobileTouchControls` vòng cung kiểu Tốc Chiến tối giản không keycap badges, `TAP` tương tác trực tiếp trên canvas, và `LandscapeGate` thống nhất với nút `Back to login`)
- ✅ **Tài liệu quy trình:** `AGENTS.md`, `AI_LOG.md`, `.github/pull_request_template.md`, `docs/ASSET_REPLACEMENT_GUIDE.md`

---

## Quyết định kỹ thuật & Giới hạn đã biết

### Quyết định kỹ thuật
1. **Tự xây dựng 2D Canvas Engine + Pure Mechanics thay vì dùng thư viện game nặng (Phaser/PixiJS):** Giúp bundle nhẹ để tối ưu tốc độ tải trang, đồng thời tách 100% công thức chiến đấu, hồi Mana, lên cấp và Quest Engine ra hàm thuần để chạy Unit Test nhanh với Vitest mà không cần DOM canvas phức tạp.
2. **Kiểm tra sở hữu & chống IDOR ở tầng DAL + `updateMany`/`deleteMany` kèm `SaveDeletionLog`:** Mọi Server Action đều gọi `requireUser()`/`requireGameMaster()` và `requireOwnedSaveSlot()`, đổi trạng thái tên nhân vật một lần bằng `updateMany` kiểm tra `count === 1`, và chụp snapshot `SaveDeletionLog` trong `$transaction` trước khi xóa Save để Game Master hậu kiểm.
3. **Vẽ 3 biểu đồ SVG thuần có thuộc tính Accessibility tại `/gm`:** Tránh cài thêm thư viện chart lớn, hỗ trợ `role="img"`, `aria-label` và `<title>` tương thích trình đọc màn hình.
4. **Đọc bản đồ chuẩn LDtk (`world.ldtk.json`) + Asset Manifest có cờ `externalOverride`:** Cho phép nâng cấp đồ họa, âm thanh hoặc bản đồ mới mà không phải sửa code gameplay (chi tiết trong [docs/ASSET_REPLACEMENT_GUIDE.md](docs/ASSET_REPLACEMENT_GUIDE.md)).

### Giới hạn đã biết
- Cốt truyện hiện khép lại tại Chương 1 (*Shivering Candle* — hạ Boss Warlordz Lv.20 và mở thông điệp vùng đất mới ở Lv.20).
- Chế độ chiến đấu là single-player lưu tiến trình theo checkpoint về PostgreSQL, chưa hỗ trợ co-op nhiều người chơi thời gian thực (WebSocket).
- Đồ họa nhân vật chính, Boss **The Big Wrecker**, icon vật phẩm mặc định (có hỗ trợ GM upload sprite PNG/WebP vuông trong suốt tại `/gm/items`) và một số SFX cơ bản (`coin`, `hit`, `death`, `level-up`) vẫn dùng chế độ procedural/synth mặc định (trong khi NPC, quái thường, Boss Warlordz, UI, kỹ năng, BGM bản đồ và Boss Battle BGM đã sử dụng tài nguyên ngoài qua `externalOverride`).

---

## Nhật ký & Tài liệu liên quan

- **Nhật ký sử dụng AI:** [AI_LOG.md](AI_LOG.md)
- **Luật dự án cho AI:** [AGENTS.md](AGENTS.md)
- **Hướng dẫn thay thế đồ họa, bản đồ & âm thanh:** [docs/ASSET_REPLACEMENT_GUIDE.md](docs/ASSET_REPLACEMENT_GUIDE.md)
