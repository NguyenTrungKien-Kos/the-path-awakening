# Implementation Plan (Prototype — Solo Edition) — The Path Awakening

> **Mục đích tài liệu:** Bản kế hoạch triển khai chi tiết dành riêng cho **1 người tự thực hiện toàn bộ dự án (Solo Developer)** cho web game 2D Pixel Dark Fantasy Top-Down RPG **The Path Awakening**.
> Kế hoạch được tối ưu theo chiến lược **Solo Vertical Slice** (có bản chạy thử sớm sau mỗi giai đoạn để tự kiểm tra, không bị ngợp trước khi thấy game chạy), đảm bảo **đáp ứng 100% yêu cầu kỹ thuật của học phần PHY10615** (`DeBai_DoAn_PHY10615_new.pdf` & `AGENTS.md`), hiện thực hóa trọn vẹn cốt truyện 7 nhiệm vụ chính tại *Shivering Candle*, phân quyền **Player / Game Master**, và tích hợp sẵn đồ họa/âm thanh tạm thời dễ thay thế sau này.

---

## Quy trình làm việc cho 1 người & Cách gọi Agent từng Session

### 1. Chiến lược quản lý tiến độ cá nhân
- **Không chia nhánh phức tạp kiểu nhiều người:** Làm tuần tự từ `Giai đoạn 1` → `Giai đoạn 7`. Sau mỗi Giai đoạn đều có **Checkpoint chạy thử được ngay** trên trình duyệt.
- **Nhãn ưu tiên trên từng Task:**
  - `[CORE]`: Bắt buộc phải làm để game chạy đúng cốt truyện và đạt đủ tiêu chí chấm điểm của đề bài.
  - `[POLISH]`: Tinh chỉnh trải nghiệm, mở rộng nhiệm vụ phụ hoặc tối ưu thêm — nếu gấp thời gian có thể làm gọn hoặc làm sau khi xong hết `[CORE]`.
- **Quản lý Git & CI cho 1 người:** Có thể tạo nhánh theo từng giai đoạn (vd: `feat/phase-1-db-auth`, `feat/phase-2-saves-cutscene`...) rồi tự kiểm tra CI trước khi merge về `main`, hoặc commit gọn từng Task lên nhánh làm việc để dễ rollback khi cần.
- **Ghi `AI_LOG.md` & Chuẩn bị Vấn đáp:** Vì làm một mình, hãy kiểm tra lại quy định mức AI cho đồ án cá nhân (`AI_LOG.md` ghi chú *Mức 3 cho đồ án cá nhân*), và sau mỗi session nhờ AI chạy task, bạn nên đọc nhanh lại code ở phần vừa tạo để nắm chắc khi bảo vệ/vấn đáp.

### 2. Câu lệnh mẫu để gọi Agent thực hiện từng Session
```text
Hãy đọc AGENTS.md và implementation_plan_prototype.md, sau đó thực hiện trọn vẹn [Task X.Y] (hoặc cụm Task X.Y -> X.Z).
Yêu cầu bắt buộc:
1. Tuân thủ tuyệt đối stack và quy tắc bảo mật trong AGENTS.md (không tự ý cài thêm gói npm mới).
2. Viết kèm test theo yêu cầu của task.
3. Chạy npm run lint, npm run typecheck và npx vitest run đảm bảo pass 100% trước khi kết thúc.
4. Đánh dấu [x] vào đầu task tương ứng trong implementation_plan_prototype.md và tóm tắt ngắn gọn để mình ghi vào AI_LOG.md.
```

---

## 0. Kiến trúc Tổng thể (Gọn nhẹ, Không cài thêm gói ngoài)

- **Stack cố định (`AGENTS.md`):** Next.js `16.4.6` App Router, React `19.3.0`, TypeScript `5`, `src/proxy.ts` (không có `middleware.ts`), Tailwind CSS v4 (`@theme` trong `src/app/globals.css`), `shadcn/ui` dựng từ `radix-ui` / `lucide-react` / `class-variance-authority` **đã có sẵn** trong `package.json`, Prisma ORM `7.10.1` (`prisma-client`, `@prisma/adapter-pg`, `prisma.config.ts`), Better Auth `1.7.x`, Zod `4.6.7`, Vitest `5` + React Testing Library, Playwright.
- **Game Engine 2D tự chủ:** HTML5 `<canvas>` 2D + TypeScript thuần + trình đọc JSON chuẩn **Level Designer Toolkit (LDtk)**. Không phụ thuộc game engine ngoài nặng nề nên giữ bundle nhẹ (dễ đạt Lighthouse Performance ≥ 80) và tách riêng toàn bộ logic game thành hàm thuần để chạy Unit Test nhanh.
- **Đồ họa Tạm thời (Swappable Placeholder Pixel Art):**
  - Khai báo tập trung qua `src/lib/game/assets/manifest.ts`.
  - **Prototype hiện tại:** Dùng trình vẽ ma trận Pixel sắc nét (`16x16` / `32x32` / `48x48`, `imageSmoothingEnabled = false`) bảng màu Dark Fantasy + tranh SVG đa lớp cho Intro Cutscene.
  - **Khi bạn tự thay đồ họa thật:** Chỉ cần chép đè file `.png` vào `public/assets/sprites/` hoặc file `.ldtk` vào `public/assets/maps/world.ldtk.json` và bật cờ tương ứng trong `manifest.ts` — không cần sửa code gameplay.
- **Âm thanh Tạm thời (Swappable `jsfxr` Synth):** Bộ tổng hợp âm thanh bằng Web Audio API mô phỏng tham số `jsfxr` + nhạc nền tối giản; tự động ưu tiên phát file `.wav`/`.mp3`/`.ogg` nếu bạn bỏ vào `public/assets/audio/`.
- **Chuẩn hóa 5 Khu vực Map (sửa mâu thuẫn Đông/Tây ở NV2 trong bản draft):**
  1. `shivering_candle` (Trung tâm): Làng an toàn có 5 NPC (**Già Làng**, **Luna**, **Thầy thuốc Bloomer** kèm Shop thuốc, **Lính gác Gareth**, **Thợ rèn Orin** kèm Shop rèn).
  2. `east_late_night` (Phía Đông): Thú hoang, Bé mèo của Luna (`MQ1`), Slime ăn cây & Thảo dược (`MQ2`), Gỗ Iron Wood (`MQ4`), bãi nghênh chiến Boss **The Big Wrecker (`MQ5`)**.
  3. `west_late_night` (Phía Tây): Slime cản đường, Trạm gác bị phá hủy (`MQ3`), lối dẫn vào Đền thờ cổ.
  4. `south_late_night` (Phía Nam): Thú hoang & Dòng suối thiêng Aquamus (`MQ6`).
  5. `ancient_temple` (Đền Thờ Cổ phía Tây): Ngọn đuốc vĩnh hằng (màu Tím ở `MQ3` → hóa lại Lửa đỏ cam `Flamus` sau `MQ7`), ổ Goblin rớt `Phantomite Crystal` (`MQ3`), đại điện của Boss **Warlordz Lv.20 (`MQ7`)**.
- **Đường cong Cấp độ & Tiêu chí Đề bài PHY10615:**
  - `expRequired(level) = 80 * level`; có **7 Nhiệm vụ chính (`MQ1`–`MQ7`)** + **4 Nhiệm vụ phụ (`SQ1`–`SQ4`)** + quái tự hồi sinh khi chuyển map để đạt **Lv.15** mở `MQ7` và **Lv.20** đạt mốc mở vùng đất mới.
  - Đạt đủ: **8 model nghiệp vụ** (2 quan hệ n–n), **2 vai trò (`PLAYER`, `GAME_MASTER`) kiểm tra phía server**, **CRUD đầy đủ + Zod 4**, **tìm kiếm/lọc/phân trang qua URL `searchParams`** (`/codex` và `/gm/*`), **Trực quan hóa dữ liệu** (3 biểu đồ SVG trong `/gm`), **≥ 10 unit test, ≥ 2 component test, ≥ 2 E2E Playwright**, **Lighthouse Accessibility ≥ 90 & Performance ≥ 80 trên 3 trang chính**.

---

## GIAI ĐOẠN 1: Xương sống Cơ sở dữ liệu, Phân quyền & Dữ liệu Thế giới
> **Checkpoint 1:** Database PostgreSQL có đủ 8 model nghiệp vụ, Better Auth phân biệt rạch ròi `PLAYER` và `GAME_MASTER`, `src/proxy.ts` bảo vệ route chuẩn Next.js 16.4, và `prisma/seed.ts` tạo sẵn toàn bộ dữ liệu gốc + 2 tài khoản Demo.

- [x] **Task 1.1 `[CORE]`: Khai báo Enums & 8 Model Nghiệp vụ trong `prisma/schema.prisma`**
  - **File tác động:** `prisma/schema.prisma`
  - **Chi tiết thực hiện:**
    - Thêm `role String @default("PLAYER")` cùng quan hệ `saveSlots SaveSlot[]` và `deletionLogs SaveDeletionLog[]` vào model `User`.
    - Tạo enum: `PathwayType` (`NONE`, `FLAMUS`, `AQUAMUS`, `BLOOMUS`), `ItemType` (`WEAPON`, `ARMOR`, `POTION`, `MATERIAL`, `QUEST_ITEM`, `CRYSTAL`), `QuestType` (`MAIN`, `SIDE`), `QuestStatus` (`LOCKED`, `AVAILABLE`, `IN_PROGRESS`, `READY_TO_TURN_IN`, `COMPLETED`), `MonsterCategory` (`WILD_BEAST`, `SLIME`, `GOBLIN`, `BOSS`).
    - Định nghĩa **8 model nghiệp vụ**:
      1. `SaveSlot` (`@@unique([userId, slotNumber])` cho 5 slot `1..5`, lưu `characterName`, `pathway`, `level`, `exp`, `hp`, `maxHp`, `mana`, `maxMana`, `baseAtk`, `baseDef`, `coin`, `currentMap`, `posX`, `posY`, `hasCompletedIntro`, `isWorldPurified`, `title`, `playTimeSeconds`).
      2. `SaveDeletionLog` (lưu `userId`, `slotNumber`, `characterName`, `pathway`, `level`, `coin`, `title`, `snapshotJson`, `deletedAt` — bảo toàn toàn bộ dữ liệu của Save bị xóa để Game Master tra cứu).
      3. `Item` (`slug @unique`, `name`, `type`, `lore`, `iconKey`, `buyPrice`, `sellPrice`, `atkBonus`, `defBonus`, `hpRestore`, `manaRestore`, `isShopAvailable`, `shopNpcCode`, `isStoryProtected`).
      4. `SaveInventory` (quan hệ **n–n** `SaveSlot ↔ Item`: `quantity`, `isEquipped`, `slotIndex`, `infusedPathway`, `@@unique([saveSlotId, itemId, infusedPathway])`).
      5. `Quest` (`code @unique`, `sortOrder`, `type`, `title`, `summary`, `description`, `giverNpcCode`, `turnInNpcCode`, `minLevel`, `prerequisiteQuestCode`, `objectiveType`, `targetSlug`, `targetCount`, `targetMap`, `rewardCoin`, `rewardExp`, `rewardTitle`, `rewardItemsJson`).
      6. `SaveQuest` (quan hệ **n–n** `SaveSlot ↔ Quest`: `status`, `progress`, `completedAt`, `@@unique([saveSlotId, questId])`).
      7. `Monster` (`slug @unique`, `name`, `category`, `lore`, `spriteKey`, `habitatMap`, `level`, `maxHp`, `atk`, `def`, `speed`, `expReward`, `coinMin`, `coinMax`, `dropItemSlug`, `dropChance`, `isBoss`).
      8. `NpcDialogue` (`npcCode`, `npcName`, `contextKey`, `stepOrder`, `speaker`, `portraitKey`, `text`, `@@unique([npcCode, contextKey, stepOrder])`).
  - **Kiểm chứng:** `npx prisma generate` (và `npx prisma migrate dev --name add_game_models` nếu DB đã sẵn sàng), `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [x] **Task 1.2 `[CORE]`: Phân quyền Better Auth 1.7, Nâng cấp `dal.ts` & Tạo `src/proxy.ts`**
  - **File tác động:** `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/dal.ts`, `src/lib/dal.test.ts`, `src/proxy.ts`, `src/proxy.test.ts`
  - **Chi tiết thực hiện:**
    - Trong `src/lib/auth.ts`: Thêm `user.additionalFields.role` (`type: "string"`, `defaultValue: "PLAYER"`, `input: false` để chặn leo thang quyền khi đăng ký). Cập nhật `src/lib/auth-client.ts` với `inferAdditionalFields<typeof auth>()`.
    - Trong `src/lib/dal.ts`: Thêm `ForbiddenError` (`403`), `requireGameMaster(options?)` kiểm tra `user.role === "GAME_MASTER"`, và `requireOwnedSaveSlot(saveSlotId, userId)` kiểm tra quyền sở hữu `SaveSlot` theo session.
    - Tạo `src/proxy.ts` (`export function proxy(request: NextRequest)`) kiểm tra cookie phiên cho `/saves/:path*`, `/play/:path*`, `/gm/:path*` và redirect về `/login` nếu chưa đăng nhập.
    - Viết unit test `dal.test.ts` & `proxy.test.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [x] **Task 1.3 `[CORE]`: Tạo Dữ liệu Gốc Thế giới & Script Seed (`prisma/seed.ts`)**
  - **File tác động:** `src/lib/game/seed-catalog.ts`, `src/lib/game/seed-dialogues.ts`, `prisma/seed.ts`
  - **Chi tiết thực hiện:**
    - Trong `seed-catalog.ts`: Định nghĩa toàn bộ **16 Vật phẩm** (`rusty-sword`, `iron-longsword`, `knights-blade`, `pathway-blade`, `traveler-tunic`, `leather-armor`, `guardian-plate`, `hp-potion`, `mana-potion`, `plague-antidote`, `forest-herb`, `phantomite-crystal`, `iron-wood`, `empty-flask`, `sacred-water-flask`, `blank-crystal`), **7 Loài Quái & Boss** (`shadow-wolf`, `moss-boar`, `green-slime`, `corrupted-goblin`, `goblin-stalker`, `the-big-wrecker`, `warlordz`), và **7 Nhiệm vụ chính (`MQ1`–`MQ7`) + 4 Nhiệm vụ phụ (`SQ1`–`SQ4`)**.
    - Trong `seed-dialogues.ts`: Soạn trọn bộ hội thoại Visual Novel tiếng Việt cho 5 NPC (**Già Làng**, **Luna**, **Bloomer**, **Gareth**, **Orin**) qua đủ 7 nhiệm vụ chính + thức tỉnh 3 Pathway.
    - Trong `prisma/seed.ts`: Chạy `upsert` idempotent toàn bộ dữ liệu trên và seed 2 tài khoản Demo:
      - Game Master: `gm@pathawakening.demo` / `Master1234!` (`role = "GAME_MASTER"`)
      - Player: `player@pathawakening.demo` / `Player1234!` (`role = "PLAYER"`)
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 2: Giao diện Dark Fantasy, Đăng nhập, 5 Slot Save & Intro Cutscene
> **Checkpoint 2:** Người dùng mở web có Title Screen Dark Fantasy chuẩn WCAG AA, đăng ký bằng email/mật khẩu bất kỳ hợp lệ, quản lý 5 slot Save (`Save I`–`Save V`, xóa có lưu log cho GM), xem trọn Intro Cutscene 12 Vị Thần và đặt tên nhân vật cố định.

- [ ] **Task 2.1 `[CORE]`: Theme Dark Fantasy WCAG AA & Bộ UI Components (`radix-ui`)**
  - **File tác động:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/{card,input,label,badge,textarea,dialog,tabs,select,table}.tsx`
  - **Chi tiết thực hiện:**
    - Cấu hình nền tối mặc định (`defaultTheme="dark"`, `lang="vi"`), chữ sáng độ tương phản ≥ 7:1 (đảm bảo Lighthouse Accessibility ≥ 90), màu nguyên tố `--color-flamus` / `--color-aquamus` / `--color-bloomus` / `--color-phantomite`, và class `.pixel-art { image-rendering: pixelated; }`.
    - Tạo các primitive UI chuẩn `shadcn/ui` dùng `radix-ui` và `class-variance-authority` có sẵn trong `package.json` (đủ `aria-label`, focus ring, phím `Esc`/`Tab`).
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 2.2 `[CORE]`: Trang Chủ `/` (Title Screen), Đăng nhập `/login` & Đăng ký `/register`**
  - **File tác động:** `src/lib/validations/auth.ts`, `src/lib/validations/auth.test.ts`, `src/components/auth/auth-form.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx`, `src/components/layout/site-header.tsx`, `src/app/page.tsx`, `e2e/home.spec.ts`
  - **Chi tiết thực hiện:**
    - Validate form bằng Zod 4 (`z.email()`, mật khẩu ≥ 8 ký tự, `z.flattenError()`), ghi chú rõ trên UI cho phép dùng bất kỳ email đúng định dạng và mật khẩu bất kỳ ≥ 8 ký tự để tạo tài khoản ngay.
    - Đăng nhập xong tự điều hướng `GAME_MASTER` → `/gm` (kèm lối vào `/saves` để test game), `PLAYER` → `/saves`.
    - Thay thế trang `create-next-app` ở `src/app/page.tsx` thành **Title Screen — The Path Awakening** tóm tắt Lore 12 Vị Thần + nút vào game + link `/codex`.
    - Viết unit test `auth.test.ts` và cập nhật `e2e/home.spec.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 2.3 `[CORE]`: Server Actions & Giao diện 5 Slot Save (`/saves`: Save I – Save V)**
  - **File tác động:** `src/lib/validations/save.ts`, `src/lib/validations/save.test.ts`, `src/app/actions/save-actions.ts`, `src/app/saves/page.tsx`, `src/components/saves/save-slot-list.tsx`
  - **Chi tiết thực hiện:**
    - Server Actions (gọi `requireUser()` + Zod 4):
      1. `startSaveSlotAction`: Tạo `SaveSlot` ở ô `1..5` (`hasCompletedIntro: false`), tự động cấp vũ khí khởi đầu `rusty-sword` vào `SaveInventory` và khởi tạo trạng thái nhiệm vụ.
      2. `completeIntroCutsceneAction`: Cập nhật tên nhân vật bằng `updateMany({ where: { id: saveSlotId, userId: user.id, hasCompletedIntro: false }, ... })` kèm kiểm tra `count === 1` để đảm bảo tên không thể đổi lại về sau.
      3. `deleteSaveSlotAction`: Trong `prisma.$transaction`, lưu toàn bộ snapshot nhân vật/túi đồ/nhiệm vụ vào `SaveDeletionLog` rồi mới `deleteMany({ where: { id: saveSlotId, userId: user.id } })`.
    - Trang `/saves` hiển thị 5 slot **Save I → Save V**; slot đã hoàn tất cutscene bấm **Game Start** sẽ vào thẳng làng *Shivering Candle*.
    - Viết unit test `save.test.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 2.4 `[CORE]`: Intro Cutscene (6 Slideshow Lore 12 Vị Thần, Chữ chạy & Đặt Tên)**
  - **File tác động:** `src/lib/game/cutscene-slides.ts`, `src/components/game/cutscene-artwork.tsx`, `src/components/game/intro-cutscene.tsx`, `src/components/game/intro-cutscene.test.tsx`
  - **Chi tiết thực hiện:**
    - Tạo 6 bức tranh minh họa SVG Dark Fantasy tạm thời (có thể thay bằng `.png` trong `public/assets/cutscenes/`) kể tóm tắt 12 vị thần, phản bội 6 chọi 6, *Pathway* tà ác len lỏi và *Pathway Spark* ban cho nhân loại.
    - Hiệu ứng chữ chạy từng ký tự bên dưới; nút **Next** chỉ kích hoạt chuyển đoạn tiếp theo khi dòng chữ hiện hết.
    - Đoạn cuối hiện ô nhập tên nhân vật cố định → xác nhận gọi `completeIntroCutsceneAction` và chuyển vào game.
    - Viết **Component Test** `intro-cutscene.test.tsx`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 3: Lõi Game 2D Playable Đầu Tiên (Đồ họa & Âm thanh Tạm thời, Map LDtk & Điều khiển)
> **Checkpoint 3 (Vertical Slice):** Bạn mở được màn hình `/play/[saveId]`, nhìn thấy nhân vật di chuyển `WASD`, phóng nhanh `Space`, vung kiếm `J`, bắn chiêu `K` trên bản đồ `Shivering Candle` với đồ họa pixel tạm thời và âm thanh `jsfxr`!

- [ ] **Task 3.1 `[CORE]`: Hệ thống Manifest & Đồ họa Pixel Tạm thời (Swappable)**
  - **File tác động:** `src/lib/game/assets/manifest.ts`, `src/lib/game/assets/sprite-loader.ts`, `src/lib/game/assets/sprites-player-and-items.ts`, `src/lib/game/assets/sprites-world-and-enemies.ts`
  - **Chi tiết thực hiện:**
    - Xây dựng bảng đăng ký `ASSET_MANIFEST` ánh xạ tới `public/assets/sprites/<key>.png` kèm cờ `externalOverride` (khi bạn có ảnh PNG thật chỉ cần bật cờ này để thay thế).
    - Tạo sẵn bộ Pixel Art tạm thời sắc nét (`16x16` / `24x24` / `48x48`) cho: Nhân vật 4 hướng + vung kiếm, 3 chiêu Pathway (`First Flame`, `High Flow`, `Seed Grow`), 5 NPC (**Già Làng**, **Luna**, **Bloomer**, **Gareth**, **Orin**), Bé mèo (có vết nhầy xanh), 5 loài quái + 2 Boss (**The Big Wrecker**, **Warlordz**), 16 icon vật phẩm, và tileset làng / rừng tối / đền thờ / đuốc đỏ & đuốc tím / suối thiêng.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 3.2 `[CORE]`: Trình Đọc Bản đồ Chuẩn LDtk & Thiết kế 5 Khu vực (`world.ldtk.json`)**
  - **File tác động:** `src/lib/game/maps/ldtk-types.ts`, `src/lib/game/maps/ldtk-loader.ts`, `src/lib/game/maps/ldtk-loader.test.ts`, `public/assets/maps/world.ldtk.json`
  - **Chi tiết thực hiện:**
    - Cài đặt parser đọc định dạng JSON của **Level Designer Toolkit (LDtk)** (`levels`, `IntGrid` va chạm, `Tiles`, `Entities`: `PlayerSpawn`, `MapPortal`, `NpcSpawn`, `MonsterZone`, `QuestObject`, `EternalTorch`).
    - Thiết kế sẵn **5 khu vực hoàn chỉnh** trong `world.ldtk.json`: `shivering_candle` (trung tâm), `east_late_night`, `west_late_night`, `south_late_night`, và `ancient_temple`.
    - Viết unit test `ldtk-loader.test.ts` kiểm chứng cả 5 map parse sạch, cổng chuyển khu vực khớp hai chiều và không bị kẹt tường.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 3.3 `[CORE]`: Pure Game Mechanics (Leveling, Mana, Sát thương & 3 Chiêu Pathway + Unit Tests)**
  - **File tác động:** `src/lib/game/mechanics.ts`, `src/lib/game/mechanics.test.ts`
  - **Chi tiết thực hiện:**
    - Tách 100% logic game thành pure functions:
      - Đánh kiếm thường (`J`) **0 Mana**; Phóng nhanh (`Space`) tốn **12 Mana**; Chiêu `K` tốn **16–20 Mana** (`First Flame` nổ cầu lửa, `High Flow` luồng nước xuyên thấu đẩy lùi, `Seed Grow` rễ cây đâm gây sát thương & làm chậm).
      - Hồi Mana thụ động, công thức sát thương theo trang bị & kiếm hàn tinh thể (`infusedPathway`), công thức lên cấp `expRequired(level) = 80 * level`, rớt Coin từ Goblin, và kiểm tra điều kiện **Level ≥ 15** mở `MQ7` + **Level ≥ 20 & đã hạ Warlordz** mở vùng mới.
    - Viết **≥ 12 Unit Tests** trong `mechanics.test.ts` (đạt vượt mốc ≥ 10 unit test bắt buộc của đề bài ngay ở giai đoạn này!).
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 3.4 `[CORE]`: Bộ Âm thanh `jsfxr` Web Audio & Engine Vòng lặp `<GameCanvas />`**
  - **File tác động:** `src/lib/game/audio/sound-engine.ts`, `src/lib/game/engine/world-simulation.ts`, `src/components/game/game-canvas.tsx`
  - **Chi tiết thực hiện:**
    - Tạo `sound-engine.ts` tổng hợp tiếng chém, lướt, 3 chiêu thức, nhặt Coin, thoại, lên cấp, tử trận và nhạc nền Dark Fantasy (có nút Mute và ưu tiên file ngoài nếu có).
    - Tạo `world-simulation.ts` xử lý di chuyển `WASD`, va chạm trượt tường, vung kiếm `J`, phóng nhanh `Space`, đạn/rễ cây `K`, nhặt Coin vàng.
    - Tạo `<GameCanvas />` vẽ camera theo nhân vật, lớp sương tối bầu không khí *Late-Night Forest*, **mũi tên đỏ nhỏ chỉ xuống Già Làng** khi chưa chọn Pathway, và hiệu ứng trắng-đen khi `hp <= 0`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 4: Gameplay Lõi — Thức tỉnh Pathway, Hội thoại, HUD, 4 Panels & Tử trận
> **Checkpoint 4:** Vào game tại *Shivering Candle*, nói chuyện với Già Làng chọn 1 trong 3 Pathway Spark, dùng đầy đủ HUD + 4 Panels (Trang bị Minecraft-style, Bản đồ, Bestiary, Quest), mua thuốc/vũ khí ở Shop, và trải nghiệm màn hình `You Have Fallen` → `Come Back`.

- [ ] **Task 4.1 `[CORE]`: Server Actions Cơ bản (Chọn Pathway, Lưu Checkpoint, Túi đồ, Shop & Hồi sinh)**
  - **File tác động:** `src/lib/validations/gameplay.ts`, `src/app/actions/gameplay-actions.ts`
  - **Chi tiết thực hiện:**
    - Mọi action bắt đầu bằng `requireUser()` + `requireOwnedSaveSlot()` + Zod 4:
      - `awakenPathwayAction`: Chọn `FLAMUS | AQUAMUS | BLOOMUS` 1 lần duy nhất, mở khóa chiêu `K` và kích hoạt `MQ1`.
      - `saveCheckpointAction`: Đồng bộ vị trí, bản đồ, HP/MN, Coin/EXP nhặt được về PostgreSQL.
      - `toggleEquipItemAction` & `consumeItemAction`: Mặc vũ khí/giáp, dùng thuốc hồi HP/MN.
      - `buyNpcItemAction`: Đọc `buyPrice` mới nhất từ DB (Bloomer / Orin), trừ Coin và thêm đồ trong 1 transaction.
      - `comeBackToVillageAction`: Khi ấn **Come Back**, hồi 100% HP/MN và đưa nhân vật về làng `shivering_candle`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 4.2 `[CORE]`: Visual Novel Dialogue, Modal Chọn 3 Pathway Spark & Shop NPC**
  - **File tác động:** `src/components/game/vn-dialogue-modal.tsx`, `src/components/game/pathway-selector-modal.tsx`, `src/components/game/npc-shop-modal.tsx`, `src/components/game/pathway-selector-modal.test.tsx`
  - **Chi tiết thực hiện:**
    - Hộp thoại kiểu Visual Novel đọc lời thoại trực tiếp từ DB (`NpcDialogue`) để các sửa đổi của GM có hiệu lực ngay.
    - Màn hình chọn 3 biểu tượng **Pathway Spark** (`Flamus` đỏ cam — *First Flame*, `Aquamus` xanh biển — *High Flow*, `Bloomus` xanh cây — *Seed Grow*) kèm lore & thông tin chi tiết bên dưới.
    - Modal Shop cho **Thầy thuốc Bloomer** (bán thuốc HP/MN) và **Thợ rèn Orin** (bán vũ khí/giáp nâng cấp) giúp đồng Coin vàng có giá trị sử dụng thực tế.
    - Viết **Component Test** `pathway-selector-modal.test.tsx`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 4.3 `[CORE]`: HUD Góc Phải Trên, Panel Trang bị (kiểu Minecraft) & Panel Bản đồ**
  - **File tác động:** `src/components/game/game-hud.tsx`, `src/components/game/game-hud.test.tsx`, `src/components/game/inventory-panel.tsx`, `src/components/game/inventory-panel.test.tsx`, `src/components/game/world-map-panel.tsx`
  - **Chi tiết thực hiện:**
    - `<GameHud />`: Góc trên bên phải hiện **Tên nhân vật** (+ danh hiệu nếu có), **thanh HP**, **thanh MN**, **số Coin**; bên trái có nút icon **Quest** cùng các nút mở Trang bị / Map / Bestiary / Âm thanh / Thoát (đủ `aria-label`).
    - `<InventoryPanel />`: Lưới ô trang bị & túi đồ giống Minecraft + **panel trống bên cạnh**, click vào item nào sẽ phóng lớn hình ảnh item đó kèm **Lore và chỉ số chi tiết**, kèm nút Trang bị / Sử dụng.
    - `<WorldMapPanel />`: Đặt **Shivering Candle** ở trung tâm với 4 khu vực xung quanh (**Đông Late-Night**, **Tây Late-Night**, **Nam Late-Night**, **Đền Thờ Cổ**), phần thế giới bên ngoài bôi đen (*Chưa khai phá*).
    - Viết **2 Component Tests**: `game-hud.test.tsx` và `inventory-panel.test.tsx`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 4.4 `[CORE]`: Panel Bestiary, Panel Quest (Chính & Phụ), Màn hình Tử trận & Route `/play/[saveId]`**
  - **File tác động:** `src/components/game/bestiary-panel.tsx`, `src/components/game/quest-panel.tsx`, `src/components/game/death-overlay.tsx`, `src/components/game/game-shell.tsx`, `src/app/play/[saveId]/page.tsx`
  - **Chi tiết thực hiện:**
    - `<BestiaryPanel />`: Danh sách thú hoang & quái vật, click vào từng loài hiện Lore + chỉ số (kèm link qua `/codex`).
    - `<QuestPanel />`: Nửa trên hiện **Nhiệm vụ chính**, nửa dưới tự động cập nhật **Nhiệm vụ phụ** đã nhận.
    - `<DeathOverlay />`: Hiện dòng chữ **"You Have Fallen"** màu đỏ trên nền trắng-đen + nút **"Come Back"** về làng *Shivering Candle*.
    - `/play/[saveId]/page.tsx`: Nạp dữ liệu Save + Master Data mới nhất từ DB, tự mở `<IntroCutscene />` nếu mới tạo hoặc vào thẳng làng nếu đã chơi.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 5: Hoàn thiện Thế giới, Quái vật, 2 Boss & Chuỗi 7 Nhiệm vụ Chính (`MQ1`–`MQ7`)
> **Checkpoint 5:** Bạn chơi liền mạch trọn bộ 7 nhiệm vụ chính (từ tìm mèo cho Luna → chữa bệnh → đuốc tím ở đền thờ → Iron Wood → Boss The Big Wrecker → thanh tẩy & hàn tinh thể vào kiếm → đạt Lv.15 hạ Boss Warlordz Lv.20 nhận danh hiệu Người Bảo Hộ Shivering Candle).

- [ ] **Task 5.1 `[CORE]`: AI Quái vật (Thú hoang, Slime, Goblin) & Cơ chế Chiến đấu 2 Boss**
  - **File tác động:** `src/lib/game/engine/monster-ai.ts`, `src/lib/game/engine/world-simulation.ts`
  - **Chi tiết thực hiện:**
    - AI tuần tra, truy đuổi, tấn công và tự hồi sinh khi chuyển khu vực để cày cấp.
    - **Boss MQ5 — The Big Wrecker:** Kèm bầy Slime hộ vệ, có đòn nhảy dậm tạo vòng cảnh báo đỏ trước khi gây sóng chấn động.
    - **Boss MQ7 — Warlordz (Lv.20):** Đánh cận chiến + bắn chùm tia tím *Phantomite*, hiển thị thanh máu Boss lớn khi giao chiến.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 5.2 `[CORE]`: Quest Engine & Server Actions cho `MQ1` – `MQ4` (Luna, Bloomer, Gareth & Già Làng)**
  - **File tác động:** `src/lib/game/quest-engine.ts`, `src/lib/game/quest-engine.test.ts`, `src/app/actions/quest-actions.ts`
  - **Chi tiết thực hiện:**
    - `MQ1`: Cứu Bé mèo của Luna ở `east_late_night` (phát hiện chất nhầy xanh lá trên lưng mèo) → nhận Coin.
    - `MQ2`: Gặp Bloomer → diệt Slime & hái thảo dược ở `east_late_night` → nhận Coin + thuốc hồi HP, thuốc hồi MN, thuốc phòng bệnh.
    - `MQ3`: Gặp Gareth → qua `west_late_night` kiểm tra Trạm gác bị phá & cửa `ancient_temple` thấy ngọn đuốc lửa Tím → hạ bầy Goblin tràn ra nhặt `phantomite-crystal` → báo Gareth nhận Coin.
    - `MQ4`: Đưa `phantomite-crystal` cho Già Làng nghe giải thích cơ chế *Pathway Crystal* → giao tinh thể cho Orin + diệt Slime thu thập `iron-wood` gia cố làng → báo Già Làng nhận Coin.
    - Viết unit test trong `quest-engine.test.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 5.3 `[CORE]`: Quest Engine & Server Actions cho `MQ5` – `MQ7` (The Big Wrecker, Hàn Kiếm & Warlordz)**
  - **File tác động:** `src/lib/game/quest-engine.ts`, `src/lib/game/quest-engine.test.ts`, `src/app/actions/quest-actions.ts`
  - **Chi tiết thực hiện:**
    - `MQ5`: Nhận lệnh từ Gareth → ra rìa `east_late_night` hạ Slime hộ vệ & **The Big Wrecker** → nhận Coin + **Kiếm mới (`knights-blade`)** + **Bộ áo giáp (`guardian-plate`)**.
    - `MQ6`: Gặp Orin nhận bình rỗng → xuống `south_late_night` diệt thú hoang & múc nước Suối thiêng → mang về thanh tẩy `phantomite-crystal` thành `blank-crystal` → truyền phép `Flamus`/`Aquamus`/`Bloomus` vào tinh thể rồi hàn vào kiếm mới thành **`pathway-blade` (`infusedPathway = save.pathway`)**.
    - `MQ7`: Kiểm tra `save.level >= 15` trên server → vào sâu `ancient_temple` quét sạch Goblin & hạ **Warlordz (Lv.20)** → đặt `isWorldPurified = true` (ngọn đuốc tím hóa lại lửa đỏ `Flamus`) → nhận danh hiệu **"Người Bảo Hộ Shivering Candle"**, rương Coin khổng lồ và hiển thị thông điệp mở khóa vùng đất mới khi đạt **Level 20**.
    - Bổ sung unit test cho điều kiện Lv.15, hàn kiếm Pathway và mở khóa Lv.20.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 5.4 `[CORE]`: Kết nối Tương tác Bản đồ (`[E]`) & Kích hoạt 4 Nhiệm vụ Phụ (`SQ1`–`SQ4`)**
  - **File tác động:** `src/lib/game/engine/interaction-handler.ts`, `src/components/game/chapter-complete-banner.tsx`
  - **Chi tiết thực hiện:**
    - Hoàn thiện tương tác `[E]` với 5 NPC, Bé mèo, Thảo dược, Gỗ Iron Wood, Bờ suối thiêng, chuyển cảnh giữa 5 khu vực và kích hoạt 4 Nhiệm vụ phụ (`SQ1`–`SQ4`) hiển thị phía dưới bảng Quest để người chơi dễ dàng cày lên Lv.15 và Lv.20.
    - Hiện bảng chúc mừng hoàn thành chương hiện tại khi vừa xong `MQ7` vừa đạt Lv.20+ (tạm dừng tại *Shivering Candle* theo đúng giới hạn project).
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 6: Trang `/codex` (`searchParams`) & Trung tâm Quyền lực Game Master (`/gm`)
> **Checkpoint 6:** Đáp ứng đầy đủ các tiêu chí Web Full-stack của học phần: Tìm kiếm/lọc/phân trang bằng URL `searchParams` ở `/codex` & `/gm`, Trực quan hóa dữ liệu bằng 3 biểu đồ tại `/gm`, và GM chỉnh sửa trực tiếp hội thoại NPC / giá vật phẩm / phần thưởng / quái vật / xem log các Save bị xóa.

- [ ] **Task 6.1 `[CORE]`: Xây dựng Trang `/codex` Tìm kiếm, Lọc & Phân trang qua URL `searchParams`**
  - **File tác động:** `src/lib/validations/search-params.ts`, `src/lib/validations/search-params.test.ts`, `src/lib/queries/codex-queries.ts`, `src/components/codex/codex-filter-bar.tsx`, `src/app/codex/page.tsx`
  - **Chi tiết thực hiện:**
    - Đọc `searchParams` bất đồng bộ theo Next.js 16.4 (`tab=monsters|items`, `q`, `category`, `page`), validate bằng Zod 4 và truy vấn Prisma (`skip`/`take`/`count`) phía server.
    - Đồng bộ bộ lọc lên URL mượt mà, đầy đủ `<label>` và điều hướng bàn phím; viết unit test `search-params.test.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 6.2 `[CORE]`: Layout `/gm` Bảo vệ bằng `requireGameMaster()` & 3 Biểu đồ Trực quan hóa Dữ liệu**
  - **File tác động:** `src/app/gm/layout.tsx`, `src/app/gm/page.tsx`, `src/components/gm/gm-analytics-charts.tsx`, `src/components/gm/gm-analytics-charts.test.tsx`
  - **Chi tiết thực hiện:**
    - Khóa toàn bộ nhánh `/gm` bằng `await requireGameMaster({ redirectTo: "/saves" })`.
    - Trang `/gm` tổng hợp dữ liệu PostgreSQL và vẽ **3 biểu đồ SVG trực quan có nhãn Accessibility (`role="img"`, `aria-label`)**:
      1. Tỷ lệ phân bố 3 **Pathway** (`Flamus`, `Aquamus`, `Bloomus`).
      2. Phễu hoàn thành **7 Nhiệm vụ chính** (`MQ1` → `MQ7`).
      3. Phân bố **Cấp độ nhân vật** & số lượng **Save đang chơi / Save đã xóa**.
    - Viết **Component Test** `gm-analytics-charts.test.tsx`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 6.3 `[CORE]`: GM CRUD Vật phẩm / Giá bán (`/gm/items`) & Nhiệm vụ / Tài nguyên Thưởng (`/gm/quests`)**
  - **File tác động:** `src/lib/validations/gm.ts`, `src/lib/validations/gm.test.ts`, `src/app/actions/gm-item-actions.ts`, `src/app/actions/gm-quest-actions.ts`, `src/app/gm/items/page.tsx`, `src/app/gm/quests/page.tsx`
  - **Chi tiết thực hiện:**
    - Toàn bộ action gọi `requireGameMaster()` + Zod 4 (`z.flattenError()`).
    - Tại `/gm/items`: Tìm kiếm/lọc/phân trang qua `searchParams`; thêm/sửa giá (`buyPrice`, `sellPrice`), chỉ số, Lore, bật/tắt Shop; chặn xóa item cốt truyện (`isStoryProtected`).
    - Tại `/gm/quests`: Sửa mô tả, `minLevel`, `targetCount`, lượng Coin & EXP thưởng, và tạo/xóa Nhiệm vụ phụ (`SIDE`).
    - Viết unit test `gm.test.ts`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 6.4 `[CORE]`: GM CRUD Hội thoại NPC (`/gm/dialogues`) & Quái vật (`/gm/monsters`)**
  - **File tác động:** `src/app/actions/gm-dialogue-actions.ts`, `src/app/actions/gm-monster-actions.ts`, `src/app/gm/dialogues/page.tsx`, `src/app/gm/monsters/page.tsx`
  - **Chi tiết thực hiện:**
    - `/gm/dialogues`: Lọc theo NPC (`Già Làng`, `Luna`, `Bloomer`, `Gareth`, `Orin`) qua `searchParams`; thêm/sửa/xóa từng dòng thoại Visual Novel (cập nhật tức thì vào game).
    - `/gm/monsters`: Chỉnh sửa HP, ATK, DEF, lượng Coin rơi (`coinMin`, `coinMax`), EXP và Lore trong Bestiary.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 6.5 `[CORE]`: GM Quản lý Người chơi, Tra cứu Log Save Đã Xóa (`/gm/players`) & Thanh Test In-Game**
  - **File tác động:** `src/app/gm/players/page.tsx`, `src/components/gm/deleted-save-modal.tsx`, `src/components/game/gm-ingame-bar.tsx`, `src/components/game/game-shell.tsx`
  - **Chi tiết thực hiện:**
    - `/gm/players`: Tìm kiếm/lọc/phân trang người chơi qua `searchParams`, xem trạng thái các Slot Save và bảng **Nhật ký Save Đã Xóa (`SaveDeletionLog`)** — bấm vào từng log mở `<DeletedSaveModal />` xem toàn bộ `snapshotJson` (tên nhân vật, cấp độ, Pathway, Coin, trang bị, nhiệm vụ trước lúc xóa).
    - `[POLISH]` `<GmIngameBar />`: Thanh công cụ nổi chỉ hiện khi tài khoản `GAME_MASTER` vào `/play/[saveId]` để dịch chuyển nhanh giữa 5 map, test Lv.15/20 hoặc mở nhanh `/gm`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

---

## GIAI ĐOẠN 7: Kiểm thử Toàn diện, Tối ưu Lighthouse & Tài liệu Bàn giao
> **Checkpoint 7 (Release Ready):** Toàn bộ Unit, Component, Playwright E2E và CI đều xanh; 3 trang chính đạt Lighthouse Accessibility ≥ 90 & Performance ≥ 80; `README.md` và hướng dẫn tự thay đồ họa/âm thanh hoàn tất.

- [ ] **Task 7.1 `[CORE]`: Audit Bảo mật Server Actions & Unit Test Chống IDOR / Leo thang Quyền**
  - **File tác động:** `src/app/actions/__tests__/security-actions.test.ts`
  - **Chi tiết thực hiện:**
    - Rà soát 100% Server Actions bảo đảm đúng luật `AGENTS.md` (`requireUser()` / `requireGameMaster()`, Zod 4, lọc `userId` từ session, `updateMany`/`deleteMany` kiểm tra `count`, không `dangerouslySetInnerHTML`, không `$queryRawUnsafe`, không lộ secret).
    - Viết unit test kiểm chứng chặn `User A` sửa/xóa Save của `User B` và chặn `PLAYER` gọi action của `GAME_MASTER`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`.

- [ ] **Task 7.2 `[CORE]`: Viết Bộ Kiểm thử E2E Playwright (≥ 3 Luồng Nghiệp vụ Chính)**
  - **File tác động:** `e2e/codex-search.spec.ts`, `e2e/auth-and-onboarding.spec.ts`, `e2e/rbac-and-gm.spec.ts`
  - **Chi tiết thực hiện:**
    1. `e2e/codex-search.spec.ts`: Kiểm tra tìm kiếm, lọc và phân trang qua URL `searchParams` ở `/codex`.
    2. `e2e/auth-and-onboarding.spec.ts`: Đăng ký Player → `/saves` → bấm `Game Start` ở `Save I` → qua Intro Cutscene nhập tên → vào làng *Shivering Candle* thấy HUD Tên/HP/MN/Coin.
    3. `e2e/rbac-and-gm.spec.ts`: Player vào `/gm` bị chặn; Game Master vào `/gm` thấy biểu đồ và chỉnh sửa giá một vật phẩm ở `/gm/items` thành công.
  - **Kiểm chứng:** `npx playwright test` pass.

- [ ] **Task 7.3 `[CORE]`: Tối ưu Lighthouse (Accessibility ≥ 90, Performance ≥ 80) & Xác nhận Build CI**
  - **File tác động:** `src/app/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/codex/page.tsx`, `src/app/play/[saveId]/page.tsx`
  - **Chi tiết thực hiện:**
    - Kiểm tra dynamic import cho `<GameCanvas />` để giữ bundle các trang `/`, `/login`, `/codex` siêu nhẹ; rà soát heading hierarchy, `<label>`, `aria-label` và độ tương phản.
    - Chạy trọn bộ lệnh kiểm tra giống `.github/workflows/ci.yml`: `npx prisma generate`, `npm run lint`, `npm run typecheck`, `npx vitest run`, `npm run build`.
  - **Kiểm chứng:** Toàn bộ các lệnh đều exit code `0`.

- [ ] **Task 7.4 `[CORE]`: Hoàn thiện `README.md` (Mục C.4) & Hướng dẫn Thay thế Đồ họa (`docs/ASSET_REPLACEMENT_GUIDE.md`)**
  - **File tác động:** `README.md`, `docs/ASSET_REPLACEMENT_GUIDE.md`
  - **Chi tiết thực hiện:**
    - Cập nhật `README.md` đủ 8 mục theo Checklist C.4 của đề bài (mô tả dự án, link production, tài khoản demo Player & GM, khu vực ảnh chụp màn hình, bảng công nghệ, hướng dẫn chạy local & seed, lệnh test, checklist tính năng ✅, ≥ 3 quyết định kỹ thuật & đánh đổi, liên kết tới `AI_LOG.md`).
    - Viết `docs/ASSET_REPLACEMENT_GUIDE.md` hướng dẫn từng bước cách bạn tự thay file `.png` vào `public/assets/sprites/`, xuất bản đồ từ **Level Designer Toolkit (LDtk)** vào `public/assets/maps/world.ldtk.json`, và chép file âm thanh `jsfxr`/nhạc nền vào `public/assets/audio/`.
  - **Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npx vitest run`, `npm run build`.
