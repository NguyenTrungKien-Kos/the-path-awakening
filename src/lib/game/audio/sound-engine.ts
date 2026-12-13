import { MAP_IDS } from "@/lib/game/seed-catalog";

export type SoundEffectKey =
  | "slash"
  | "slash-1"
  | "slash-2"
  | "slash-3"
  | "dash"
  | "dash-1"
  | "dash-2"
  | "dash-3"
  | "dash-4"
  | "skill-flamus"
  | "skill-aquamus"
  | "skill-bloomus"
  | "coin"
  | "dialogue"
  | "level-up"
  | "hit"
  | "enemy-attack"
  | "death";

export interface AudioManifestEntry {
  key: SoundEffectKey | "bgm";
  externalPath: `/assets/audio/${string}`;
  externalOverride: boolean;
}

export const SLASH_SOUND_KEYS = ["slash-1", "slash-2", "slash-3"] as const;

export type SlashSoundKey = (typeof SLASH_SOUND_KEYS)[number];

export const DASH_SOUND_KEYS = ["dash-1", "dash-2", "dash-3", "dash-4"] as const;

export type DashSoundKey = (typeof DASH_SOUND_KEYS)[number];

function getNextSoundVariant<T extends string>(
  variants: readonly T[],
  index: number,
): { sound: T; nextIndex: number } {
  const safeIndex = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
  return {
    sound: variants[safeIndex % variants.length],
    nextIndex: (safeIndex + 1) % variants.length,
  };
}

/**
 * Returns the next rotating slash SFX key (`slash-1` -> `slash-2` -> `slash-3` -> ...)
 * so consecutive slashes always use a distinct sound effect.
 */
export function getNextSlashSound(index: number): {
  sound: SlashSoundKey;
  nextIndex: number;
} {
  return getNextSoundVariant(SLASH_SOUND_KEYS, index);
}

/**
 * Returns the next rotating dash SFX key (`dash-1` -> `dash-2` -> `dash-3` -> `dash-4` -> ...)
 * so consecutive dashes always use a distinct sound effect.
 */
export function getNextDashSound(index: number): {
  sound: DashSoundKey;
  nextIndex: number;
} {
  return getNextSoundVariant(DASH_SOUND_KEYS, index);
}

/**
 * Central audio manifest. Drop `.wav`/`.mp3`/`.ogg` files into `public/assets/audio/`
 * and flip `externalOverride` to `true` to replace synthesized jsfxr audio.
 */
export const AUDIO_MANIFEST: Readonly<
  Record<SoundEffectKey | "bgm", AudioManifestEntry>
> = {
  slash: { key: "slash", externalPath: "/assets/audio/slash.wav", externalOverride: false },
  "slash-1": { key: "slash-1", externalPath: "/assets/audio/slash-1.wav", externalOverride: true },
  "slash-2": { key: "slash-2", externalPath: "/assets/audio/slash-2.wav", externalOverride: true },
  "slash-3": { key: "slash-3", externalPath: "/assets/audio/slash-3.wav", externalOverride: true },
  dash: { key: "dash", externalPath: "/assets/audio/dash.wav", externalOverride: false },
  "dash-1": { key: "dash-1", externalPath: "/assets/audio/dash-1.wav", externalOverride: true },
  "dash-2": { key: "dash-2", externalPath: "/assets/audio/dash-2.wav", externalOverride: true },
  "dash-3": { key: "dash-3", externalPath: "/assets/audio/dash-3.wav", externalOverride: true },
  "dash-4": { key: "dash-4", externalPath: "/assets/audio/dash-4.wav", externalOverride: true },
  "skill-flamus": {
    key: "skill-flamus",
    externalPath: "/assets/audio/skill-flamus.wav",
    externalOverride: false,
  },
  "skill-aquamus": {
    key: "skill-aquamus",
    externalPath: "/assets/audio/skill-aquamus.wav",
    externalOverride: false,
  },
  "skill-bloomus": {
    key: "skill-bloomus",
    externalPath: "/assets/audio/skill-bloomus.wav",
    externalOverride: false,
  },
  coin: { key: "coin", externalPath: "/assets/audio/coin.wav", externalOverride: false },
  dialogue: {
    key: "dialogue",
    externalPath: "/assets/audio/dialogue.wav",
    externalOverride: false,
  },
  "level-up": {
    key: "level-up",
    externalPath: "/assets/audio/level-up.wav",
    externalOverride: false,
  },
  hit: { key: "hit", externalPath: "/assets/audio/hit.wav", externalOverride: false },
  "enemy-attack": {
    key: "enemy-attack",
    externalPath: "/assets/audio/enemy-attack.mp3",
    externalOverride: true,
  },
  death: { key: "death", externalPath: "/assets/audio/death.wav", externalOverride: false },
  bgm: { key: "bgm", externalPath: "/assets/audio/bgm.ogg", externalOverride: false },
};

export const DEFAULT_BGM_VOLUME = 0.5;

/**
 * Per-map external background music tracks (looped while on the map,
 * and restarted from the beginning whenever re-entering the map).
 */
export const MAP_BGM_TRACKS: Readonly<Record<string, `/assets/audio/${string}`>> = {
  [MAP_IDS.SHIVERING_CANDLE]: "/assets/audio/village-bgm.mp3",
  [MAP_IDS.EAST_LATE_NIGHT]: "/assets/audio/east-woods-bgm.mp3",
  [MAP_IDS.SOUTH_LATE_NIGHT]: "/assets/audio/south-woods-bgm.mp3",
  [MAP_IDS.WEST_LATE_NIGHT]: "/assets/audio/west-woods-bgm.mp3",
  [MAP_IDS.ANCIENT_TEMPLE]: "/assets/audio/ancient-temple-bgm.mp3",
};

export interface JsfxrToneParams {
  waveform: OscillatorType | "noise";
  startFreq: number;
  endFreq: number;
  durationSec: number;
  volume: number;
  attackSec?: number;
}

export const JSFXR_PRESETS: Readonly<Record<SoundEffectKey, readonly JsfxrToneParams[]>> = {
  slash: [
    { waveform: "noise", startFreq: 950, endFreq: 240, durationSec: 0.09, volume: 0.16 },
    { waveform: "sawtooth", startFreq: 520, endFreq: 160, durationSec: 0.08, volume: 0.1 },
  ],
  "slash-1": [
    { waveform: "noise", startFreq: 950, endFreq: 240, durationSec: 0.09, volume: 0.16 },
    { waveform: "sawtooth", startFreq: 520, endFreq: 160, durationSec: 0.08, volume: 0.1 },
  ],
  "slash-2": [
    { waveform: "noise", startFreq: 1050, endFreq: 280, durationSec: 0.09, volume: 0.16 },
    { waveform: "sawtooth", startFreq: 580, endFreq: 180, durationSec: 0.08, volume: 0.1 },
  ],
  "slash-3": [
    { waveform: "noise", startFreq: 860, endFreq: 210, durationSec: 0.09, volume: 0.16 },
    { waveform: "sawtooth", startFreq: 470, endFreq: 140, durationSec: 0.08, volume: 0.1 },
  ],
  dash: [
    { waveform: "triangle", startFreq: 260, endFreq: 680, durationSec: 0.12, volume: 0.12 },
    { waveform: "noise", startFreq: 700, endFreq: 350, durationSec: 0.11, volume: 0.09 },
  ],
  "dash-1": [
    { waveform: "triangle", startFreq: 260, endFreq: 680, durationSec: 0.12, volume: 0.12 },
    { waveform: "noise", startFreq: 700, endFreq: 350, durationSec: 0.11, volume: 0.09 },
  ],
  "dash-2": [
    { waveform: "triangle", startFreq: 300, endFreq: 740, durationSec: 0.12, volume: 0.12 },
    { waveform: "noise", startFreq: 780, endFreq: 390, durationSec: 0.11, volume: 0.09 },
  ],
  "dash-3": [
    { waveform: "triangle", startFreq: 240, endFreq: 640, durationSec: 0.12, volume: 0.12 },
    { waveform: "noise", startFreq: 660, endFreq: 320, durationSec: 0.11, volume: 0.09 },
  ],
  "dash-4": [
    { waveform: "triangle", startFreq: 320, endFreq: 780, durationSec: 0.12, volume: 0.12 },
    { waveform: "noise", startFreq: 820, endFreq: 420, durationSec: 0.11, volume: 0.09 },
  ],
  "skill-flamus": [
    { waveform: "sawtooth", startFreq: 220, endFreq: 75, durationSec: 0.24, volume: 0.15 },
    { waveform: "noise", startFreq: 620, endFreq: 110, durationSec: 0.25, volume: 0.18 },
  ],
  "skill-aquamus": [
    { waveform: "sine", startFreq: 420, endFreq: 840, durationSec: 0.16, volume: 0.14 },
    { waveform: "triangle", startFreq: 680, endFreq: 320, durationSec: 0.18, volume: 0.12 },
  ],
  "skill-bloomus": [
    { waveform: "triangle", startFreq: 180, endFreq: 420, durationSec: 0.2, volume: 0.15 },
    { waveform: "sine", startFreq: 540, endFreq: 720, durationSec: 0.15, volume: 0.1 },
  ],
  coin: [
    { waveform: "square", startFreq: 987.77, endFreq: 987.77, durationSec: 0.07, volume: 0.1 },
    { waveform: "square", startFreq: 1318.51, endFreq: 1318.51, durationSec: 0.14, volume: 0.11, attackSec: 0.06 },
  ],
  dialogue: [
    { waveform: "square", startFreq: 540, endFreq: 480, durationSec: 0.04, volume: 0.07 },
  ],
  "level-up": [
    { waveform: "triangle", startFreq: 440, endFreq: 440, durationSec: 0.1, volume: 0.12 },
    { waveform: "triangle", startFreq: 554.37, endFreq: 554.37, durationSec: 0.1, volume: 0.12, attackSec: 0.09 },
    { waveform: "triangle", startFreq: 659.25, endFreq: 659.25, durationSec: 0.1, volume: 0.12, attackSec: 0.18 },
    { waveform: "triangle", startFreq: 880, endFreq: 880, durationSec: 0.22, volume: 0.14, attackSec: 0.27 },
  ],
  hit: [
    { waveform: "sawtooth", startFreq: 190, endFreq: 65, durationSec: 0.11, volume: 0.16 },
  ],
  "enemy-attack": [
    { waveform: "sawtooth", startFreq: 190, endFreq: 65, durationSec: 0.11, volume: 0.16 },
  ],
  death: [
    { waveform: "sawtooth", startFreq: 260, endFreq: 110, durationSec: 0.42, volume: 0.16 },
    { waveform: "triangle", startFreq: 196, endFreq: 82, durationSec: 0.55, volume: 0.14, attackSec: 0.12 },
  ],
};

// Dark Fantasy D-minor ambient progression (D3, F3, A3, C4, Bb3, A3)
const BGM_ARPEGGIO_HZ = [146.83, 174.61, 220.0, 261.63, 233.08, 220.0, 174.61, 164.81] as const;

export interface SoundEngine {
  playSfx: (key: SoundEffectKey) => void;
  startBgm: (mapId?: string) => void;
  stopBgm: () => void;
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => boolean;
  getBgmVolume: () => number;
  setBgmVolume: (volume: number) => void;
  getCurrentBgmMapId: () => string | null;
  isBgmPlaying: () => boolean;
  dispose: () => void;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    channel[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BGM_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function safePlayAudio(audio: HTMLAudioElement, onError?: () => void): void {
  try {
    const result = audio.play();
    if (result && typeof result.catch === "function") {
      void result.catch(() => {
        onError?.();
      });
    }
  } catch {
    onError?.();
  }
}

/**
 * Creates a Web Audio synthesizer emulating jsfxr sound effects and Dark Fantasy BGM,
 * automatically preferring per-map or external audio assets when configured.
 */
export function createSoundEngine(
  initialMuted = false,
  initialBgmVolume = DEFAULT_BGM_VOLUME,
): SoundEngine {
  let muted = initialMuted;
  let bgmVolume = clampVolume(initialBgmVolume);
  let ctx: AudioContext | null = null;
  let bgmTimer: ReturnType<typeof setInterval> | null = null;
  let bgmAudioEl: HTMLAudioElement | null = null;
  let bgmStep = 0;
  let bgmActive = false;
  let currentBgmMapId: string | null = null;

  function ensureContext(): AudioContext | null {
    if (muted) return null;
    if (!ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    return ctx;
  }

  function playTone(audioCtx: AudioContext, params: JsfxrToneParams): void {
    const startTime = audioCtx.currentTime + (params.attackSec ?? 0);
    const endTime = startTime + params.durationSec;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, params.volume), startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);
    gain.connect(audioCtx.destination);

    if (params.waveform === "noise") {
      const source = audioCtx.createBufferSource();
      source.buffer = createNoiseBuffer(audioCtx, params.durationSec);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(params.startFreq, startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, params.endFreq),
        endTime,
      );

      source.connect(filter);
      filter.connect(gain);
      source.start(startTime);
      source.stop(endTime);
      return;
    }

    const osc = audioCtx.createOscillator();
    osc.type = params.waveform;
    osc.frequency.setValueAtTime(Math.max(20, params.startFreq), startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, params.endFreq),
      endTime,
    );
    osc.connect(gain);
    osc.start(startTime);
    osc.stop(endTime);
  }

  function tryPlayExternalSfx(entry: AudioManifestEntry): boolean {
    if (!entry.externalOverride || typeof Audio === "undefined") {
      return false;
    }
    try {
      const audio = new Audio(entry.externalPath);
      audio.volume = 0.45;
      void audio.play().catch(() => {
        // Fallback silently to synth if browser blocks or file is missing
        const audioCtx = ensureContext();
        if (audioCtx && entry.key !== "bgm") {
          for (const tone of JSFXR_PRESETS[entry.key]) {
            playTone(audioCtx, tone);
          }
        }
      });
      return true;
    } catch {
      return false;
    }
  }

  function playSfx(key: SoundEffectKey): void {
    if (muted) return;
    const entry = AUDIO_MANIFEST[key];
    if (tryPlayExternalSfx(entry)) return;

    const audioCtx = ensureContext();
    if (!audioCtx) return;

    for (const tone of JSFXR_PRESETS[key]) {
      playTone(audioCtx, tone);
    }
  }

  function tickBgmNote(): void {
    if (muted || !bgmActive || bgmVolume <= 0) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const freq = BGM_ARPEGGIO_HZ[bgmStep % BGM_ARPEGGIO_HZ.length];
    bgmStep += 1;

    playTone(audioCtx, {
      waveform: "triangle",
      startFreq: freq,
      endFreq: freq,
      durationSec: 0.65,
      volume: 0.07 * bgmVolume,
    });

    if (bgmStep % 4 === 1) {
      playTone(audioCtx, {
        waveform: "sine",
        startFreq: 73.42, // low D2 dark drone
        endFreq: 73.42,
        durationSec: 1.8,
        volume: 0.08 * bgmVolume,
      });
    }
  }

  function resolveBgmExternalPath(mapId: string | null): string | null {
    if (mapId && MAP_BGM_TRACKS[mapId]) {
      return MAP_BGM_TRACKS[mapId];
    }
    const bgmEntry = AUDIO_MANIFEST.bgm;
    if (bgmEntry.externalOverride) {
      return bgmEntry.externalPath;
    }
    return null;
  }

  function beginActiveTrack(): void {
    const externalPath = resolveBgmExternalPath(currentBgmMapId);
    if (externalPath && typeof Audio !== "undefined") {
      bgmAudioEl = new Audio(externalPath);
      bgmAudioEl.loop = true;
      bgmAudioEl.currentTime = 0;
      bgmAudioEl.volume = bgmVolume;
      safePlayAudio(bgmAudioEl);
      return;
    }

    tickBgmNote();
    bgmTimer = setInterval(tickBgmNote, 750);
  }

  function startBgm(mapId?: string): void {
    const nextMapId = mapId ?? currentBgmMapId ?? "default";
    if (bgmActive && currentBgmMapId === nextMapId) {
      if (!muted) {
        if (bgmAudioEl && bgmAudioEl.paused) {
          safePlayAudio(bgmAudioEl);
        } else if (!bgmAudioEl && !bgmTimer) {
          beginActiveTrack();
        }
      }
      return;
    }

    stopBgm();
    currentBgmMapId = nextMapId;
    bgmActive = true;
    if (muted) return;

    beginActiveTrack();
  }

  function stopBgm(): void {
    bgmActive = false;
    currentBgmMapId = null;
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (bgmAudioEl) {
      bgmAudioEl.pause();
      bgmAudioEl.currentTime = 0;
      bgmAudioEl = null;
    }
  }

  function setMuted(nextMuted: boolean): void {
    muted = nextMuted;
    if (muted) {
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
      if (bgmAudioEl) {
        bgmAudioEl.pause();
      }
    } else if (bgmActive) {
      if (bgmAudioEl) {
        bgmAudioEl.volume = bgmVolume;
        safePlayAudio(bgmAudioEl);
      } else if (!bgmTimer) {
        beginActiveTrack();
      }
    }
  }

  function setBgmVolume(volume: number): void {
    bgmVolume = clampVolume(volume);
    if (bgmAudioEl) {
      bgmAudioEl.volume = bgmVolume;
    }
  }

  function toggleMute(): boolean {
    setMuted(!muted);
    return muted;
  }

  function dispose(): void {
    stopBgm();
    if (ctx && typeof ctx.close === "function") {
      void ctx.close();
      ctx = null;
    }
  }

  return {
    playSfx,
    startBgm,
    stopBgm,
    isMuted: () => muted,
    setMuted,
    toggleMute,
    getBgmVolume: () => bgmVolume,
    setBgmVolume,
    getCurrentBgmMapId: () => currentBgmMapId,
    isBgmPlaying: () => bgmActive && !muted,
    dispose,
  };
}
