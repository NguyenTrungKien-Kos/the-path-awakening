import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUDIO_MANIFEST,
  createSoundEngine,
  DASH_SOUND_KEYS,
  DEFAULT_BGM_VOLUME,
  getNextDashSound,
  getNextSlashSound,
  JSFXR_PRESETS,
  MAP_BGM_TRACKS,
  SLASH_SOUND_KEYS,
  type SoundEffectKey,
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

    engine.dispose();
    expect(templeTrack2.pause).toHaveBeenCalledTimes(1);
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
});
