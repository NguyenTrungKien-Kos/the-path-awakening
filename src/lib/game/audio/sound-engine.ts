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
  | "skill-flamus-1"
  | "skill-flamus-2"
  | "skill-flamus-3"
  | "skill-aquamus"
  | "skill-aquamus-1"
  | "skill-aquamus-2"
  | "skill-aquamus-3"
  | "skill-bloomus"
  | "skill-bloomus-1"
  | "skill-bloomus-2"
  | "skill-bloomus-3"
  | "coin"
  | "dialogue"
  | "ui-interact"
  | "ui-confirm"
  | "ui-close"
  | "level-up"
  | "hit"
  | "enemy-attack"
  | "death"
  | "mission-complete";

export interface AudioManifestEntry {
  key: SoundEffectKey | "bgm";
  externalPath: `/assets/audio/${string}`;
  externalOverride: boolean;
}

export const SLASH_SOUND_KEYS = ["slash-1", "slash-2", "slash-3"] as const;

export type SlashSoundKey = (typeof SLASH_SOUND_KEYS)[number];

export const DASH_SOUND_KEYS = ["dash-1", "dash-2", "dash-3", "dash-4"] as const;

export type DashSoundKey = (typeof DASH_SOUND_KEYS)[number];

export const UI_SOUND_KEYS = ["ui-interact", "ui-confirm", "ui-close"] as const;

export type UiSoundKey = (typeof UI_SOUND_KEYS)[number];

export type GameUiSoundKey = UiSoundKey | "mission-complete";

const DEFERRED_SINGLE_INSTANCE_SFX_KEYS: ReadonlySet<SoundEffectKey> = new Set([
  "mission-complete",
]);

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
  "skill-flamus-1": {
    key: "skill-flamus-1",
    externalPath: "/assets/audio/skill-flamus-1.wav",
    externalOverride: true,
  },
  "skill-flamus-2": {
    key: "skill-flamus-2",
    externalPath: "/assets/audio/skill-flamus-2.mp3",
    externalOverride: true,
  },
  "skill-flamus-3": {
    key: "skill-flamus-3",
    externalPath: "/assets/audio/skill-flamus-3.mp3",
    externalOverride: true,
  },
  "skill-aquamus": {
    key: "skill-aquamus",
    externalPath: "/assets/audio/skill-aquamus.wav",
    externalOverride: false,
  },
  "skill-aquamus-1": {
    key: "skill-aquamus-1",
    externalPath: "/assets/audio/skill-aquamus-1.wav",
    externalOverride: true,
  },
  "skill-aquamus-2": {
    key: "skill-aquamus-2",
    externalPath: "/assets/audio/skill-aquamus-2.mp3",
    externalOverride: true,
  },
  "skill-aquamus-3": {
    key: "skill-aquamus-3",
    externalPath: "/assets/audio/skill-aquamus-3.mp3",
    externalOverride: true,
  },
  "skill-bloomus": {
    key: "skill-bloomus",
    externalPath: "/assets/audio/skill-bloomus.wav",
    externalOverride: false,
  },
  "skill-bloomus-1": {
    key: "skill-bloomus-1",
    externalPath: "/assets/audio/skill-bloomus-1.wav",
    externalOverride: true,
  },
  "skill-bloomus-2": {
    key: "skill-bloomus-2",
    externalPath: "/assets/audio/skill-bloomus-2.wav",
    externalOverride: true,
  },
  "skill-bloomus-3": {
    key: "skill-bloomus-3",
    externalPath: "/assets/audio/skill-bloomus-3.mp3",
    externalOverride: true,
  },
  coin: { key: "coin", externalPath: "/assets/audio/coin.wav", externalOverride: false },
  dialogue: {
    key: "dialogue",
    externalPath: "/assets/audio/dialogue.wav",
    externalOverride: false,
  },
  "ui-interact": {
    key: "ui-interact",
    externalPath: "/assets/audio/ui-interact.wav",
    externalOverride: true,
  },
  "ui-confirm": {
    key: "ui-confirm",
    externalPath: "/assets/audio/ui-confirm.wav",
    externalOverride: true,
  },
  "ui-close": {
    key: "ui-close",
    externalPath: "/assets/audio/ui-close.wav",
    externalOverride: true,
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
  "mission-complete": {
    key: "mission-complete",
    externalPath: "/assets/audio/mission-complete.mp3",
    externalOverride: true,
  },
  bgm: { key: "bgm", externalPath: "/assets/audio/bgm.ogg", externalOverride: false },
};

export const DEFAULT_BGM_VOLUME = 0.5;
export const DEFAULT_SFX_VOLUME = 0.45;
/**
 * Caps decoded PCM BGM buffers held in memory so switching across all 5 maps
 * does not balloon RAM on mobile Safari / Android browsers.
 */
export const MAX_CACHED_BGM_BUFFERS = 2;

export const BOSS_BGM_TRACK_ID = "boss_battle";

/**
 * Per-map and encounter external background music tracks (looped while active,
 * and restarted from the beginning whenever re-entering the map or Boss banner range).
 */
export const MAP_BGM_TRACKS: Readonly<Record<string, `/assets/audio/${string}`>> = {
  [MAP_IDS.SHIVERING_CANDLE]: "/assets/audio/village-bgm.mp3",
  [MAP_IDS.EAST_LATE_NIGHT]: "/assets/audio/east-woods-bgm.mp3",
  [MAP_IDS.SOUTH_LATE_NIGHT]: "/assets/audio/south-woods-bgm.mp3",
  [MAP_IDS.WEST_LATE_NIGHT]: "/assets/audio/west-woods-bgm.mp3",
  [MAP_IDS.ANCIENT_TEMPLE]: "/assets/audio/ancient-temple-bgm.mp3",
  [BOSS_BGM_TRACK_ID]: "/assets/audio/boss-battle-bgm.mp3",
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
  "skill-flamus-1": [
    { waveform: "sawtooth", startFreq: 220, endFreq: 75, durationSec: 0.24, volume: 0.15 },
    { waveform: "noise", startFreq: 620, endFreq: 110, durationSec: 0.25, volume: 0.18 },
  ],
  "skill-flamus-2": [
    { waveform: "sawtooth", startFreq: 220, endFreq: 75, durationSec: 0.24, volume: 0.15 },
    { waveform: "noise", startFreq: 620, endFreq: 110, durationSec: 0.25, volume: 0.18 },
  ],
  "skill-flamus-3": [
    { waveform: "sawtooth", startFreq: 220, endFreq: 75, durationSec: 0.24, volume: 0.15 },
    { waveform: "noise", startFreq: 620, endFreq: 110, durationSec: 0.25, volume: 0.18 },
  ],
  "skill-aquamus": [
    { waveform: "sine", startFreq: 420, endFreq: 840, durationSec: 0.16, volume: 0.14 },
    { waveform: "triangle", startFreq: 680, endFreq: 320, durationSec: 0.18, volume: 0.12 },
  ],
  "skill-aquamus-1": [
    { waveform: "sine", startFreq: 420, endFreq: 840, durationSec: 0.16, volume: 0.14 },
    { waveform: "triangle", startFreq: 680, endFreq: 320, durationSec: 0.18, volume: 0.12 },
  ],
  "skill-aquamus-2": [
    { waveform: "sine", startFreq: 420, endFreq: 840, durationSec: 0.16, volume: 0.14 },
    { waveform: "triangle", startFreq: 680, endFreq: 320, durationSec: 0.18, volume: 0.12 },
  ],
  "skill-aquamus-3": [
    { waveform: "sine", startFreq: 420, endFreq: 840, durationSec: 0.16, volume: 0.14 },
    { waveform: "triangle", startFreq: 680, endFreq: 320, durationSec: 0.18, volume: 0.12 },
  ],
  "skill-bloomus": [
    { waveform: "triangle", startFreq: 180, endFreq: 420, durationSec: 0.2, volume: 0.15 },
    { waveform: "sine", startFreq: 540, endFreq: 720, durationSec: 0.15, volume: 0.1 },
  ],
  "skill-bloomus-1": [
    { waveform: "triangle", startFreq: 180, endFreq: 420, durationSec: 0.2, volume: 0.15 },
    { waveform: "sine", startFreq: 540, endFreq: 720, durationSec: 0.15, volume: 0.1 },
  ],
  "skill-bloomus-2": [
    { waveform: "triangle", startFreq: 180, endFreq: 420, durationSec: 0.2, volume: 0.15 },
    { waveform: "sine", startFreq: 540, endFreq: 720, durationSec: 0.15, volume: 0.1 },
  ],
  "skill-bloomus-3": [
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
  "ui-interact": [
    { waveform: "sine", startFreq: 360, endFreq: 520, durationSec: 0.06, volume: 0.09 },
  ],
  "ui-confirm": [
    { waveform: "triangle", startFreq: 660, endFreq: 880, durationSec: 0.08, volume: 0.1 },
    { waveform: "sine", startFreq: 990, endFreq: 1320, durationSec: 0.14, volume: 0.11, attackSec: 0.06 },
  ],
  "ui-close": [
    { waveform: "triangle", startFreq: 500, endFreq: 260, durationSec: 0.09, volume: 0.09 },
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
  "mission-complete": [
    { waveform: "triangle", startFreq: 523.25, endFreq: 523.25, durationSec: 0.12, volume: 0.12 },
    { waveform: "triangle", startFreq: 659.25, endFreq: 659.25, durationSec: 0.12, volume: 0.12, attackSec: 0.1 },
    { waveform: "triangle", startFreq: 783.99, endFreq: 783.99, durationSec: 0.14, volume: 0.12, attackSec: 0.2 },
    { waveform: "triangle", startFreq: 1046.5, endFreq: 1046.5, durationSec: 0.3, volume: 0.14, attackSec: 0.32 },
  ],
};

// Dark Fantasy D-minor ambient progression (D3, F3, A3, C4, Bb3, A3)
const BGM_ARPEGGIO_HZ = [146.83, 174.61, 220.0, 261.63, 233.08, 220.0, 174.61, 164.81] as const;

export interface SoundEngineDisposeOptions {
  keepSharedContext?: boolean;
}

export interface SoundEngine {
  unlock: () => void;
  preloadSfx: () => void;
  playSfx: (key: SoundEffectKey) => void;
  startLoopingSfx: (key: SoundEffectKey) => void;
  stopLoopingSfx: (key: SoundEffectKey) => void;
  startBgm: (mapId?: string) => void;
  stopBgm: () => void;
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => boolean;
  getBgmVolume: () => number;
  setBgmVolume: (volume: number) => void;
  getCurrentBgmMapId: () => string | null;
  isBgmPlaying: () => boolean;
  dispose: (options?: SoundEngineDisposeOptions) => void;
}

type ExtendedAudioContextState = AudioContextState | "interrupted";

let sharedUnlockedAudioContext: AudioContext | null = null;
const warmedUpContexts = new WeakSet<AudioContext>();

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function isContextSuspendedLike(audioCtx: AudioContext): boolean {
  const state = audioCtx.state as ExtendedAudioContextState;
  return state === "suspended" || state === "interrupted";
}

function configureAudioSession(): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession && nav.audioSession.type !== "playback") {
    try {
      nav.audioSession.type = "playback";
    } catch {
      // Ignore on browsers where audioSession is unavailable or read-only.
    }
  }
}

function safeResumeContext(audioCtx: AudioContext): void {
  if (isContextSuspendedLike(audioCtx) && typeof audioCtx.resume === "function") {
    try {
      const resumeResult = audioCtx.resume();
      if (resumeResult && typeof resumeResult.catch === "function") {
        void resumeResult.catch(() => {});
      }
    } catch {
      // Ignore resume failures outside user gestures.
    }
  }
}

function safeSuspendContext(audioCtx: AudioContext): void {
  if (audioCtx.state === "running" && typeof audioCtx.suspend === "function") {
    try {
      const suspendResult = audioCtx.suspend();
      if (suspendResult && typeof suspendResult.catch === "function") {
        void suspendResult.catch(() => {});
      }
    } catch {
      // Ignore suspend errors.
    }
  }
}

/**
 * Plays a 1-sample silent buffer once per AudioContext inside a user gesture
 * to reliably unlock hardware audio output on iOS Safari.
 */
function warmUpAudioContext(audioCtx: AudioContext): void {
  if (
    warmedUpContexts.has(audioCtx) ||
    typeof audioCtx.createBuffer !== "function" ||
    typeof audioCtx.createBufferSource !== "function"
  ) {
    return;
  }
  try {
    const sampleRate = Math.min(22050, audioCtx.sampleRate || 22050);
    const silentBuffer = audioCtx.createBuffer(1, 1, sampleRate);
    const source = audioCtx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(audioCtx.destination);
    source.start(0);
    warmedUpContexts.add(audioCtx);
  } catch {
    // Ignore warm-up failures on mocked or restricted contexts.
  }
}

/**
 * Synchronously creates, configures, resumes, and warms up a Web Audio `AudioContext`
 * inside a user gesture (such as `GAME START`, `SKIP`, canvas tap, or touch controls)
 * for iOS Safari & Android.
 */
export function unlockWebAudio(): AudioContext | null {
  configureAudioSession();
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  if (!sharedUnlockedAudioContext || sharedUnlockedAudioContext.state === "closed") {
    sharedUnlockedAudioContext = new Ctor();
  }
  safeResumeContext(sharedUnlockedAudioContext);
  warmUpAudioContext(sharedUnlockedAudioContext);
  return sharedUnlockedAudioContext;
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

function canUseWebAudioBuffers(audioCtx: AudioContext | null): audioCtx is AudioContext {
  return Boolean(
    audioCtx &&
      typeof fetch === "function" &&
      typeof audioCtx.decodeAudioData === "function" &&
      typeof audioCtx.createGain === "function" &&
      typeof audioCtx.createBufferSource === "function",
  );
}

/**
 * Creates a Web Audio engine combining preloaded `AudioBuffer` SFX playback
 * (zero per-trigger HTMLAudioElement allocation), jsfxr synth fallbacks, and
 * GainNode-routed BGM with deduplicated loading and bounded LRU buffer caching.
 */
export function createSoundEngine(
  initialMuted = false,
  initialBgmVolume = DEFAULT_BGM_VOLUME,
): SoundEngine {
  let muted = initialMuted;
  let bgmVolume = clampVolume(initialBgmVolume);
  let ctx: AudioContext | null = null;
  let attachedStateChangeCtx: AudioContext | null = null;
  let bgmTimer: ReturnType<typeof setInterval> | null = null;
  let bgmAudioEl: HTMLAudioElement | null = null;
  let bgmGainNode: GainNode | null = null;
  let bgmGainNodeCtx: AudioContext | null = null;
  let bgmBufferSource: AudioBufferSourceNode | null = null;
  let sfxGainNode: GainNode | null = null;
  let sfxGainNodeCtx: AudioContext | null = null;
  let cachedNoiseBuffer: { ctx: AudioContext; buffer: AudioBuffer } | null = null;
  const bgmBufferCache = new Map<string, AudioBuffer>();
  const bgmInFlightLoads = new Map<string, Promise<AudioBuffer>>();
  const sfxBufferCache = new Map<SoundEffectKey, AudioBuffer>();
  const sfxInFlightLoads = new Map<SoundEffectKey, Promise<AudioBuffer | null>>();
  const sfxFailedKeys = new Set<SoundEffectKey>();
  const desiredLoopingKeys = new Set<SoundEffectKey>();
  const loopingLoadTokens = new Map<SoundEffectKey, number>();
  const playingLoopingSources = new Map<
    SoundEffectKey,
    { bufferSource?: AudioBufferSourceNode; htmlAudio?: HTMLAudioElement }
  >();
  const singleInstanceSfxLoadTokens = new Map<SoundEffectKey, number>();
  const playingSingleInstanceSfx = new Map<
    SoundEffectKey,
    { bufferSource?: AudioBufferSourceNode; htmlAudio?: HTMLAudioElement }
  >();
  let bgmRequestToken = 0;
  let bgmLoadingMapId: string | null = null;
  let bgmStep = 0;
  let bgmActive = false;
  let currentBgmMapId: string | null = null;
  let pausedByVisibility = false;
  let disposed = false;

  const handleContextStateChange = () => {
    if (disposed || muted || pausedByVisibility || !ctx) return;
    if (ctx.state === "running") {
      if (bgmActive) {
        if (bgmAudioEl && bgmAudioEl.paused) {
          bgmAudioEl.volume = bgmVolume;
          safePlayAudio(bgmAudioEl);
        } else if (
          !bgmAudioEl &&
          !bgmBufferSource &&
          !bgmTimer &&
          bgmLoadingMapId !== currentBgmMapId
        ) {
          beginActiveTrack();
        }
      }
      resumeDesiredLoopingSfx();
    }
  };

  function attachContextStateListener(audioCtx: AudioContext): void {
    if (attachedStateChangeCtx === audioCtx) return;
    detachContextStateListener();
    if (typeof audioCtx.addEventListener === "function") {
      try {
        audioCtx.addEventListener("statechange", handleContextStateChange);
        attachedStateChangeCtx = audioCtx;
      } catch {
        // Ignore on partial AudioContext mocks.
      }
    }
  }

  function detachContextStateListener(): void {
    if (
      attachedStateChangeCtx &&
      typeof attachedStateChangeCtx.removeEventListener === "function"
    ) {
      try {
        attachedStateChangeCtx.removeEventListener(
          "statechange",
          handleContextStateChange,
        );
      } catch {
        // Ignore cleanup errors.
      }
    }
    attachedStateChangeCtx = null;
  }

  function ensureContext(allowWhenMuted = false): AudioContext | null {
    if (disposed || (muted && !allowWhenMuted)) return null;
    if (!ctx || ctx.state === "closed") {
      if (
        sharedUnlockedAudioContext &&
        sharedUnlockedAudioContext.state !== "closed"
      ) {
        ctx = sharedUnlockedAudioContext;
      } else {
        const Ctor = getAudioContextConstructor();
        if (!Ctor) return null;
        ctx = new Ctor();
        sharedUnlockedAudioContext = ctx;
      }
    }
    attachContextStateListener(ctx);
    safeResumeContext(ctx);
    return ctx;
  }

  function unlock(): void {
    configureAudioSession();
    const audioCtx = ensureContext(true);
    if (!audioCtx) return;
    safeResumeContext(audioCtx);
    warmUpAudioContext(audioCtx);

    if (bgmActive && !muted && !pausedByVisibility) {
      if (bgmAudioEl && bgmAudioEl.paused) {
        bgmAudioEl.volume = bgmVolume;
        safePlayAudio(bgmAudioEl);
      } else if (
        !bgmAudioEl &&
        !bgmBufferSource &&
        !bgmTimer &&
        bgmLoadingMapId !== currentBgmMapId
      ) {
        beginActiveTrack();
      }
    }
    if (!muted && !pausedByVisibility) {
      resumeDesiredLoopingSfx();
    }
  }

  function getNoiseBuffer(audioCtx: AudioContext, durationSec: number): AudioBuffer {
    const targetDuration = Math.max(1, durationSec);
    if (
      cachedNoiseBuffer &&
      cachedNoiseBuffer.ctx === audioCtx &&
      cachedNoiseBuffer.buffer.duration >= targetDuration
    ) {
      return cachedNoiseBuffer.buffer;
    }
    const buffer = createNoiseBuffer(audioCtx, targetDuration);
    cachedNoiseBuffer = { ctx: audioCtx, buffer };
    return buffer;
  }

  function ensureBgmGainNode(audioCtx: AudioContext): GainNode {
    if (!bgmGainNode || bgmGainNodeCtx !== audioCtx) {
      if (bgmGainNode) {
        try {
          bgmGainNode.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }
      bgmGainNode = audioCtx.createGain();
      bgmGainNode.connect(audioCtx.destination);
      bgmGainNodeCtx = audioCtx;
    }
    return bgmGainNode;
  }

  function ensureSfxGainNode(audioCtx: AudioContext): GainNode {
    if (!sfxGainNode || sfxGainNodeCtx !== audioCtx) {
      if (sfxGainNode) {
        try {
          sfxGainNode.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }
      sfxGainNode = audioCtx.createGain();
      sfxGainNode.gain.value = muted ? 0 : DEFAULT_SFX_VOLUME;
      sfxGainNode.connect(audioCtx.destination);
      sfxGainNodeCtx = audioCtx;
    }
    return sfxGainNode;
  }

  function getCachedBgmBuffer(mapId: string): AudioBuffer | undefined {
    const existing = bgmBufferCache.get(mapId);
    if (existing) {
      // Refresh LRU recency.
      bgmBufferCache.delete(mapId);
      bgmBufferCache.set(mapId, existing);
    }
    return existing;
  }

  function setCachedBgmBuffer(mapId: string, buffer: AudioBuffer): void {
    if (bgmBufferCache.has(mapId)) {
      bgmBufferCache.delete(mapId);
    }
    bgmBufferCache.set(mapId, buffer);
    while (bgmBufferCache.size > MAX_CACHED_BGM_BUFFERS) {
      const oldestKey = bgmBufferCache.keys().next().value;
      if (oldestKey === undefined) break;
      bgmBufferCache.delete(oldestKey);
    }
  }

  function loadSfxBuffer(
    audioCtx: AudioContext,
    key: SoundEffectKey,
    externalPath: string,
  ): Promise<AudioBuffer | null> {
    const cached = sfxBufferCache.get(key);
    if (cached) return Promise.resolve(cached);
    if (sfxFailedKeys.has(key)) return Promise.resolve(null);

    const existingPromise = sfxInFlightLoads.get(key);
    if (existingPromise) return existingPromise;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const response = await fetch(externalPath);
        if (!response.ok) {
          throw new Error(`SFX fetch failed (${response.status})`);
        }
        const rawBuffer = await response.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(rawBuffer);
        if (!disposed) {
          sfxBufferCache.set(key, decoded);
        }
        return decoded;
      } catch {
        sfxFailedKeys.add(key);
        return null;
      } finally {
        sfxInFlightLoads.delete(key);
      }
    })();

    sfxInFlightLoads.set(key, promise);
    return promise;
  }

  function preloadSfx(): void {
    if (disposed) return;
    const audioCtx = ensureContext(true);
    if (!canUseWebAudioBuffers(audioCtx)) return;

    for (const entry of Object.values(AUDIO_MANIFEST)) {
      if (entry.externalOverride && entry.key !== "bgm") {
        void loadSfxBuffer(audioCtx, entry.key, entry.externalPath);
      }
    }
  }

  function stopSingleInstanceSfx(key: SoundEffectKey): void {
    const active = playingSingleInstanceSfx.get(key);
    if (!active) return;
    playingSingleInstanceSfx.delete(key);
    if (active.bufferSource) {
      try {
        active.bufferSource.stop();
      } catch {
        // Ignore stop errors if source already ended.
      }
      try {
        active.bufferSource.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    }
    if (active.htmlAudio) {
      active.htmlAudio.pause();
      active.htmlAudio.currentTime = 0;
    }
  }

  function stopAllSingleInstanceSfx(): void {
    for (const key of Array.from(playingSingleInstanceSfx.keys())) {
      stopSingleInstanceSfx(key);
    }
    for (const key of Array.from(singleInstanceSfxLoadTokens.keys())) {
      singleInstanceSfxLoadTokens.set(
        key,
        (singleInstanceSfxLoadTokens.get(key) ?? 0) + 1,
      );
    }
  }

  function playWebAudioSfxBuffer(
    audioCtx: AudioContext,
    buffer: AudioBuffer,
    key?: SoundEffectKey,
  ): void {
    const isSingleInstance =
      key !== undefined && DEFERRED_SINGLE_INSTANCE_SFX_KEYS.has(key);
    if (isSingleInstance && key) {
      stopSingleInstanceSfx(key);
    }
    const gainNode = ensureSfxGainNode(audioCtx);
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = false;
    source.connect(gainNode);
    if (isSingleInstance && key) {
      playingSingleInstanceSfx.set(key, { bufferSource: source });
    }
    source.onended = () => {
      if (
        isSingleInstance &&
        key &&
        playingSingleInstanceSfx.get(key)?.bufferSource === source
      ) {
        playingSingleInstanceSfx.delete(key);
      }
      try {
        source.disconnect();
      } catch {
        // Ignore disconnect errors after playback completes.
      }
    };
    source.start(0);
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
      source.buffer = getNoiseBuffer(audioCtx, params.durationSec);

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

  function tryPlayExternalHtmlSfx(entry: AudioManifestEntry): boolean {
    if (!entry.externalOverride || typeof Audio === "undefined") {
      return false;
    }
    const sfxKey = entry.key === "bgm" ? null : entry.key;
    const isSingleInstance =
      sfxKey !== null && DEFERRED_SINGLE_INSTANCE_SFX_KEYS.has(sfxKey);
    try {
      if (isSingleInstance && sfxKey) {
        stopSingleInstanceSfx(sfxKey);
      }
      const audio = new Audio(entry.externalPath);
      audio.volume = DEFAULT_SFX_VOLUME;
      if (isSingleInstance && sfxKey) {
        playingSingleInstanceSfx.set(sfxKey, { htmlAudio: audio });
        if (typeof audio.addEventListener === "function") {
          audio.addEventListener("ended", () => {
            if (playingSingleInstanceSfx.get(sfxKey)?.htmlAudio === audio) {
              playingSingleInstanceSfx.delete(sfxKey);
            }
          });
        }
      }
      safePlayAudio(audio, () => {
        if (
          isSingleInstance &&
          sfxKey &&
          playingSingleInstanceSfx.get(sfxKey)?.htmlAudio === audio
        ) {
          playingSingleInstanceSfx.delete(sfxKey);
        }
        if (disposed || muted || pausedByVisibility) return;
        const audioCtx = ensureContext();
        if (audioCtx && sfxKey) {
          for (const tone of JSFXR_PRESETS[sfxKey]) {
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
    if (muted || disposed || pausedByVisibility) return;
    const entry = AUDIO_MANIFEST[key];
    const audioCtx = ensureContext();
    const isDeferredSingleInstance = DEFERRED_SINGLE_INSTANCE_SFX_KEYS.has(key);

    if (isDeferredSingleInstance) {
      const token = (singleInstanceSfxLoadTokens.get(key) ?? 0) + 1;
      singleInstanceSfxLoadTokens.set(key, token);
      stopSingleInstanceSfx(key);

      if (entry.externalOverride) {
        if (canUseWebAudioBuffers(audioCtx)) {
          const cachedBuffer = sfxBufferCache.get(key);
          if (cachedBuffer) {
            playWebAudioSfxBuffer(audioCtx, cachedBuffer, key);
            return;
          }
          void loadSfxBuffer(audioCtx, key, entry.externalPath).then((decoded) => {
            if (
              disposed ||
              muted ||
              pausedByVisibility ||
              singleInstanceSfxLoadTokens.get(key) !== token
            ) {
              return;
            }
            if (decoded) {
              safeResumeContext(audioCtx);
              playWebAudioSfxBuffer(audioCtx, decoded, key);
              return;
            }
            tryPlayExternalHtmlSfx(entry);
          });
          return;
        }

        if (tryPlayExternalHtmlSfx(entry)) return;
      }
    }

    if (entry.externalOverride) {
      if (canUseWebAudioBuffers(audioCtx)) {
        const cachedBuffer = sfxBufferCache.get(key);
        if (cachedBuffer) {
          playWebAudioSfxBuffer(audioCtx, cachedBuffer);
          return;
        }
        // Fetch & decode into Web Audio cache in the background while
        // playing the instant synth preset so there is no delay or silence.
        void loadSfxBuffer(audioCtx, key, entry.externalPath);
        if (typeof audioCtx.createOscillator === "function") {
          for (const tone of JSFXR_PRESETS[key]) {
            playTone(audioCtx, tone);
          }
        }
        return;
      }

      if (tryPlayExternalHtmlSfx(entry)) return;
    }

    if (!audioCtx) return;

    for (const tone of JSFXR_PRESETS[key]) {
      playTone(audioCtx, tone);
    }
  }

  function stopPlayingLoopingSource(key: SoundEffectKey): void {
    const active = playingLoopingSources.get(key);
    if (!active) return;
    playingLoopingSources.delete(key);
    if (active.bufferSource) {
      try {
        active.bufferSource.stop();
      } catch {
        // Ignore stop errors if source already ended.
      }
      try {
        active.bufferSource.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    }
    if (active.htmlAudio) {
      active.htmlAudio.pause();
      active.htmlAudio.currentTime = 0;
    }
  }

  function stopAllLoopingSfx(clearDesired: boolean): void {
    for (const key of Array.from(playingLoopingSources.keys())) {
      stopPlayingLoopingSource(key);
    }
    if (clearDesired) {
      desiredLoopingKeys.clear();
    }
    for (const key of Array.from(loopingLoadTokens.keys())) {
      loopingLoadTokens.set(key, (loopingLoadTokens.get(key) ?? 0) + 1);
    }
  }

  function startLoopingWebAudioBuffer(
    audioCtx: AudioContext,
    key: SoundEffectKey,
    buffer: AudioBuffer,
  ): void {
    stopPlayingLoopingSource(key);
    const gainNode = ensureSfxGainNode(audioCtx);
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gainNode);
    source.start(0);
    playingLoopingSources.set(key, { bufferSource: source });
  }

  function startLoopingHtmlSfx(
    key: SoundEffectKey,
    entry: AudioManifestEntry,
  ): boolean {
    if (!entry.externalOverride || typeof Audio === "undefined") {
      return false;
    }
    try {
      stopPlayingLoopingSource(key);
      const audio = new Audio(entry.externalPath);
      audio.loop = true;
      audio.currentTime = 0;
      audio.volume = DEFAULT_SFX_VOLUME;
      playingLoopingSources.set(key, { htmlAudio: audio });
      safePlayAudio(audio, () => {
        if (playingLoopingSources.get(key)?.htmlAudio === audio) {
          playingLoopingSources.delete(key);
        }
      });
      return true;
    } catch {
      return false;
    }
  }

  function beginLoopingSfx(key: SoundEffectKey): void {
    if (disposed || muted || pausedByVisibility || !desiredLoopingKeys.has(key)) {
      return;
    }
    const existing = playingLoopingSources.get(key);
    if (existing?.bufferSource) return;
    if (existing?.htmlAudio) {
      if (existing.htmlAudio.paused) {
        existing.htmlAudio.volume = DEFAULT_SFX_VOLUME;
        safePlayAudio(existing.htmlAudio);
      }
      return;
    }

    const entry = AUDIO_MANIFEST[key];
    if (!entry.externalOverride) return;

    const audioCtx = ensureContext();
    if (canUseWebAudioBuffers(audioCtx)) {
      const cachedBuffer = sfxBufferCache.get(key);
      if (cachedBuffer) {
        startLoopingWebAudioBuffer(audioCtx, key, cachedBuffer);
        return;
      }

      const token = (loopingLoadTokens.get(key) ?? 0) + 1;
      loopingLoadTokens.set(key, token);
      void loadSfxBuffer(audioCtx, key, entry.externalPath).then((decoded) => {
        if (
          disposed ||
          muted ||
          pausedByVisibility ||
          !desiredLoopingKeys.has(key) ||
          loopingLoadTokens.get(key) !== token ||
          playingLoopingSources.has(key)
        ) {
          return;
        }
        if (decoded) {
          safeResumeContext(audioCtx);
          startLoopingWebAudioBuffer(audioCtx, key, decoded);
          return;
        }
        startLoopingHtmlSfx(key, entry);
      });
      return;
    }

    startLoopingHtmlSfx(key, entry);
  }

  function resumeDesiredLoopingSfx(): void {
    if (disposed || muted || pausedByVisibility) return;
    for (const key of desiredLoopingKeys) {
      beginLoopingSfx(key);
    }
  }

  function startLoopingSfx(key: SoundEffectKey): void {
    if (disposed) return;
    desiredLoopingKeys.add(key);
    if (muted || pausedByVisibility) return;
    beginLoopingSfx(key);
  }

  function stopLoopingSfx(key: SoundEffectKey): void {
    desiredLoopingKeys.delete(key);
    loopingLoadTokens.set(key, (loopingLoadTokens.get(key) ?? 0) + 1);
    stopPlayingLoopingSource(key);
  }

  function tickBgmNote(): void {
    if (muted || !bgmActive || pausedByVisibility || bgmVolume <= 0) return;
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

  function stopWebAudioBgmSource(): void {
    if (bgmBufferSource) {
      try {
        bgmBufferSource.stop();
      } catch {
        // Ignore stop errors if source already ended.
      }
      try {
        bgmBufferSource.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      bgmBufferSource = null;
    }
  }

  function startHtmlAudioBgm(externalPath: string): void {
    if (typeof Audio === "undefined") return;
    bgmAudioEl = new Audio(externalPath);
    bgmAudioEl.loop = true;
    bgmAudioEl.currentTime = 0;
    bgmAudioEl.volume = bgmVolume;
    safePlayAudio(bgmAudioEl);
  }

  function playWebAudioBgmBuffer(
    audioCtx: AudioContext,
    buffer: AudioBuffer,
  ): void {
    stopWebAudioBgmSource();
    const gainNode = ensureBgmGainNode(audioCtx);
    gainNode.gain.value = muted ? 0 : bgmVolume;

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gainNode);
    source.start(0);
    bgmBufferSource = source;
  }

  async function loadAndPlayWebAudioBgm(
    audioCtx: AudioContext,
    trackMapId: string,
    externalPath: string,
    token: number,
  ): Promise<void> {
    let loadPromise = bgmInFlightLoads.get(trackMapId);
    if (!loadPromise) {
      loadPromise = (async () => {
        const response = await fetch(externalPath);
        if (!response.ok) {
          throw new Error(`Audio fetch failed (${response.status})`);
        }
        const rawBuffer = await response.arrayBuffer();
        return audioCtx.decodeAudioData(rawBuffer);
      })();
      bgmInFlightLoads.set(trackMapId, loadPromise);
    }

    try {
      const decoded = await loadPromise;
      if (bgmInFlightLoads.get(trackMapId) === loadPromise) {
        bgmInFlightLoads.delete(trackMapId);
      }
      if (!disposed) {
        setCachedBgmBuffer(trackMapId, decoded);
      }
      if (token === bgmRequestToken) {
        bgmLoadingMapId = null;
      }

      if (
        disposed ||
        token !== bgmRequestToken ||
        !bgmActive ||
        currentBgmMapId !== trackMapId ||
        muted ||
        pausedByVisibility
      ) {
        return;
      }

      safeResumeContext(audioCtx);
      playWebAudioBgmBuffer(audioCtx, decoded);
    } catch {
      if (bgmInFlightLoads.get(trackMapId) === loadPromise) {
        bgmInFlightLoads.delete(trackMapId);
      }
      if (token === bgmRequestToken) {
        bgmLoadingMapId = null;
      }
      if (
        disposed ||
        token !== bgmRequestToken ||
        !bgmActive ||
        currentBgmMapId !== trackMapId ||
        muted ||
        pausedByVisibility
      ) {
        return;
      }
      startHtmlAudioBgm(externalPath);
    }
  }

  function beginActiveTrack(): void {
    const externalPath = resolveBgmExternalPath(currentBgmMapId);
    if (externalPath) {
      const audioCtx = ensureContext();
      const trackMapId = currentBgmMapId ?? "default";
      if (canUseWebAudioBuffers(audioCtx)) {
        const cachedBuffer = getCachedBgmBuffer(trackMapId);
        if (cachedBuffer) {
          bgmLoadingMapId = null;
          playWebAudioBgmBuffer(audioCtx, cachedBuffer);
          return;
        }
        bgmLoadingMapId = trackMapId;
        const token = ++bgmRequestToken;
        void loadAndPlayWebAudioBgm(audioCtx, trackMapId, externalPath, token);
        return;
      }

      if (typeof Audio !== "undefined") {
        bgmLoadingMapId = null;
        startHtmlAudioBgm(externalPath);
        return;
      }
    }

    bgmLoadingMapId = null;
    tickBgmNote();
    bgmTimer = setInterval(tickBgmNote, 750);
  }

  function startBgm(mapId?: string): void {
    const nextMapId = mapId ?? currentBgmMapId ?? "default";
    if (bgmActive && currentBgmMapId === nextMapId) {
      if (!muted && !pausedByVisibility) {
        if (bgmAudioEl && bgmAudioEl.paused) {
          safePlayAudio(bgmAudioEl);
        } else if (
          !bgmAudioEl &&
          !bgmBufferSource &&
          !bgmTimer &&
          bgmLoadingMapId !== nextMapId
        ) {
          beginActiveTrack();
        }
      }
      return;
    }

    stopBgm();
    currentBgmMapId = nextMapId;
    bgmActive = true;
    if (muted || pausedByVisibility) return;

    beginActiveTrack();
  }

  function stopBgm(): void {
    bgmActive = false;
    currentBgmMapId = null;
    bgmLoadingMapId = null;
    bgmRequestToken += 1;
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    stopWebAudioBgmSource();
    if (bgmAudioEl) {
      bgmAudioEl.pause();
      bgmAudioEl.currentTime = 0;
      bgmAudioEl = null;
    }
  }

  function setMuted(nextMuted: boolean): void {
    muted = nextMuted;
    if (muted) {
      bgmLoadingMapId = null;
      bgmRequestToken += 1;
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
      if (bgmGainNode) {
        bgmGainNode.gain.value = 0;
      }
      if (sfxGainNode) {
        sfxGainNode.gain.value = 0;
      }
      stopWebAudioBgmSource();
      if (bgmAudioEl) {
        bgmAudioEl.pause();
      }
      stopAllLoopingSfx(false);
      stopAllSingleInstanceSfx();
    } else if (!pausedByVisibility) {
      if (bgmActive) {
        if (bgmGainNode) {
          bgmGainNode.gain.value = bgmVolume;
        }
        if (bgmAudioEl) {
          bgmAudioEl.volume = bgmVolume;
          safePlayAudio(bgmAudioEl);
        } else if (
          !bgmBufferSource &&
          !bgmTimer &&
          bgmLoadingMapId !== currentBgmMapId
        ) {
          beginActiveTrack();
        }
      }
      if (sfxGainNode) {
        sfxGainNode.gain.value = DEFAULT_SFX_VOLUME;
      }
      resumeDesiredLoopingSfx();
    }
  }

  function setBgmVolume(volume: number): void {
    bgmVolume = clampVolume(volume);
    if (bgmGainNode) {
      bgmGainNode.gain.value = muted ? 0 : bgmVolume;
    }
    if (bgmAudioEl) {
      bgmAudioEl.volume = bgmVolume;
    }
  }

  function toggleMute(): boolean {
    setMuted(!muted);
    return muted;
  }

  function pauseForBackground(): void {
    pausedByVisibility = true;
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (bgmAudioEl && !bgmAudioEl.paused) {
      bgmAudioEl.pause();
    }
    for (const active of playingLoopingSources.values()) {
      if (active.htmlAudio && !active.htmlAudio.paused) {
        active.htmlAudio.pause();
      }
    }
    for (const active of playingSingleInstanceSfx.values()) {
      if (active.htmlAudio && !active.htmlAudio.paused) {
        active.htmlAudio.pause();
      }
    }
    if (ctx) {
      safeSuspendContext(ctx);
    }
  }

  function resumeFromBackground(): void {
    if (!pausedByVisibility) return;
    pausedByVisibility = false;

    if (muted) return;

    if (ctx) {
      safeResumeContext(ctx);
    }

    if (bgmActive) {
      if (bgmAudioEl && bgmAudioEl.paused) {
        bgmAudioEl.volume = bgmVolume;
        safePlayAudio(bgmAudioEl);
      } else if (
        !bgmAudioEl &&
        !bgmBufferSource &&
        !bgmTimer &&
        bgmLoadingMapId !== currentBgmMapId
      ) {
        beginActiveTrack();
      }
    }
    for (const active of playingSingleInstanceSfx.values()) {
      if (active.htmlAudio && active.htmlAudio.paused && !active.htmlAudio.ended) {
        active.htmlAudio.volume = DEFAULT_SFX_VOLUME;
        safePlayAudio(active.htmlAudio);
      }
    }
    resumeDesiredLoopingSfx();
  }

  const handleVisibilityChange = () => {
    if (typeof document === "undefined") return;
    if (document.visibilityState === "hidden") {
      pauseForBackground();
      return;
    }
    resumeFromBackground();
  };

  const handlePageHide = () => {
    pauseForBackground();
  };

  const handlePageShow = () => {
    resumeFromBackground();
  };

  if (
    typeof document !== "undefined" &&
    typeof document.addEventListener === "function"
  ) {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  if (
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function"
  ) {
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);
  }

  function dispose(options?: SoundEngineDisposeOptions): void {
    disposed = true;
    pausedByVisibility = false;
    if (
      typeof document !== "undefined" &&
      typeof document.removeEventListener === "function"
    ) {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    if (
      typeof window !== "undefined" &&
      typeof window.removeEventListener === "function"
    ) {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
    }
    detachContextStateListener();
    stopBgm();
    stopAllLoopingSfx(true);
    stopAllSingleInstanceSfx();
    if (bgmGainNode) {
      try {
        bgmGainNode.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      bgmGainNode = null;
      bgmGainNodeCtx = null;
    }
    if (sfxGainNode) {
      try {
        sfxGainNode.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      sfxGainNode = null;
      sfxGainNodeCtx = null;
    }
    cachedNoiseBuffer = null;
    bgmBufferCache.clear();
    bgmInFlightLoads.clear();
    sfxBufferCache.clear();
    sfxInFlightLoads.clear();
    sfxFailedKeys.clear();

    const shouldKeepShared = Boolean(
      options?.keepSharedContext && ctx && ctx === sharedUnlockedAudioContext,
    );
    if (shouldKeepShared && ctx) {
      safeSuspendContext(ctx);
      ctx = null;
      return;
    }

    if (ctx && typeof ctx.close === "function") {
      try {
        const closeResult = ctx.close();
        if (closeResult && typeof closeResult.catch === "function") {
          void closeResult.catch(() => {});
        }
      } catch {
        // Ignore close errors.
      }
    }
    if (ctx && ctx === sharedUnlockedAudioContext) {
      sharedUnlockedAudioContext = null;
    }
    ctx = null;
  }

  return {
    unlock,
    preloadSfx,
    playSfx,
    startLoopingSfx,
    stopLoopingSfx,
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
