export const CUTSCENE_ARTWORK_KEYS = [
  "pantheon-dawn",
  "betrayal-war",
  "dark-pathway",
  "shivering-candle",
  "pathway-sparks",
  "awakening-destiny",
] as const;

export type CutsceneArtworkKey = (typeof CUTSCENE_ARTWORK_KEYS)[number];

export const CUTSCENE_ARTWORK_LABELS: Readonly<
  Record<CutsceneArtworkKey, string>
> = {
  "pantheon-dawn": "The Twelve Gods",
  "betrayal-war": "The War of the Gods",
  "dark-pathway": "Dark Power Spreads",
  "shivering-candle": "Shivering Candle Village",
  "pathway-sparks": "Three Pathway Sparks",
  "awakening-destiny": "Begin Your Journey",
};

export function isCutsceneArtworkKey(value: string): value is CutsceneArtworkKey {
  return (CUTSCENE_ARTWORK_KEYS as readonly string[]).includes(value);
}

export interface CutsceneSlide {
  id: string;
  stepNumber: number;
  artworkKey: CutsceneArtworkKey;
  externalImagePath: string;
  useExternalImage: boolean;
  title: string;
  narration: string;
  caption: string;
}

/**
 * Six-part intro cutscene summarizing the 12 Gods lore, the 6-vs-6 betrayal,
 * the dark Phantomite power, and the Pathway Sparks left for humanity.
 * Replace `externalImagePath` files and toggle `useExternalImage` to swap in PNG art.
 */
export const INTRO_CUTSCENE_SLIDES: readonly CutsceneSlide[] = [
  {
    id: "slide-1-pantheon",
    stepNumber: 1,
    artworkKey: "pantheon-dawn",
    externalImagePath: "/assets/cutscenes/slide-1-pantheon.png",
    useExternalImage: false,
    title: "The Twelve Gods",
    narration:
      "Long ago, twelve gods kept the world in peace. Fire, water, and nature lived in balance, and people enjoyed calm, safe days for generations.",
    caption: "Twelve gods watching over a peaceful world",
  },
  {
    id: "slide-2-betrayal",
    stepNumber: 2,
    artworkKey: "betrayal-war",
    externalImagePath: "/assets/cutscenes/slide-2-betrayal.png",
    useExternalImage: false,
    title: "The War of the Gods",
    narration:
      "Later, six of those gods grew greedy for power and turned on the other six. A huge war broke out in the sky, tearing the world apart and plunging the land into dark night.",
    caption: "Six gods betrayed the others and started a great war",
  },
  {
    id: "slide-3-dark-pathway",
    stepNumber: 3,
    artworkKey: "dark-pathway",
    externalImagePath: "/assets/cutscenes/slide-3-dark-pathway.png",
    useExternalImage: false,
    title: "Dark Power Spreads",
    narration:
      "From that broken war, a dark power called Phantomite leaked into the world. It turned the flame inside the Ancient Temple purple and drove wild animals, Goblins, and Slimes crazy.",
    caption: "Dark purple Phantomite mist spread into the Late-Night Woods",
  },
  {
    id: "slide-4-shivering-candle",
    stepNumber: 4,
    artworkKey: "shivering-candle",
    externalImagePath: "/assets/cutscenes/slide-4-shivering-candle.png",
    useExternalImage: false,
    title: "Shivering Candle Village",
    narration:
      "Surrounded by dark woods on three sides, the small village of Shivering Candle is still holding on. Village Elder, Luna, Bloomer, Gareth, and Orin protect the last safe light here.",
    caption: "Shivering Candle — a small safe village in the dark woods",
  },
  {
    id: "slide-5-pathway-sparks",
    stepNumber: 5,
    artworkKey: "pathway-sparks",
    externalImagePath: "/assets/cutscenes/slide-5-pathway-sparks.png",
    useExternalImage: false,
    title: "Three Pathway Sparks",
    narration:
      "Before the six good gods faded into sleep, they split their remaining power into three Pathway Sparks — Fire (Flamus), Water (Aquamus), and Nature (Bloomus) — and left them for humans.",
    caption: "Three elemental sparks waiting for a new hero",
  },
  {
    id: "slide-6-awakening",
    stepNumber: 6,
    artworkKey: "awakening-destiny",
    externalImagePath: "/assets/cutscenes/slide-6-awakening.png",
    useExternalImage: false,
    title: "Begin Your Journey",
    narration:
      "Tonight, you wake up at the gate of Shivering Candle with just a Rusty Sword. Write your name to start your adventure — once set, it cannot be changed.",
    caption: "Write your permanent name to enter Shivering Candle",
  },
] as const;
