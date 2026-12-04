import { describe, expect, it } from "vitest";
import {
  AUDIO_MANIFEST,
  createSoundEngine,
  JSFXR_PRESETS,
  type SoundEffectKey,
} from "@/lib/game/audio/sound-engine";

describe("jsfxr sound engine", () => {
  it("registers all required SFX and BGM entries in AUDIO_MANIFEST and JSFXR_PRESETS", () => {
    const expectedSfx: SoundEffectKey[] = [
      "slash",
      "dash",
      "skill-flamus",
      "skill-aquamus",
      "skill-bloomus",
      "coin",
      "dialogue",
      "level-up",
      "hit",
      "death",
    ];

    for (const key of expectedSfx) {
      expect(AUDIO_MANIFEST[key].externalOverride).toBe(false);
      expect(AUDIO_MANIFEST[key].externalPath).toBe(`/assets/audio/${key}.wav`);
      expect(JSFXR_PRESETS[key].length).toBeGreaterThan(0);
    }

    expect(AUDIO_MANIFEST.bgm.externalPath).toBe("/assets/audio/bgm.ogg");
  });

  it("handles mute toggle and headless playback safely without AudioContext", () => {
    const engine = createSoundEngine(false);
    expect(engine.isMuted()).toBe(false);

    engine.startBgm();
    expect(engine.isBgmPlaying()).toBe(true);
    engine.playSfx("coin");

    expect(engine.toggleMute()).toBe(true);
    expect(engine.isMuted()).toBe(true);
    expect(engine.isBgmPlaying()).toBe(false);

    expect(engine.toggleMute()).toBe(false);
    expect(engine.isBgmPlaying()).toBe(true);

    engine.dispose();
    expect(engine.isBgmPlaying()).toBe(false);
  });
});
