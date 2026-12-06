# Hướng dẫn Thay thế Đồ họa, Bản đồ & Âm thanh — The Path Awakening

Hệ thống tài nguyên của **The Path Awakening** được tách khỏi logic gameplay và khai báo tập trung qua các manifest. Bạn có thể thay thế đồ họa pixel, bản đồ LDtk hoặc âm thanh mà không cần sửa code engine.

---

## 1. Thay thế Sprite & Tileset (`src/lib/game/assets/manifest.ts`)

Mặc định, các key chưa có file ảnh ngoài sẽ dùng **Procedural Pixel Sprite** nội bộ (`src/lib/game/assets/sprites-player-and-items.ts` và `sprites-world-and-enemies.ts`). Các quái vật & Boss (`monster-spider`, `monster-snake`, `monster-green-slime`, `monster-corrupted-goblin`, `monster-goblin-stalker`, `boss-warlordz`) hiện đã bật `externalOverride: true` và trỏ vào `public/assets/sprites/`.

### Cách thay sprite cho bất kỳ key nào:
1. Chuẩn bị file ảnh `.png` nền trong suốt, giữ đúng kích thước gốc khai báo trong `ASSET_MANIFEST`:
   - **Nhân vật & 5 NPC** (`player-*`, `npc-*`): `24x24` px
   - **Quái thường & một số vật thể** (`monster-*`, `object-sacred-spring`, `object-guard-post-ruin`): `24x24` px
   - **2 Boss** (`boss-the-big-wrecker`, `boss-warlordz`): `48x48` px
   - **Kỹ năng, 16 Vật phẩm, Tileset, Vật thể còn lại** (`skill-*`, `item-*`, `tile-*`, `object-*`): `16x16` px
2. Chép file vào đúng đường dẫn:
   ```text
   public/assets/sprites/<SpriteKey>.png
   ```
   Ví dụ: `public/assets/sprites/item-pathway-blade.png` hoặc `public/assets/sprites/boss-the-big-wrecker.png`.
3. Mở `src/lib/game/assets/manifest.ts`, tìm entry tương ứng và đổi tham số `externalOverride` thành `true`:
   ```ts
   "boss-the-big-wrecker": defineEntry("boss-the-big-wrecker", "boss", "The Big Wrecker", 48, true),
   ```
4. Chạy `npm run typecheck` và `npx vitest run` (`src/lib/game/assets/sprite-loader.test.ts`) để kiểm chứng.

---

## 2. Chỉnh sửa hoặc Xuất lại Bản đồ LDtk (`public/assets/maps/world.ldtk.json`)

Trình đọc bản đồ ở `src/lib/game/maps/ldtk-loader.ts` kiểm tra schema bằng Zod cho file `public/assets/maps/world.ldtk.json`.

### Quy ước bắt buộc khi xuất từ Level Designer Toolkit (LDtk):
- **5 `identifier` cấp độ (level) cố định** (khớp `MAP_IDS` trong `src/lib/game/seed-catalog.ts`):
  1. `shivering_candle` — Làng trung tâm (an toàn, 5 NPC)
  2. `east_late_night` — Rừng Đông (Bé mèo của Luna, Thảo dược, Ironwood, Boss The Big Wrecker)
  3. `west_late_night` — Rừng Tây (Trạm gác bị phá, Goblin, lối vào Đền thờ)
  4. `south_late_night` — Rừng Nam (Rắn, Suối thiêng Aquamus)
  5. `ancient_temple` — Đền Thờ Cổ (Ngọn đuốc vĩnh hằng, Goblin Stalker, Boss Warlordz Lv.20)
- **Các lớp (Layers) chính:** `IntGrid` (va chạm tường/cây), `Tiles` / `AutoLayer`, và `Entities`.
- **Các loại Entity sử dụng trong game:** `PlayerSpawn`, `MapPortal`, `NpcSpawn`, `MonsterZone`, `QuestObject`, `EternalTorch`.
- Sau khi lưu file `public/assets/maps/world.ldtk.json`, chạy unit test kiểm tra cấu trúc bản đồ & cổng chuyển cảnh hai chiều:
  ```bash
  npx vitest run src/lib/game/maps/ldtk-loader.test.ts
  ```

---

## 3. Thay thế Âm thanh & Nhạc nền (`src/lib/game/audio/sound-engine.ts`)

Mặc định, `sound-engine.ts` tổng hợp hiệu ứng âm thanh bằng Web Audio API (`JSFXR_PRESETS`) và nhạc nền tối giản.

### Cách dùng file âm thanh thu sẵn:
1. Chép file `.wav`, `.mp3` hoặc `.ogg` vào thư mục `public/assets/audio/` theo đúng tên trong `AUDIO_MANIFEST`:
   - Hiệu ứng: `slash.wav`, `dash.wav`, `skill-flamus.wav`, `skill-aquamus.wav`, `skill-bloomus.wav`, `coin.wav`, `dialogue.wav`, `level-up.wav`, `hit.wav`, `death.wav`
   - Nhạc nền: `bgm.ogg`
2. Mở `src/lib/game/audio/sound-engine.ts` và đổi `externalOverride: true` cho các key muốn thay thế.
3. Mở `npx vitest run src/lib/game/audio/sound-engine.test.ts` để xác nhận không lỗi manifest.
