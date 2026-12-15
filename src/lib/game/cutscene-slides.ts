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
  "pantheon-dawn": "Era of the Twelve Gods (Pantheon)",
  "betrayal-war": "The Six-vs-Six Betrayal",
  "dark-pathway": "The Creeping Dark Pathway",
  "shivering-candle": "Shivering Candle Village",
  "pathway-sparks": "Three Pathway Sparks",
  "awakening-destiny": "Sword in Stone (Awakening)",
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
 * the creeping evil Pathway, and the Pathway Sparks bestowed upon humanity.
 * Replace `externalImagePath` files and toggle `useExternalImage` to swap in PNG art.
 */
export const INTRO_CUTSCENE_SLIDES: readonly CutsceneSlide[] = [
  {
    id: "slide-1-pantheon",
    stepNumber: 1,
    artworkKey: "pantheon-dawn",
    externalImagePath: "/assets/cutscenes/slide-1-pantheon.png",
    useExternalImage: false,
    title: "Era of the Twelve Gods",
    narration:
      "At the dawn of creation, twelve supreme gods wove together light, flowing water, and the breath of all living things. Beneath the ancient starlit canopy, the mortal realm knew peace for a thousand ages.",
    caption: "Twelve guardian constellations of the First Age",
  },
  {
    id: "slide-2-betrayal",
    stepNumber: 2,
    artworkKey: "betrayal-war",
    externalImagePath: "/assets/cutscenes/slide-2-betrayal.png",
    useExternalImage: false,
    title: "The Six-vs-Six Betrayal",
    narration:
      "Yet hunger for dominion poisoned six fallen deities. A cataclysmic war of six against six erupted across the heavens, shattering the celestial temples and plunging the earth into endless night.",
    caption: "The firmament tore apart when six gods turned against the light",
  },
  {
    id: "slide-3-dark-pathway",
    stepNumber: 3,
    artworkKey: "dark-pathway",
    externalImagePath: "/assets/cutscenes/slide-3-dark-pathway.png",
    useExternalImage: false,
    title: "The Creeping Dark Pathway",
    narration:
      "From the rifts of that shattered battlefield, a corrupt Pathway seeped into the mortal world. Its violet taint corrupted the torches of the Ancient Temple, driving wild beasts mad and unleashing Goblins and Slimes into the woods.",
    caption: "Phantomite violet haze began to swallow the Late-Night Woods",
  },
  {
    id: "slide-4-shivering-candle",
    stepNumber: 4,
    artworkKey: "shivering-candle",
    externalImagePath: "/assets/cutscenes/slide-4-shivering-candle.png",
    useExternalImage: false,
    title: "The Hearth of Shivering Candle",
    narration:
      "Surrounded on three fronts by monsters of the dark forest, the frontier village of Shivering Candle still holds a fragile warm flame. Village Elder, Luna, Bloomer, Gareth, and Orin stand watch along the final line of defense.",
    caption: "Shivering Candle — a small bastion amid the midnight mist",
  },
  {
    id: "slide-5-pathway-sparks",
    stepNumber: 5,
    artworkKey: "pathway-sparks",
    externalImagePath: "/assets/cutscenes/slide-5-pathway-sparks.png",
    useExternalImage: false,
    title: "Gift of the Pathway Sparks",
    narration:
      "Before falling into deep slumber, the six guardian gods split their remaining essence into Pathway Sparks — blazing Flamus, surging Aquamus, and thriving Bloomus — entrusting their power to humanity.",
    caption: "Three elemental sparks descended in search of an inheritor",
  },
  {
    id: "slide-6-awakening",
    stepNumber: 6,
    artworkKey: "awakening-destiny",
    externalImagePath: "/assets/cutscenes/slide-6-awakening.png",
    useExternalImage: false,
    title: "Carve Your Name in Destiny",
    narration:
      "Tonight, you awaken at the gates of Shivering Candle with only a Rusty Sword at your side. Inscribe your name into the chronicle — it will follow you across a journey that can never be rewritten.",
    caption: "Inscribe your permanent name to enter Shivering Candle",
  },
] as const;
