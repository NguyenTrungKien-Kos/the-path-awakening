# Hướng dẫn Thay thế Đồ họa, Bản đồ & Âm thanh — The Path Awakening

Hệ thống tài nguyên của **The Path Awakening** được tách khỏi logic gameplay và khai báo tập trung qua các manifest. Bạn có thể thay thế đồ họa pixel, bản đồ LDtk hoặc âm thanh mà không cần sửa code engine.

---

## 1. Thay thế Sprite & Tileset (`src/lib/game/assets/manifest.ts`)

Mặc định, các key chưa có file ảnh ngoài sẽ dùng **Procedural Pixel Sprite** nội bộ (`src/lib/game/assets/sprites-player-and-items.ts` và `sprites-world-and-enemies.ts`). Hiện tại, 5 NPC (`npc-elder`, `npc-luna`, `npc-bloomer`, `npc-gareth`, `npc-orin`), 5 quái thường (`monster-spider`, `monster-snake`, `monster-green-slime`, `monster-corrupted-goblin`, `monster-goblin-stalker`) và Boss cuối (`boss-warlordz`) đã bật `externalOverride: true` và trỏ vào `public/assets/sprites/` (ngoài ra bản đồ và UI dùng thêm atlas trong `public/assets/maps/` và `public/assets/ui/tiny-swords/`).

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

Hệ thống âm thanh sử dụng **Web Audio API** (`AudioBuffer` cache cho BGM/SFX ngoài và `JSFXR_PRESETS` tổng hợp làm fallback khi `externalOverride: false`).

### A. Nhạc nền theo từng bản đồ & Boss (`MAP_BGM_TRACKS`)
Các file `.mp3` trong `public/assets/audio/` được ánh xạ trực tiếp qua `MAP_BGM_TRACKS`:
- `shivering_candle`: `/assets/audio/village-bgm.mp3`
- `east_late_night`: `/assets/audio/east-woods-bgm.mp3`
- `south_late_night`: `/assets/audio/south-woods-bgm.mp3`
- `west_late_night`: `/assets/audio/west-woods-bgm.mp3`
- `ancient_temple`: `/assets/audio/ancient-temple-bgm.mp3`
- `boss_battle` (khi hiện thanh máu Boss): `/assets/audio/boss-battle-bgm.mp3`

### B. Hiệu ứng âm thanh SFX (`AUDIO_MANIFEST`)
- Các nhóm đã bật `externalOverride: true` dùng file ngoài tại `public/assets/audio/`: `slash-1..3.wav`, `dash-1..4.wav`, `skill-flamus-1..3`, `skill-aquamus-1..3`, `skill-bloomus-1..3`, `enemy-attack.mp3`, `ui-interact.wav`, `ui-confirm.wav`, `ui-close.wav`, `mission-complete.mp3`.
- Các key cơ bản (`coin`, `dialogue`, `level-up`, `hit`, `death`) mặc định dùng `JSFXR_PRESETS` (`externalOverride: false`); để thay thế, đặt file `.wav`/`.mp3`/`.ogg` tương ứng vào `public/assets/audio/` và đổi `externalOverride: true` trong `AUDIO_MANIFEST`.
- Chạy `npx vitest run src/lib/game/audio/sound-engine.test.ts` để xác nhận không lỗi manifest.
