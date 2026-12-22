import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUDIO_MANIFEST,
  BOSS_BGM_TRACK_ID,
  createSoundEngine,
  DASH_SOUND_KEYS,
  DEFAULT_BGM_VOLUME,
  DEFAULT_SFX_VOLUME,
  getNextDashSound,
  getNextSlashSound,
  JSFXR_PRESETS,
  MAP_BGM_TRACKS,
  MAX_CACHED_BGM_BUFFERS,
  SLASH_SOUND_KEYS,
  type SoundEffectKey,
  UI_SOUND_KEYS,
  unlockWebAudio,
} from "@/lib/game/audio/sound-engine";
import { MAP_IDS } from "@/lib/game/seed-catalog";

describe("jsfxr sound engine", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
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

    for (const slashKey of SLASH_SOUND_KEYS) {
      expect(AUDIO_MANIFEST[slashKey].externalOverride).toBe(true);
      expect(AUDIO_MANIFEST[slashKey].externalPath).toBe(
        `/assets/audio/${slashKey}.wav`,
      );
      expect(JSFXR_PRESETS[slashKey].length).toBeGreaterThan(0);
    }

    for (const dashKey of DASH_SOUND_KEYS) {
      expect(AUDIO_MANIFEST[dashKey].externalOverride).toBe(true);
      expect(AUDIO_MANIFEST[dashKey].externalPath).toBe(
        `/assets/audio/${dashKey}.wav`,
      );
      expect(JSFXR_PRESETS[dashKey].length).toBeGreaterThan(0);
    }

    expect(AUDIO_MANIFEST["enemy-attack"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["enemy-attack"].externalPath).toBe(
      "/assets/audio/enemy-attack.mp3",
    );
    expect(JSFXR_PRESETS["enemy-attack"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-aquamus-1"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-aquamus-1"].externalPath).toBe(
      "/assets/audio/skill-aquamus-1.wav",
    );
    expect(JSFXR_PRESETS["skill-aquamus-1"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-aquamus-2"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-aquamus-2"].externalPath).toBe(
      "/assets/audio/skill-aquamus-2.mp3",
    );
    expect(JSFXR_PRESETS["skill-aquamus-2"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-aquamus-3"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-aquamus-3"].externalPath).toBe(
      "/assets/audio/skill-aquamus-3.mp3",
    );
    expect(JSFXR_PRESETS["skill-aquamus-3"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-flamus-1"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-flamus-1"].externalPath).toBe(
      "/assets/audio/skill-flamus-1.wav",
    );
    expect(JSFXR_PRESETS["skill-flamus-1"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-flamus-2"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-flamus-2"].externalPath).toBe(
      "/assets/audio/skill-flamus-2.mp3",
    );
    expect(JSFXR_PRESETS["skill-flamus-2"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-flamus-3"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-flamus-3"].externalPath).toBe(
      "/assets/audio/skill-flamus-3.mp3",
    );
    expect(JSFXR_PRESETS["skill-flamus-3"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-bloomus-1"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-bloomus-1"].externalPath).toBe(
      "/assets/audio/skill-bloomus-1.wav",
    );
    expect(JSFXR_PRESETS["skill-bloomus-1"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-bloomus-2"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-bloomus-2"].externalPath).toBe(
      "/assets/audio/skill-bloomus-2.wav",
    );
    expect(JSFXR_PRESETS["skill-bloomus-2"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["skill-bloomus-3"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["skill-bloomus-3"].externalPath).toBe(
      "/assets/audio/skill-bloomus-3.mp3",
    );
    expect(JSFXR_PRESETS["skill-bloomus-3"].length).toBeGreaterThan(0);

    expect(AUDIO_MANIFEST["mission-complete"].externalOverride).toBe(true);
    expect(AUDIO_MANIFEST["mission-complete"].externalPath).toBe(
      "/assets/audio/mission-complete.mp3",
    );
    expect(JSFXR_PRESETS["mission-complete"].length).toBeGreaterThan(0);
    expect(
      fs.existsSync(
        path.join(process.cwd(), "public/assets/audio/mission-complete.mp3"),
      ),
    ).toBe(true);

    for (const uiKey of UI_SOUND_KEYS) {
      expect(AUDIO_MANIFEST[uiKey].externalOverride).toBe(true);
      expect(AUDIO_MANIFEST[uiKey].externalPath).toBe(
        `/assets/audio/${uiKey}.wav`,
      );
      expect(JSFXR_PRESETS[uiKey].length).toBeGreaterThan(0);
    }

    expect(AUDIO_MANIFEST.bgm.externalPath).toBe("/assets/audio/bgm.ogg");
    expect(MAP_BGM_TRACKS[MAP_IDS.SHIVERING_CANDLE]).toBe(
      "/assets/audio/village-bgm.mp3",
    );
    expect(MAP_BGM_TRACKS[MAP_IDS.EAST_LATE_NIGHT]).toBe(
      "/assets/audio/east-woods-bgm.mp3",
    );
    expect(MAP_BGM_TRACKS[MAP_IDS.SOUTH_LATE_NIGHT]).toBe(
      "/assets/audio/south-woods-bgm.mp3",
    );
    expect(MAP_BGM_TRACKS[MAP_IDS.WEST_LATE_NIGHT]).toBe(
      "/assets/audio/west-woods-bgm.mp3",
    );
    expect(MAP_BGM_TRACKS[MAP_IDS.ANCIENT_TEMPLE]).toBe(
      "/assets/audio/ancient-temple-bgm.mp3",
    );
    expect(MAP_BGM_TRACKS[BOSS_BGM_TRACK_ID]).toBe(
      "/assets/audio/boss-battle-bgm.mp3",
    );
    expect(
      fs.existsSync(
        path.join(process.cwd(), "public/assets/audio/boss-battle-bgm.mp3"),
      ),
    ).toBe(true);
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

  it("loops village BGM, restarts from 0 on map re-entry, and updates BGM volume", () => {
    const instances: Array<{
      src: string;
      loop: boolean;
      volume: number;
      currentTime: number;
      paused: boolean;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAudio {
      src: string;
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
      play = vi.fn(() => {
        this.paused = false;
        return Promise.resolve();
      });
      pause = vi.fn(() => {
        this.paused = true;
      });

      constructor(src: string) {
        this.src = src;
        instances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockAudio);

    const engine = createSoundEngine(false, DEFAULT_BGM_VOLUME);
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);

    expect(instances).toHaveLength(1);
    const firstTrack = instances[0]!;
    expect(firstTrack.src).toBe("/assets/audio/village-bgm.mp3");
    expect(firstTrack.loop).toBe(true);
    expect(firstTrack.volume).toBe(DEFAULT_BGM_VOLUME);
    expect(firstTrack.currentTime).toBe(0);
    expect(firstTrack.play).toHaveBeenCalledTimes(1);

    // Simulate playback progress; calling startBgm on the same map must not restart
    firstTrack.currentTime = 42;
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    expect(instances).toHaveLength(1);
    expect(firstTrack.currentTime).toBe(42);

    // Adjust volume up and down (with clamping)
    engine.setBgmVolume(0.85);
    expect(engine.getBgmVolume()).toBe(0.85);
    expect(firstTrack.volume).toBe(0.85);
    engine.setBgmVolume(2);
    expect(engine.getBgmVolume()).toBe(1);
    engine.setBgmVolume(-0.5);
    expect(engine.getBgmVolume()).toBe(0);
    engine.setBgmVolume(0.4);

    // Leave village -> stops & resets village track, switches to other map BGM
    engine.startBgm("unknown_region");
    expect(firstTrack.pause).toHaveBeenCalledTimes(1);
    expect(firstTrack.currentTime).toBe(0);
    expect(engine.getCurrentBgmMapId()).toBe("unknown_region");

    // Re-enter village -> starts village track fresh from 0 with current volume
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    expect(instances).toHaveLength(2);
    const secondTrack = instances[1]!;
    expect(secondTrack.src).toBe("/assets/audio/village-bgm.mp3");
    expect(secondTrack.loop).toBe(true);
    expect(secondTrack.currentTime).toBe(0);
    expect(secondTrack.volume).toBe(0.4);
    expect(secondTrack.play).toHaveBeenCalledTimes(1);

    // Enter east_late_night -> stops village track, loops east-woods-bgm from 0
    engine.startBgm(MAP_IDS.EAST_LATE_NIGHT);
    expect(secondTrack.pause).toHaveBeenCalledTimes(1);
    expect(secondTrack.currentTime).toBe(0);
    expect(instances).toHaveLength(3);
    const eastTrack1 = instances[2]!;
    expect(eastTrack1.src).toBe("/assets/audio/east-woods-bgm.mp3");
    expect(eastTrack1.loop).toBe(true);
    expect(eastTrack1.currentTime).toBe(0);
    expect(eastTrack1.volume).toBe(0.4);
    expect(eastTrack1.play).toHaveBeenCalledTimes(1);

    // Simulate progress, leave east_late_night, then re-enter -> restarts from 0
    eastTrack1.currentTime = 75;
    engine.startBgm("unknown_region");
    expect(eastTrack1.pause).toHaveBeenCalledTimes(1);
    expect(eastTrack1.currentTime).toBe(0);
    engine.startBgm(MAP_IDS.EAST_LATE_NIGHT);
    expect(instances).toHaveLength(4);
    const eastTrack2 = instances[3]!;
    expect(eastTrack2.src).toBe("/assets/audio/east-woods-bgm.mp3");
    expect(eastTrack2.loop).toBe(true);
    expect(eastTrack2.currentTime).toBe(0);
    expect(eastTrack2.volume).toBe(0.4);
    expect(eastTrack2.play).toHaveBeenCalledTimes(1);

    // Enter south_late_night -> stops east track, loops south-woods-bgm from 0
    engine.startBgm(MAP_IDS.SOUTH_LATE_NIGHT);
    expect(eastTrack2.pause).toHaveBeenCalledTimes(1);
    expect(eastTrack2.currentTime).toBe(0);
    expect(instances).toHaveLength(5);
    const southTrack1 = instances[4]!;
    expect(southTrack1.src).toBe("/assets/audio/south-woods-bgm.mp3");
    expect(southTrack1.loop).toBe(true);
    expect(southTrack1.currentTime).toBe(0);
    expect(southTrack1.volume).toBe(0.4);
    expect(southTrack1.play).toHaveBeenCalledTimes(1);

    // Simulate progress, leave south_late_night, then re-enter -> restarts from 0
    southTrack1.currentTime = 63;
    engine.startBgm("unknown_region");
    expect(southTrack1.pause).toHaveBeenCalledTimes(1);
    expect(southTrack1.currentTime).toBe(0);
    engine.startBgm(MAP_IDS.SOUTH_LATE_NIGHT);
    expect(instances).toHaveLength(6);
    const southTrack2 = instances[5]!;
    expect(southTrack2.src).toBe("/assets/audio/south-woods-bgm.mp3");
    expect(southTrack2.loop).toBe(true);
    expect(southTrack2.currentTime).toBe(0);
    expect(southTrack2.volume).toBe(0.4);
    expect(southTrack2.play).toHaveBeenCalledTimes(1);

    // Enter west_late_night -> stops south_late_night track and starts west BGM from 0
    engine.startBgm(MAP_IDS.WEST_LATE_NIGHT);
    expect(southTrack2.pause).toHaveBeenCalledTimes(1);
    expect(southTrack2.currentTime).toBe(0);
    expect(instances).toHaveLength(7);
    const westTrack1 = instances[6]!;
    expect(westTrack1.src).toBe("/assets/audio/west-woods-bgm.mp3");
    expect(westTrack1.loop).toBe(true);
    expect(westTrack1.currentTime).toBe(0);
    expect(westTrack1.volume).toBe(0.4);
    expect(westTrack1.play).toHaveBeenCalledTimes(1);

    // Simulate progress, leave west_late_night, then re-enter -> restarts from 0
    westTrack1.currentTime = 84;
    engine.startBgm("unknown_region");
    expect(westTrack1.pause).toHaveBeenCalledTimes(1);
    expect(westTrack1.currentTime).toBe(0);
    engine.startBgm(MAP_IDS.WEST_LATE_NIGHT);
    expect(instances).toHaveLength(8);
    const westTrack2 = instances[7]!;
    expect(westTrack2.src).toBe("/assets/audio/west-woods-bgm.mp3");
    expect(westTrack2.loop).toBe(true);
    expect(westTrack2.currentTime).toBe(0);
    expect(westTrack2.volume).toBe(0.4);
    expect(westTrack2.play).toHaveBeenCalledTimes(1);

    // Enter ancient_temple -> stops west_late_night track and starts temple BGM from 0
    engine.startBgm(MAP_IDS.ANCIENT_TEMPLE);
    expect(westTrack2.pause).toHaveBeenCalledTimes(1);
    expect(westTrack2.currentTime).toBe(0);
    expect(instances).toHaveLength(9);
    const templeTrack1 = instances[8]!;
    expect(templeTrack1.src).toBe("/assets/audio/ancient-temple-bgm.mp3");
    expect(templeTrack1.loop).toBe(true);
    expect(templeTrack1.currentTime).toBe(0);
    expect(templeTrack1.volume).toBe(0.4);
    expect(templeTrack1.play).toHaveBeenCalledTimes(1);

    // Simulate progress, leave ancient_temple for another MP3 map, then re-enter -> restarts from 0
    templeTrack1.currentTime = 95;
    engine.startBgm(MAP_IDS.WEST_LATE_NIGHT);
    expect(templeTrack1.pause).toHaveBeenCalledTimes(1);
    expect(templeTrack1.currentTime).toBe(0);
    expect(instances).toHaveLength(10);
    const westTrack3 = instances[9]!;

    engine.startBgm(MAP_IDS.ANCIENT_TEMPLE);
    expect(westTrack3.pause).toHaveBeenCalledTimes(1);
    expect(westTrack3.currentTime).toBe(0);
    expect(instances).toHaveLength(11);
    const templeTrack2 = instances[10]!;
    expect(templeTrack2.src).toBe("/assets/audio/ancient-temple-bgm.mp3");
    expect(templeTrack2.loop).toBe(true);
    expect(templeTrack2.currentTime).toBe(0);
    expect(templeTrack2.volume).toBe(0.4);
    expect(templeTrack2.play).toHaveBeenCalledTimes(1);

    // Enter boss battle -> stops temple track, loops boss-battle-bgm from 0
    engine.startBgm(BOSS_BGM_TRACK_ID);
    expect(templeTrack2.pause).toHaveBeenCalledTimes(1);
    expect(templeTrack2.currentTime).toBe(0);
    expect(instances).toHaveLength(12);
    const bossTrack1 = instances[11]!;
    expect(bossTrack1.src).toBe("/assets/audio/boss-battle-bgm.mp3");
    expect(bossTrack1.loop).toBe(true);
    expect(bossTrack1.currentTime).toBe(0);
    expect(bossTrack1.volume).toBe(0.4);
    expect(bossTrack1.play).toHaveBeenCalledTimes(1);

    // Leave boss banner region -> stops boss music, resets to 0, resumes map BGM
    bossTrack1.currentTime = 48;
    engine.startBgm(MAP_IDS.ANCIENT_TEMPLE);
    expect(bossTrack1.pause).toHaveBeenCalledTimes(1);
    expect(bossTrack1.currentTime).toBe(0);
    expect(instances).toHaveLength(13);
    const templeTrack3 = instances[12]!;

    // Re-enter boss banner region -> restarts boss-battle-bgm fresh from 0
    engine.startBgm(BOSS_BGM_TRACK_ID);
    expect(templeTrack3.pause).toHaveBeenCalledTimes(1);
    expect(templeTrack3.currentTime).toBe(0);
    expect(instances).toHaveLength(14);
    const bossTrack2 = instances[13]!;
    expect(bossTrack2.src).toBe("/assets/audio/boss-battle-bgm.mp3");
    expect(bossTrack2.loop).toBe(true);
    expect(bossTrack2.currentTime).toBe(0);
    expect(bossTrack2.play).toHaveBeenCalledTimes(1);

    engine.dispose();
    expect(bossTrack2.pause).toHaveBeenCalledTimes(1);
  });

  it("plays the external MP3 override for enemy-attack SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockSfxAudio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockSfxAudio);

    const engine = createSoundEngine(false);
    engine.playSfx("enemy-attack");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/enemy-attack.mp3");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("enemy-attack");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external WAV override for skill-aquamus-1 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAquamusAudio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockAquamusAudio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-aquamus-1");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-aquamus-1.wav");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-aquamus-1");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external MP3 override for skill-aquamus-2 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAquamus2Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockAquamus2Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-aquamus-2");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-aquamus-2.mp3");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-aquamus-2");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external WAV override for skill-flamus-1 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockFlamus1Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockFlamus1Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-flamus-1");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-flamus-1.wav");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-flamus-1");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external MP3 override for skill-flamus-2 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockFlamus2Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockFlamus2Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-flamus-2");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-flamus-2.mp3");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-flamus-2");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external MP3 override for skill-flamus-3 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockFlamus3Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockFlamus3Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-flamus-3");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-flamus-3.mp3");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-flamus-3");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external WAV override for skill-bloomus-1 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockBloomus1Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockBloomus1Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-bloomus-1");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-bloomus-1.wav");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-bloomus-1");
    expect(sfxInstances).toHaveLength(1);
  });

  it("plays the external WAV override for skill-bloomus-2 SFX unless muted", () => {
    const sfxInstances: Array<{
      src: string;
      volume: number;
      play: ReturnType<typeof vi.fn>;
    }> = [];

    class MockBloomus2Audio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockBloomus2Audio);

    const engine = createSoundEngine(false);
    engine.playSfx("skill-bloomus-2");
    expect(sfxInstances).toHaveLength(1);
    expect(sfxInstances[0]?.src).toBe("/assets/audio/skill-bloomus-2.wav");
    expect(sfxInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.playSfx("skill-bloomus-2");
    expect(sfxInstances).toHaveLength(1);
  });

  it("loops skill-bloomus-3 via HTMLAudio fallback when Web Audio is unavailable until stopped", () => {
    const htmlInstances: Array<{
      src: string;
      loop: boolean;
      volume: number;
      currentTime: number;
      paused: boolean;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
    }> = [];

    class MockBloomus3LoopAudio {
      src: string;
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
      play = vi.fn(() => {
        this.paused = false;
        return Promise.resolve();
      });
      pause = vi.fn(() => {
        this.paused = true;
      });

      constructor(src: string) {
        this.src = src;
        htmlInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockBloomus3LoopAudio);

    const engine = createSoundEngine(false);
    engine.startLoopingSfx("skill-bloomus-3");
    expect(htmlInstances).toHaveLength(1);
    expect(htmlInstances[0]?.src).toBe("/assets/audio/skill-bloomus-3.mp3");
    expect(htmlInstances[0]?.loop).toBe(true);
    expect(htmlInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.stopLoopingSfx("skill-bloomus-3");
    expect(htmlInstances[0]?.pause).toHaveBeenCalledTimes(1);
    expect(htmlInstances[0]?.currentTime).toBe(0);

    engine.dispose();
  });

  it("loops skill-aquamus-3 via Web Audio AudioBufferSourceNode until stopped and handles mute/unmute", async () => {
    const bufferSources: Array<{
      buffer: unknown;
      loop: boolean;
      connect: ReturnType<typeof vi.fn>;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];

    class MockLoopWebAudioContext {
      state = "running";
      currentTime = 0;
      sampleRate = 48000;
      destination = {};
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => Promise.resolve());
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = vi.fn(async () => ({ duration: 6 }));
      createGain = vi.fn(() => ({
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as unknown,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
        };
        bufferSources.push(src);
        return src;
      });
    }

    vi.stubGlobal("AudioContext", MockLoopWebAudioContext);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      })),
    );

    const engine = createSoundEngine(false);
    engine.startLoopingSfx("skill-aquamus-3");

    await vi.waitFor(() => {
      expect(bufferSources).toHaveLength(1);
    });
    expect(bufferSources[0]?.loop).toBe(true);
    expect(bufferSources[0]?.start).toHaveBeenCalledWith(0);

    // Calling startLoopingSfx again while active does not spawn duplicate sources
    engine.startLoopingSfx("skill-aquamus-3");
    expect(bufferSources).toHaveLength(1);

    // Muting stops active loop; unmuting before skill timeout resumes looping from cached buffer
    engine.setMuted(true);
    expect(bufferSources[0]?.stop).toHaveBeenCalledTimes(1);

    engine.setMuted(false);
    expect(bufferSources).toHaveLength(2);
    expect(bufferSources[1]?.loop).toBe(true);
    expect(bufferSources[1]?.start).toHaveBeenCalledWith(0);

    // Stopping when skill times out stops playback and prevents resume on future unmute
    engine.stopLoopingSfx("skill-aquamus-3");
    expect(bufferSources[1]?.stop).toHaveBeenCalledTimes(1);

    engine.setMuted(true);
    engine.setMuted(false);
    expect(bufferSources).toHaveLength(2);

    engine.dispose();
  });

  it("rotates slash-1, slash-2, and slash-3 sequentially and plays external WAV overrides", () => {
    const first = getNextSlashSound(0);
    const second = getNextSlashSound(first.nextIndex);
    const third = getNextSlashSound(second.nextIndex);
    const fourth = getNextSlashSound(third.nextIndex);
    expect([first.sound, second.sound, third.sound, fourth.sound]).toEqual([
      "slash-1",
      "slash-2",
      "slash-3",
      "slash-1",
    ]);

    const sfxSrcs: string[] = [];
    class MockSlashAudio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        sfxSrcs.push(src);
      }
    }

    vi.stubGlobal("Audio", MockSlashAudio);

    const engine = createSoundEngine(false);
    engine.playSfx(first.sound);
    engine.playSfx(second.sound);
    engine.playSfx(third.sound);
    expect(sfxSrcs).toEqual([
      "/assets/audio/slash-1.wav",
      "/assets/audio/slash-2.wav",
      "/assets/audio/slash-3.wav",
    ]);
  });

  it("plays external WAV overrides for UI interaction, confirm, and close SFX unless muted", () => {
    const uiSrcs: string[] = [];
    class MockUiAudio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        uiSrcs.push(src);
      }
    }

    vi.stubGlobal("Audio", MockUiAudio);

    const engine = createSoundEngine(false);
    engine.playSfx("ui-interact");
    engine.playSfx("ui-confirm");
    engine.playSfx("ui-close");
    expect(uiSrcs).toEqual([
      "/assets/audio/ui-interact.wav",
      "/assets/audio/ui-confirm.wav",
      "/assets/audio/ui-close.wav",
    ]);

    engine.setMuted(true);
    engine.playSfx("ui-interact");
    engine.playSfx("ui-confirm");
    engine.playSfx("ui-close");
    expect(uiSrcs).toHaveLength(3);
  });

  it("rotates dash-1 through dash-4 sequentially and plays external WAV overrides", () => {
    const d1 = getNextDashSound(0);
    const d2 = getNextDashSound(d1.nextIndex);
    const d3 = getNextDashSound(d2.nextIndex);
    const d4 = getNextDashSound(d3.nextIndex);
    const d5 = getNextDashSound(d4.nextIndex);
    expect([d1.sound, d2.sound, d3.sound, d4.sound, d5.sound]).toEqual([
      "dash-1",
      "dash-2",
      "dash-3",
      "dash-4",
      "dash-1",
    ]);

    const dashSrcs: string[] = [];
    class MockDashAudio {
      src: string;
      volume = 1;
      play = vi.fn(() => Promise.resolve());

      constructor(src: string) {
        this.src = src;
        dashSrcs.push(src);
      }
    }

    vi.stubGlobal("Audio", MockDashAudio);

    const engine = createSoundEngine(false);
    engine.playSfx(d1.sound);
    engine.playSfx(d2.sound);
    engine.playSfx(d3.sound);
    engine.playSfx(d4.sound);
    expect(dashSrcs).toEqual([
      "/assets/audio/dash-1.wav",
      "/assets/audio/dash-2.wav",
      "/assets/audio/dash-3.wav",
      "/assets/audio/dash-4.wav",
    ]);
  });

  it("unlocks suspended AudioContext synchronously via unlock() and unlockWebAudio()", () => {
    const resumeMock = vi.fn(function (this: { state: string }) {
      this.state = "running";
      return Promise.resolve();
    });
    const closeMock = vi.fn(() => Promise.resolve());
    let createdCount = 0;

    class MockAudioContext {
      state = "suspended";
      currentTime = 0;
      sampleRate = 44100;
      destination = {};
      resume = resumeMock;
      close = closeMock;
    }

    vi.stubGlobal("AudioContext", function () {
      createdCount += 1;
      return new MockAudioContext();
    });

    // Gesture unlock before SoundEngine creation (e.g. GAME START / SKIP)
    const unlocked = unlockWebAudio();
    expect(unlocked).not.toBeNull();
    expect(createdCount).toBe(1);
    expect(resumeMock).toHaveBeenCalledTimes(1);

    // SoundEngine adopts unlocked context and unlock() resumes if re-suspended (even while muted)
    const engine = createSoundEngine(true);
    (unlocked as unknown as { state: string }).state = "suspended";
    engine.unlock();
    expect(resumeMock).toHaveBeenCalledTimes(2);

    engine.dispose();
    expect(closeMock).toHaveBeenCalledTimes(1);
  });

  it("routes BGM through AudioBufferSourceNode + GainNode with per-map buffer caching", async () => {
    const createdSources: Array<{
      buffer: unknown;
      loop: boolean;
      connect: ReturnType<typeof vi.fn>;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];
    const gainNodes: Array<{
      gain: { value: number };
      connect: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];

    const decodeAudioDataMock = vi.fn(async () => ({
      duration: 10,
    }));

    class MockWebAudioContext {
      state = "running";
      currentTime = 0;
      sampleRate = 44100;
      destination = { kind: "destination" };
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => {
        this.state = "suspended";
        return Promise.resolve();
      });
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = decodeAudioDataMock;
      createGain = vi.fn(() => {
        const node = {
          gain: { value: 1 },
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        gainNodes.push(node);
        return node;
      });
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as unknown,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
        };
        createdSources.push(src);
        return src;
      });
    }

    const fetchMock = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    }));

    vi.stubGlobal("AudioContext", MockWebAudioContext);
    vi.stubGlobal("fetch", fetchMock);

    const engine = createSoundEngine(false, 0.45);
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);

    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(1);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/assets/audio/village-bgm.mp3");
    expect(decodeAudioDataMock).toHaveBeenCalledTimes(1);
    expect(createdSources[0]?.loop).toBe(true);
    expect(createdSources[0]?.start).toHaveBeenCalledWith(0);
    expect(gainNodes[0]?.gain.value).toBe(0.45);

    // Volume updates GainNode directly (works on iOS Safari)
    engine.setBgmVolume(0.75);
    expect(gainNodes[0]?.gain.value).toBe(0.75);

    // Mute stops source and zeros gain; unmute restarts synchronously from cache
    engine.setMuted(true);
    expect(createdSources[0]?.stop).toHaveBeenCalledTimes(1);
    expect(gainNodes[0]?.gain.value).toBe(0);

    engine.setMuted(false);
    expect(createdSources).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(gainNodes[0]?.gain.value).toBe(0.75);

    // Switch to East forest then back to Shivering Candle -> Village buffer served from cache
    engine.startBgm(MAP_IDS.EAST_LATE_NIGHT);
    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(3);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    expect(createdSources).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    engine.dispose();
  });

  it("falls back to HTMLAudioElement if Web Audio fetch/decode fails", async () => {
    const htmlInstances: Array<{
      src: string;
      loop: boolean;
      volume: number;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
    }> = [];

    class MockHtmlAudio {
      src: string;
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
      play = vi.fn(() => {
        this.paused = false;
        return Promise.resolve();
      });
      pause = vi.fn(() => {
        this.paused = true;
      });
      constructor(src: string) {
        this.src = src;
        htmlInstances.push(this);
      }
    }

    class FailingDecodeContext {
      state = "running";
      destination = {};
      resume = vi.fn(() => Promise.resolve());
      close = vi.fn(() => Promise.resolve());
      createGain = vi.fn(() => ({
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createBufferSource = vi.fn();
      decodeAudioData = vi.fn(async () => {
        throw new Error("Unsupported codec");
      });
    }

    vi.stubGlobal("Audio", MockHtmlAudio);
    vi.stubGlobal("AudioContext", FailingDecodeContext);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(4),
      })),
    );

    const engine = createSoundEngine(false, 0.6);
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);

    await vi.waitFor(() => {
      expect(htmlInstances).toHaveLength(1);
    });
    expect(htmlInstances[0]?.src).toBe("/assets/audio/village-bgm.mp3");
    expect(htmlInstances[0]?.volume).toBe(0.6);
    expect(htmlInstances[0]?.play).toHaveBeenCalledTimes(1);

    engine.dispose();
  });

  it("safely pauses and resumes audio on document visibilitychange without resuming when muted", () => {
    const htmlInstances: Array<{
      paused: boolean;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
    }> = [];

    class MockVisibilityAudio {
      src: string;
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
      play = vi.fn(() => {
        this.paused = false;
        return Promise.resolve();
      });
      pause = vi.fn(() => {
        this.paused = true;
      });
      constructor(src: string) {
        this.src = src;
        htmlInstances.push(this);
      }
    }

    vi.stubGlobal("Audio", MockVisibilityAudio);

    const originalDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "visibilityState",
    );
    let visibilityState: DocumentVisibilityState = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibilityState,
    });

    try {
      const engine = createSoundEngine(false, 0.5);
      engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
      const track = htmlInstances[0]!;
      expect(track.paused).toBe(false);

      // Tab hidden -> pauses BGM
      visibilityState = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
      expect(track.pause).toHaveBeenCalledTimes(1);
      expect(track.paused).toBe(true);

      // Tab visible -> resumes BGM
      visibilityState = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      expect(track.play).toHaveBeenCalledTimes(2);
      expect(track.paused).toBe(false);

      // Hide, mute while hidden, then show -> must NOT resume while muted
      visibilityState = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
      engine.setMuted(true);
      visibilityState = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      expect(track.play).toHaveBeenCalledTimes(2);

      engine.dispose();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(document, "visibilityState", originalDescriptor);
      } else {
        delete (document as { visibilityState?: DocumentVisibilityState })
          .visibilityState;
      }
    }
  });

  it("preloads external SFX into Web Audio buffers and plays without creating HTMLAudioElement", async () => {
    const bufferSources: Array<{
      buffer: unknown;
      loop: boolean;
      connect: ReturnType<typeof vi.fn>;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    }> = [];
    const gainNodes: Array<{
      gain: {
        value: number;
        setValueAtTime: ReturnType<typeof vi.fn>;
        exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
      };
      connect: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];
    const oscStarts: ReturnType<typeof vi.fn>[] = [];
    const htmlAudioSpy = vi.fn();

    class MockHtmlAudioShouldNotRun {
      constructor() {
        htmlAudioSpy();
      }
    }

    class MockSfxWebAudioContext {
      state = "running";
      currentTime = 0;
      sampleRate = 48000;
      destination = { kind: "destination" };
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => Promise.resolve());
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = vi.fn(async () => ({ duration: 0.4 }));
      createGain = vi.fn(() => {
        const node = {
          gain: {
            value: 1,
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        gainNodes.push(node);
        return node;
      });
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as unknown,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
          onended: null as (() => void) | null,
        };
        bufferSources.push(src);
        return src;
      });
      createOscillator = vi.fn(() => {
        const start = vi.fn();
        oscStarts.push(start);
        return {
          type: "sine",
          frequency: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
          start,
          stop: vi.fn(),
        };
      });
      createBiquadFilter = vi.fn(() => ({
        type: "bandpass",
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }));
      createBuffer = vi.fn(() => ({
        duration: 1,
        getChannelData: () => new Float32Array(48000),
      }));
    }

    const deferredSlash1: { resolve: ((value: unknown) => void) | null } = {
      resolve: null,
    };
    const fetchMock = vi.fn((url: string) => {
      if (url === "/assets/audio/slash-1.wav") {
        return new Promise((resolve) => {
          deferredSlash1.resolve = resolve;
        });
      }
      return Promise.resolve({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      });
    });

    vi.stubGlobal("Audio", MockHtmlAudioShouldNotRun);
    vi.stubGlobal("AudioContext", MockSfxWebAudioContext);
    vi.stubGlobal("fetch", fetchMock);

    const engine = createSoundEngine(false);

    // Before slash-1 finishes decoding, playSfx falls back immediately to synth (0ms delay)
    engine.playSfx("slash-1");
    expect(htmlAudioSpy).not.toHaveBeenCalled();
    expect(oscStarts.length).toBeGreaterThan(0);

    // Calling preloadSfx loads all external override SFX once (deduplicating in-flight slash-1)
    engine.preloadSfx();
    const slash1Calls = fetchMock.mock.calls.filter(
      (call) => call[0] === "/assets/audio/slash-1.wav",
    );
    expect(slash1Calls).toHaveLength(1);

    deferredSlash1.resolve?.({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/assets/audio/enemy-attack.mp3");
    });
    // Allow decodeAudioData microtasks to settle
    await Promise.resolve();
    await Promise.resolve();

    const bufferCountBefore = bufferSources.length;
    const oscCountBefore = oscStarts.length;

    // Once cached, playback uses AudioBufferSourceNode + shared GainNode with zero HTMLAudioElement
    engine.playSfx("slash-1");
    engine.playSfx("enemy-attack");
    expect(htmlAudioSpy).not.toHaveBeenCalled();
    expect(bufferSources.length).toBe(bufferCountBefore + 2);
    expect(oscStarts.length).toBe(oscCountBefore);
    expect(gainNodes.some((n) => n.gain.value === DEFAULT_SFX_VOLUME)).toBe(true);

    engine.dispose();
  });

  it("does not re-fetch BGM on repeated startBgm calls while loading and enforces LRU buffer limit", async () => {
    const createdSources: Array<{
      buffer: { tag: string } | null;
      start: ReturnType<typeof vi.fn>;
    }> = [];
    const pendingResolvers = new Map<string, (res: unknown) => void>();
    const fetchCounts = new Map<string, number>();

    class MockLruAudioContext {
      state = "running";
      destination = {};
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => Promise.resolve());
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = vi.fn(async (buf: ArrayBuffer) => {
        const view = new Uint8Array(buf);
        return { tag: `map-${view[0]}` };
      });
      createGain = vi.fn(() => ({
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as { tag: string } | null,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
        };
        createdSources.push(src);
        return src;
      });
    }

    const fetchMock = vi.fn((url: string) => {
      fetchCounts.set(url, (fetchCounts.get(url) ?? 0) + 1);
      if (url === "/assets/audio/village-bgm.mp3") {
        return new Promise((resolve) => {
          pendingResolvers.set(url, resolve);
        });
      }
      const id =
        url === "/assets/audio/east-woods-bgm.mp3"
          ? 2
          : url === "/assets/audio/south-woods-bgm.mp3"
            ? 3
            : 1;
      const bytes = new Uint8Array([id]);
      return Promise.resolve({
        ok: true,
        arrayBuffer: async () => bytes.buffer,
      });
    });

    vi.stubGlobal("AudioContext", MockLruAudioContext);
    vi.stubGlobal("fetch", fetchMock);

    const engine = createSoundEngine(false, 0.5);
    // Simulate rapid mobile taps/keydowns calling startBgm while village MP3 is still downloading
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    expect(fetchCounts.get("/assets/audio/village-bgm.mp3")).toBe(1);

    pendingResolvers.get("/assets/audio/village-bgm.mp3")?.({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1]).buffer,
    });
    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(1);
    });

    // Load 2 more maps -> exceeds MAX_CACHED_BGM_BUFFERS (2), evicting oldest (village)
    expect(MAX_CACHED_BGM_BUFFERS).toBe(2);
    engine.startBgm(MAP_IDS.EAST_LATE_NIGHT);
    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(2);
    });
    engine.startBgm(MAP_IDS.SOUTH_LATE_NIGHT);
    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(3);
    });

    // Returning to east_late_night hits cache (no extra fetch)
    engine.startBgm(MAP_IDS.EAST_LATE_NIGHT);
    expect(createdSources).toHaveLength(4);
    expect(fetchCounts.get("/assets/audio/east-woods-bgm.mp3")).toBe(1);

    // Returning to village re-fetches because it was LRU-evicted
    engine.startBgm(MAP_IDS.SHIVERING_CANDLE);
    expect(fetchCounts.get("/assets/audio/village-bgm.mp3")).toBe(2);

    pendingResolvers.get("/assets/audio/village-bgm.mp3")?.({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1]).buffer,
    });
    await vi.waitFor(() => {
      expect(createdSources).toHaveLength(5);
    });

    engine.dispose();
  });

  it("handles iOS interrupted state, audioSession playback, 1-sample warm-up, and keepSharedContext", () => {
    const resumeMock = vi.fn(function (this: { state: string }) {
      this.state = "running";
      return Promise.resolve();
    });
    const suspendMock = vi.fn(function (this: { state: string }) {
      this.state = "suspended";
      return Promise.resolve();
    });
    const closeMock = vi.fn(() => Promise.resolve());
    const silentStartMock = vi.fn();
    let createdCount = 0;

    class MockIosAudioContext {
      state = "interrupted";
      sampleRate = 48000;
      destination = {};
      resume = resumeMock;
      suspend = suspendMock;
      close = closeMock;
      createBuffer = vi.fn(() => ({ duration: 1 / 22050 }));
      createBufferSource = vi.fn(() => ({
        buffer: null as unknown,
        connect: vi.fn(),
        start: silentStartMock,
      }));
    }

    const audioSession = { type: "ambient" };
    const originalAudioSession = Object.getOwnPropertyDescriptor(
      navigator,
      "audioSession",
    );
    Object.defineProperty(navigator, "audioSession", {
      configurable: true,
      value: audioSession,
    });

    vi.stubGlobal("AudioContext", function () {
      createdCount += 1;
      return new MockIosAudioContext();
    });

    try {
      const unlocked = unlockWebAudio();
      expect(unlocked).not.toBeNull();
      expect(audioSession.type).toBe("playback");
      expect(resumeMock).toHaveBeenCalledTimes(1);
      expect(silentStartMock).toHaveBeenCalledTimes(1);

      // Re-unlocking same context must NOT spam extra silent warm-up buffers
      unlockWebAudio();
      expect(silentStartMock).toHaveBeenCalledTimes(1);

      // Disposing with keepSharedContext suspends instead of closing
      const engine1 = createSoundEngine(false);
      engine1.unlock();
      engine1.dispose({ keepSharedContext: true });
      expect(closeMock).not.toHaveBeenCalled();
      expect(suspendMock).toHaveBeenCalledTimes(1);

      // Next engine adopts the preserved unlocked context
      const engine2 = createSoundEngine(false);
      engine2.unlock();
      expect(createdCount).toBe(1);
      expect(resumeMock).toHaveBeenCalledTimes(2);

      engine2.dispose();
      expect(closeMock).toHaveBeenCalledTimes(1);
    } finally {
      if (originalAudioSession) {
        Object.defineProperty(navigator, "audioSession", originalAudioSession);
      } else {
        delete (navigator as { audioSession?: unknown }).audioSession;
      }
    }
  });

  it("does not start BGM after async load if tab became hidden, then resumes cleanly on visible", async () => {
    const createdSources: Array<{ start: ReturnType<typeof vi.fn> }> = [];
    const deferredFetch: { resolve: ((value: unknown) => void) | null } = {
      resolve: null,
    };

    class MockHiddenAudioContext {
      state = "running";
      destination = {};
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => {
        this.state = "suspended";
        return Promise.resolve();
      });
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = vi.fn(async () => ({ duration: 10 }));
      createGain = vi.fn(() => ({
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as unknown,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
        };
        createdSources.push(src);
        return src;
      });
    }

    vi.stubGlobal("AudioContext", MockHiddenAudioContext);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((resolve) => {
            deferredFetch.resolve = resolve;
          }),
      ),
    );

    const originalDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "visibilityState",
    );
    let visibilityState: DocumentVisibilityState = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibilityState,
    });

    try {
      const engine = createSoundEngine(false, 0.5);
      engine.startBgm(MAP_IDS.SHIVERING_CANDLE);

      // Hide tab while BGM is still downloading
      visibilityState = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));

      deferredFetch.resolve?.({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      });
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      // Must NOT start audio while tab is hidden
      expect(createdSources).toHaveLength(0);

      // Returning to visible plays instantaneously from cache
      visibilityState = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.waitFor(() => {
        expect(createdSources).toHaveLength(1);
      });

      engine.dispose();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(document, "visibilityState", originalDescriptor);
      } else {
        delete (document as { visibilityState?: DocumentVisibilityState })
          .visibilityState;
      }
    }
  });

  it("ships trimmed 48kHz stereo WAV files with immediate onset for Flamus 1, Aquamus 1, and Bloomus 1 & 2", () => {
    const trimmedKeys: SoundEffectKey[] = [
      "skill-flamus-1",
      "skill-aquamus-1",
      "skill-bloomus-1",
      "skill-bloomus-2",
    ];

    for (const key of trimmedKeys) {
      const publicPath = AUDIO_MANIFEST[key].externalPath;
      const diskPath = path.join(process.cwd(), "public", publicPath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);

      const buf = fs.readFileSync(diskPath);
      expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii")).toBe("WAVE");
      const channels = buf.readUInt16LE(22);
      const sampleRate = buf.readUInt32LE(24);
      const bitsPerSample = buf.readUInt16LE(34);
      expect(channels).toBe(2);
      expect(sampleRate).toBe(48000);
      expect(bitsPerSample).toBe(16);

      // Find the data chunk and verify audible onset within the first 10ms (480 stereo frames)
      let offset = 12;
      let dataOffset = -1;
      let dataSize = 0;
      while (offset + 8 <= buf.length) {
        const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
        const chunkSize = buf.readUInt32LE(offset + 4);
        if (chunkId === "data") {
          dataOffset = offset + 8;
          dataSize = chunkSize;
          break;
        }
        offset += 8 + chunkSize;
      }
      expect(dataOffset).toBeGreaterThan(0);

      const windowBytes = Math.min(dataSize, 480 * channels * 2);
      let maxAbs = 0;
      for (let i = dataOffset; i < dataOffset + windowBytes; i += 2) {
        const sample = Math.abs(buf.readInt16LE(i)) / 32768;
        if (sample > maxAbs) maxAbs = sample;
      }
      expect(maxAbs).toBeGreaterThanOrEqual(0.005);
    }
  });

  it("plays mission-complete.mp3 once to completion via Web Audio even on cache miss, prevents overlap, and mutes cleanly", async () => {
    const bufferSources: Array<{
      loop: boolean;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    }> = [];
    const gainNodes: Array<{ gain: { value: number }; connect: ReturnType<typeof vi.fn> }> = [];
    const oscStarts: Array<unknown> = [];

    class MockMissionAudioContext {
      state = "running";
      currentTime = 0;
      sampleRate = 48000;
      destination = {};
      resume = vi.fn(() => Promise.resolve());
      suspend = vi.fn(() => Promise.resolve());
      close = vi.fn(() => Promise.resolve());
      decodeAudioData = vi.fn(async () => ({ duration: 12.5 }));
      createGain = vi.fn(() => {
        const g = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
        gainNodes.push(g);
        return g;
      });
      createBufferSource = vi.fn(() => {
        const src = {
          buffer: null as unknown,
          loop: false,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
          onended: null as (() => void) | null,
        };
        bufferSources.push(src);
        return src;
      });
      createOscillator = vi.fn(() => ({
        type: "triangle",
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(() => oscStarts.push(true)),
        stop: vi.fn(),
      }));
      createBuffer = vi.fn(() => ({
        duration: 1,
        getChannelData: () => new Float32Array(48000),
      }));
    }

    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(16),
      }),
    );

    vi.stubGlobal("AudioContext", MockMissionAudioContext);
    vi.stubGlobal("fetch", fetchMock);

    const engine = createSoundEngine(false);

    // Cache miss still fetches/decodes the real MP3 without firing short synth tones
    engine.playSfx("mission-complete");
    expect(oscStarts).toHaveLength(0);

    await vi.waitFor(() => {
      expect(bufferSources).toHaveLength(1);
    });
    expect(fetchMock).toHaveBeenCalledWith("/assets/audio/mission-complete.mp3");
    expect(bufferSources[0]?.loop).toBe(false);
    expect(bufferSources[0]?.start).toHaveBeenCalledWith(0);

    // Triggering again stops previous active playback so two tracks don't overlap
    engine.playSfx("mission-complete");
    expect(bufferSources[0]?.stop).toHaveBeenCalledTimes(1);
    expect(bufferSources).toHaveLength(2);
    expect(bufferSources[1]?.loop).toBe(false);

    // Muting silences sfxGainNode immediately; unmuting restores DEFAULT_SFX_VOLUME
    engine.setMuted(true);
    expect(gainNodes.some((g) => g.gain.value === 0)).toBe(true);
    engine.setMuted(false);
    expect(gainNodes.some((g) => g.gain.value === DEFAULT_SFX_VOLUME)).toBe(true);

    engine.dispose();
  });
});
