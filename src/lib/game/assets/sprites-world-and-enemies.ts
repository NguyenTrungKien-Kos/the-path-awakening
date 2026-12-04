import type { PixelSpriteMatrix, SpriteKey } from "@/lib/game/assets/manifest";

export type WorldAndEnemySpriteKey = Exclude<
  SpriteKey,
  | "player-down"
  | "player-up"
  | "player-left"
  | "player-right"
  | "player-swing-down"
  | "player-swing-up"
  | "player-swing-left"
  | "player-swing-right"
  | "skill-first-flame"
  | "skill-high-flow"
  | "skill-seed-grow"
  | "item-rusty-sword"
  | "item-iron-longsword"
  | "item-knights-blade"
  | "item-pathway-blade"
  | "item-traveler-tunic"
  | "item-leather-armor"
  | "item-guardian-plate"
  | "item-hp-potion"
  | "item-mana-potion"
  | "item-plague-antidote"
  | "item-forest-herb"
  | "item-phantomite-crystal"
  | "item-iron-wood"
  | "item-empty-flask"
  | "item-sacred-water-flask"
  | "item-blank-crystal"
>;

interface GridPainter {
  set: (x: number, y: number, ch: string) => void;
  rect: (x: number, y: number, w: number, h: number, ch: string) => void;
  mirrorRect: (x: number, y: number, w: number, h: number, ch: string) => void;
}

function buildMatrix48(
  palette: Readonly<Record<string, string>>,
  draw: (g: GridPainter) => void,
): PixelSpriteMatrix {
  const size = 48;
  const grid: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => "."),
  );

  const set = (x: number, y: number, ch: string) => {
    if (x >= 0 && x < size && y >= 0 && y < size) {
      grid[y][x] = ch;
    }
  };

  const rect = (x: number, y: number, w: number, h: number, ch: string) => {
    for (let dy = 0; dy < h; dy += 1) {
      for (let dx = 0; dx < w; dx += 1) {
        set(x + dx, y + dy, ch);
      }
    }
  };

  const mirrorRect = (x: number, y: number, w: number, h: number, ch: string) => {
    rect(x, y, w, h, ch);
    rect(size - x - w, y, w, h, ch);
  };

  draw({ set, rect, mirrorRect });

  return {
    width: 48,
    height: 48,
    palette,
    rows: grid.map((row) => row.join("")),
  };
}

const NPC_PALETTE = {
  o: "#0b0c14",
  s: "#e6b89c",
  S: "#c89678",
  e: "#1e293b",
  w: "#f1f5f9", // white beard / cloth
  W: "#cbd5e1",
  g: "#e5a93c", // gold
  b: "#4a3222", // brown boots/hair
  B: "#6b472f",
  r: "#9f1239", // crimson robe / cape
  R: "#e11d48",
  l: "#f59e0b", // luna blonde hair
  L: "#fde047",
  p: "#a855f7", // luna ribbon
  t: "#0f766e", // bloomer teal coat
  T: "#14b8a6",
  m: "#64748b", // gareth steel
  M: "#cbd5e1",
  f: "#7c2d12", // orin leather apron
  F: "#c2410c",
  k: "#334155",
} as const;

const BOSS_WRECKER_SPRITE = buildMatrix48(
  {
    o: "#052e16",
    d: "#14532d",
    g: "#16a34a",
    G: "#4ade80",
    l: "#bef264",
    e: "#ef4444",
    y: "#fde047",
    c: "#78350f",
    s: "#94a3b8",
  },
  ({ rect, mirrorRect }) => {
    // Spiked moss crown
    rect(18, 4, 12, 4, "o");
    rect(19, 5, 10, 3, "l");
    mirrorRect(16, 6, 2, 4, "o");
    mirrorRect(20, 3, 2, 3, "y");

    // Massive slime-hulk torso & head silhouette
    rect(12, 8, 24, 32, "o");
    rect(8, 14, 32, 24, "o");
    rect(6, 20, 36, 16, "o");

    // Inner body shading
    rect(14, 10, 20, 28, "d");
    rect(10, 16, 28, 20, "g");
    rect(8, 22, 32, 12, "g");
    rect(14, 12, 20, 12, "G");
    rect(16, 13, 12, 4, "l");

    // Angry glowing eyes & jagged mouth
    mirrorRect(15, 17, 5, 4, "o");
    mirrorRect(16, 18, 3, 2, "e");
    mirrorRect(17, 18, 1, 1, "y");
    rect(16, 25, 16, 4, "o");
    mirrorRect(17, 25, 2, 2, "l");
    rect(22, 27, 4, 2, "e");

    // Giant arms + wooden/iron smash club on right hand
    mirrorRect(4, 22, 5, 14, "o");
    mirrorRect(5, 23, 3, 12, "d");
    rect(37, 16, 7, 22, "o");
    rect(38, 17, 5, 20, "c");
    rect(39, 19, 3, 4, "s");
    rect(39, 27, 3, 4, "s");

    // Dripping slime puddles at base
    rect(8, 38, 32, 4, "o");
    rect(10, 39, 28, 2, "g");
    mirrorRect(12, 41, 6, 3, "G");
    rect(20, 42, 8, 3, "l");
  },
);

const BOSS_WARLORDZ_SPRITE = buildMatrix48(
  {
    o: "#0b0c14",
    a: "#1e293b",
    A: "#475569",
    s: "#94a3b8",
    p: "#7e22ce",
    P: "#c792ff",
    w: "#f3e8ff",
    r: "#4c1d95",
    g: "#e5a93c",
  },
  ({ rect, mirrorRect }) => {
    // Horned Phantomite Crown / Helm
    mirrorRect(13, 2, 4, 8, "o");
    mirrorRect(14, 3, 2, 6, "s");
    mirrorRect(11, 4, 3, 4, "P");
    rect(17, 6, 14, 12, "o");
    rect(18, 7, 12, 10, "a");
    rect(20, 8, 8, 3, "A");

    // Glowing Phantomite Visor Eyes
    rect(19, 12, 10, 3, "o");
    mirrorRect(20, 13, 3, 1, "P");
    mirrorRect(21, 13, 1, 1, "w");

    // Broad Armored Shoulders & Cape
    rect(8, 17, 32, 20, "o");
    rect(6, 20, 36, 19, "r");
    rect(10, 18, 28, 18, "a");
    mirrorRect(8, 18, 7, 8, "A");
    mirrorRect(10, 19, 3, 3, "P");

    // Chest Phantomite Core & Gold Trim
    rect(18, 20, 12, 12, "a");
    rect(20, 22, 8, 8, "o");
    rect(21, 23, 6, 6, "p");
    rect(22, 24, 4, 4, "P");
    rect(23, 25, 2, 2, "w");
    rect(16, 33, 16, 2, "g");

    // Phantomite Greatsword on the right
    rect(39, 6, 5, 32, "o");
    rect(40, 7, 3, 24, "p");
    rect(41, 8, 1, 22, "w");
    rect(37, 30, 9, 3, "g");
    rect(40, 33, 3, 6, "a");

    // Armored Greaves & Boots
    mirrorRect(14, 36, 7, 9, "o");
    mirrorRect(15, 37, 5, 7, "a");
    mirrorRect(16, 38, 3, 3, "A");
    mirrorRect(14, 43, 8, 3, "o");
  },
);

export const WORLD_AND_ENEMY_SPRITES: Readonly<
  Record<WorldAndEnemySpriteKey, PixelSpriteMatrix>
> = {
  // ========================
  // 5 VILLAGE NPCs (24x24)
  // ========================
  "npc-elder": {
    width: 24,
    height: 24,
    palette: NPC_PALETTE,
    rows: [
      "........................",
      "........oooooooo........",
      ".......owWWWWWWwo.......",
      "......owWWWWWWWWwo......",
      "......owwsssssswwo......",
      ".....owwwsssssswwwo.....",
      ".....owwseessseewwo.....",
      ".....oowwwwwwwwwwoo.....",
      "......oowwwwwwwwoo......",
      ".......oowwwwwwoo.......",
      "......orrwWWWWwrro......",
      ".....orRrrwWWwrrRro.....",
      ".....orrrggggggrrro.....",
      "....oRroorrrrrroorRo....",
      "....oro..orrrro..oro....",
      "....oo..orrrrrro..oo....",
      "........orrrrrro........",
      "........obboobbo........",
      "........obboobbo........",
      "........oooo.ooo........",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "npc-luna": {
    width: 24,
    height: 24,
    palette: NPC_PALETTE,
    rows: [
      "........................",
      "........oooooooo........",
      ".......olLLLLLLlo.......",
      "......olLLpLLpLLlo......",
      "......olllsssslllo......",
      ".....olllsssssslllo.....",
      ".....ollseessseesllo....",
      ".....oolsssssssssloo....",
      "......ooosSSSSSsooo.....",
      ".......ooppppppooo......",
      "......oRrpWWWWprRro.....",
      ".....orRrpWWWWprRRro....",
      ".....orrrppppppprrro....",
      ".....ooorrrrrrrrooo.....",
      ".......orrrrrrrro.......",
      ".......orrrrrrrro.......",
      "........obboobbo........",
      "........obboobbo........",
      "........oooo.ooo........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "npc-bloomer": {
    width: 24,
    height: 24,
    palette: NPC_PALETTE,
    rows: [
      "........................",
      "........oooooooo........",
      ".......oBBBBBBBBo.......",
      "......oBBBBBBBBBBo......",
      "......oBBbssssbBBo......",
      ".....oBBBssssssBBBo.....",
      ".....oBBseessseesBBo....",
      ".....ooBsssssssssBoo....",
      "......ooosSSSSSsooo.....",
      ".......ooTTTTTTToo......",
      "......oTTtwwwwtTTTo.....",
      ".....oTTttwggwttTTTo....",
      ".....oTtttwwwwtttTTo....",
      "....oTtoottttttootTTo...",
      "....oto..otttto..oto....",
      "....oo..obboobbo..oo....",
      "........obboobbo........",
      "........obboobbo........",
      "........oooo.ooo........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "npc-gareth": {
    width: 24,
    height: 24,
    palette: NPC_PALETTE,
    rows: [
      "........................",
      "........oooooooo........",
      ".......oMMMMMMMmo.......",
      "......oMMMMMMMMMmo......",
      "......oMmssssssmMo......",
      ".....oMmssssssssmMo.....",
      ".....oMmseessseesmMo....",
      ".....ooMsssssssssMoo....",
      "......ooosSSSSSsooo.....",
      ".......ooMMMMMMooo......",
      "......oMMmggggmMMMo.....",
      ".....oMMmmMMMMmmMMMo....",
      ".....oMmmmggggmmmMMo....",
      "....oMmoommmmmmoomMmo...",
      "....omo..ommmmo..omo....",
      "....oo..obboobbo..oo....",
      "........obboobbo........",
      "........obboobbo........",
      "........oooo.ooo........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "npc-orin": {
    width: 24,
    height: 24,
    palette: NPC_PALETTE,
    rows: [
      "........................",
      "........oooooooo........",
      ".......okkkkkkkko.......",
      "......okkkkkkkkkko......",
      "......okksssssskko......",
      ".....okkksssssskkko.....",
      ".....okkseessseesko.....",
      ".....ooksssssssskoo.....",
      "......ooobbbbbbooo......",
      ".......ooFFFFFFooo......",
      "......oFFfssssfFFFo.....",
      ".....oFFffffffffFFFo....",
      ".....oFffggggggfffFo....",
      "....oFfooffffffoofFfo...",
      "....ofo..offffo..ofo....",
      "....oo..obboobbo..oo....",
      "........obboobbo........",
      "........obboobbo........",
      "........oooo.ooo........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },

  // ========================
  // 5 MONSTERS (24x24)
  // ========================
  "monster-shadow-wolf": {
    width: 24,
    height: 24,
    palette: {
      o: "#0b0c14",
      d: "#1e293b",
      g: "#475569",
      G: "#94a3b8",
      r: "#ef4444",
      w: "#f8fafc",
    },
    rows: [
      "........................",
      "........................",
      "....ooo..........ooo....",
      "...odGdo........odGdo...",
      "...oddddooooooooodddo...",
      "...odddddGGGGGGdddddo...",
      "..ooddddGGGGGGGGddddoo..",
      "..odddggrrgggggrrggddo..",
      "..odddgggggggggggggddo..",
      "...oodgggddddddggddoo...",
      "....odddwwwwwwwwdddo....",
      "....oodddddddddddoo.....",
      ".....oddddddddddddo.....",
      "....oddddddddddddddo....",
      "...odddGdddddddGddddo...",
      "...odddGdddddddGddddo...",
      "...oddo.oddo.oddo.odo...",
      "...oddo.oddo.oddo.odo...",
      "...oooo.oooo.oooo.ooo...",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "monster-moss-boar": {
    width: 24,
    height: 24,
    palette: {
      o: "#0b0c14",
      b: "#5c3d2e",
      B: "#85583f",
      m: "#15803d",
      M: "#4ade80",
      w: "#fef3c7",
      r: "#f97316",
    },
    rows: [
      "........................",
      "........................",
      ".......oooooooooo.......",
      ".....oomMMmMMmMMmoo.....",
      "....omMMMMmmMMMMMMmo....",
      "...ommmBBBBBBBBBBmmmo...",
      "..obBBbBBBBBBBBBBbBBbo..",
      "..obBBBBBBBBBBBBBBBBbo..",
      ".owwBBrbBBBBBBBBbrBBwwo.",
      ".oowBBBBbbbbbbbbBBBBwoo.",
      "..obBBBBbbbbbbbbBBBBbo..",
      "..obbbbbbbbbbbbbbbbbbo..",
      "...obbbbbbbbbbbbbbbbo...",
      "...obbbo.obbbbo.obbbo...",
      "...obbbo.obbbbo.obbbo...",
      "...ooooo.oooooo.ooooo...",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "monster-green-slime": {
    width: 24,
    height: 24,
    palette: {
      o: "#052e16",
      d: "#15803d",
      g: "#22c55e",
      G: "#4ade80",
      l: "#bbf7d0",
      e: "#0b0c14",
    },
    rows: [
      "........................",
      "........................",
      "........................",
      "........................",
      "........oooooooo........",
      "......oogGGGGGGgoo......",
      ".....ogGllGGGGGGGgo.....",
      "....ogGllGGGGGGGGGgo....",
      "...ogGGGGGGGGGGGGGGgo...",
      "...ogGGeeGGGGGGeeGGgo...",
      "..oggGGeeGGGGGGeeGGggo..",
      "..oggggggggggggggggggo..",
      "..ogggggdddddddddggggo..",
      "..oddddddddddddddddddo..",
      "...oddddddddddddddddo...",
      "....oooooooooooooooo....",
      "......oo...oo...oo......",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "monster-corrupted-goblin": {
    width: 24,
    height: 24,
    palette: {
      o: "#0b0c14",
      g: "#4d7c0f",
      G: "#84cc16",
      p: "#a855f7",
      P: "#e9d5ff",
      b: "#5c3d2e",
      s: "#94a3b8",
      S: "#e2e8f0",
    },
    rows: [
      "........................",
      "........................",
      "..ooo..............ooo..",
      ".oGGgo...oooooo...oGGgo.",
      "..oGGgoooGGGGGGoooGGgo..",
      "...ooGGGGGGGGGGGGGGoo...",
      "....oGGGppGGGGppGGGo....",
      "....oGGGPpGGGGPpGGGo....",
      ".....ooGGGGGGGGGGoo.....",
      "......oobbbbbbbboo......",
      ".....obbbppppppbbbo.....",
      "....obbbobbbbbbobbbos...",
      "....obbo.obbbbo.obbsSo..",
      ".....oo..obbbbo..oosso..",
      ".........obbbbo...oo....",
      ".........ob..bo.........",
      ".........ob..bo.........",
      ".........oo..oo.........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "monster-goblin-stalker": {
    width: 24,
    height: 24,
    palette: {
      o: "#0b0c14",
      d: "#1e1b4b",
      p: "#7e22ce",
      P: "#c084fc",
      g: "#3f6212",
      G: "#65a30d",
      s: "#94a3b8",
      S: "#f8fafc",
    },
    rows: [
      "........................",
      "........................",
      "..ooo...oooooooo...ooo..",
      ".oGGgo.oddddddddo.oGGgo.",
      "..oGGgooddPPPPddooGGgo..",
      "...ooGGddddddddddGGoo...",
      "....oGGPPddddddPPGGGo...",
      ".....ooGGGGGGGGGGoo.....",
      "......oodddddddddoo.....",
      ".....odddppppppdddo.....",
      "....odddoddddddodddos...",
      "....oddo.oddddo.oddsSo..",
      ".....oo..oddddo..oosso..",
      ".........oddddo...oo....",
      ".........od..do.........",
      ".........od..do.........",
      ".........oo..oo.........",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },

  // ========================
  // 2 BOSSES (48x48)
  // ========================
  "boss-the-big-wrecker": BOSS_WRECKER_SPRITE,
  "boss-warlordz": BOSS_WARLORDZ_SPRITE,

  // ========================
  // WORLD TILESET (16x16)
  // ========================
  "tile-village-ground": {
    width: 16,
    height: 16,
    palette: {
      a: "#2b2520",
      b: "#352e27",
      c: "#40372e",
      g: "#2d3b27",
    },
    rows: [
      "aaaaaaaaaaaaaaaa",
      "abaaabaaabaaabaa",
      "aaaaabaaaaaacaaa",
      "aaabaaaaabaaaaaa",
      "acaaaaabaaaaagaa",
      "aaaabaaaaaaabaaa",
      "aaaaaaaaacaaaaaa",
      "abaaagaaaaaaabaa",
      "aaaaaaaabaaaaaaa",
      "aaacaaaaaaacaaaa",
      "aaaaabaaaaaaabaa",
      "agaaaaaaabaaaaaa",
      "aaaaabaaaaaacaaa",
      "aaabaaaaaagaaaaa",
      "aaaaaacaaaaaabaa",
      "aaaaaaaaaaaaaaaa",
    ],
  },
  "tile-village-cobble": {
    width: 16,
    height: 16,
    palette: {
      o: "#1f2433",
      s: "#3b4259",
      S: "#4c5673",
      h: "#606c8c",
    },
    rows: [
      "oooooooooooooooo",
      "oSSSSSSooSSSSSSo",
      "oShhhSSooShhhSSo",
      "oSSSSSSooSSSSSSo",
      "ossssssoosssssso",
      "oooooooooooooooo",
      "oSSSoSSSSSSSoSSo",
      "oShSoShhhhSSoShS",
      "oSSSoSSSSSSSoSSo",
      "osssoossssssooso",
      "oooooooooooooooo",
      "oSSSSSSooSSSSSSo",
      "oShhhSSooShhhSSo",
      "oSSSSSSooSSSSSSo",
      "ossssssoosssssso",
      "oooooooooooooooo",
    ],
  },
  "tile-village-wall": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      w: "#5c3d2e",
      W: "#85583f",
      s: "#475569",
    },
    rows: [
      "oooooooooooooooo",
      "oWWWWWWooWWWWWWo",
      "oWwwwwWooWwwwwWo",
      "oWwwwwWooWwwwwWo",
      "oWssssWooWssssWo",
      "oWwwwwWooWwwwwWo",
      "oWwwwwWooWwwwwWo",
      "oooooooooooooooo",
      "oWWWWWWooWWWWWWo",
      "oWwwwwWooWwwwwWo",
      "oWwwwwWooWwwwwWo",
      "oWssssWooWssssWo",
      "oWwwwwWooWwwwwWo",
      "oWwwwwWooWwwwwWo",
      "oWwwwwWooWwwwwWo",
      "oooooooooooooooo",
    ],
  },
  "tile-village-house": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      r: "#6b2737",
      R: "#8f3448",
      w: "#3b281e",
      g: "#e5a93c",
    },
    rows: [
      "oooooooooooooooo",
      "oRRRRRRRRRRRRRRo",
      "orrrrrrrrrrrrrro",
      "oRRRRRRRRRRRRRRo",
      "orrrrrrrrrrrrrro",
      "oooooooooooooooo",
      "owwwwwwwwwwwwwwo",
      "owwwggggggggwwwo",
      "owwwgwwwwwwgwwwo",
      "owwwggggggggwwwo",
      "owwwwwwwwwwwwwwo",
      "owwwwwwwwwwwwwwo",
      "owwwwwoooowwwwwo",
      "owwwwwoooowwwwwo",
      "owwwwwoooowwwwwo",
      "oooooooooooooooo",
    ],
  },
  "tile-forest-ground": {
    width: 16,
    height: 16,
    palette: {
      a: "#131c18",
      b: "#1b2822",
      c: "#24362d",
      d: "#2f473a",
    },
    rows: [
      "aaaaaaaaaaaaaaaa",
      "abaaabaaaaabaaaa",
      "aaacaaaaabaaacaa",
      "aaaaaaaabaaaaaaa",
      "abaaadaaaaaaabaa",
      "aaaaaaaacaabaaaa",
      "aaabaaaaaaaaadaa",
      "acaaaaabaaaaaaaa",
      "aaaaabaaaaacaaaa",
      "abaaaaaaabaaaaaa",
      "aaadaaaaaaaaabaa",
      "aaaaaaacaaaaaaaa",
      "aaabaaaaaaadaaaa",
      "aaaaaabaaaaaabaa",
      "acaaaaaaabaaaaaa",
      "aaaaaaaaaaaaaaaa",
    ],
  },
  "tile-forest-tree": {
    width: 16,
    height: 16,
    palette: {
      o: "#070c0a",
      d: "#143326",
      g: "#1f4d38",
      G: "#2d6a4f",
      b: "#3b281e",
    },
    rows: [
      ".....oooooo.....",
      "...oogGGGGgoo...",
      "..ogGGGggGGGgo..",
      ".ogGGggggggGGgo.",
      ".ogggggddgggggo.",
      "oggggddddddggggo",
      "oggddddddddddggo",
      "ogddddddddddddgo",
      "oddddddddddddddo",
      ".oddddddddddddo.",
      "..oooooddooooo..",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      ".....obbbbo.....",
      ".....oooooo.....",
    ],
  },
  "tile-water-stream": {
    width: 16,
    height: 16,
    palette: {
      d: "#0c4a6e",
      b: "#0284c7",
      c: "#38bdf8",
      w: "#bae6fd",
    },
    rows: [
      "dbbbbbbbbbbbbbbd",
      "bbccbbbbbbccbbbb",
      "bwwwwbbbbwwwwbbb",
      "bbbbbbbbbbbbbbbb",
      "bbbccbbbbbbbccbb",
      "bbwwwwbbbbbwwwwb",
      "bbbbbbbbbbbbbbbb",
      "dbbbbbccbbbbbbbd",
      "bbbbbwwwwbbbbbbb",
      "bbbbbbbbbbbbccbb",
      "bccbbbbbbbbwwwwb",
      "bwwwbbbbbbbbbbbb",
      "bbbbbbbccbbbbbbb",
      "bbbbbbwwwwbbbbbb",
      "bbbbbbbbbbbbccbb",
      "dbbbbbbbbbbbbbbd",
    ],
  },
  "tile-temple-floor": {
    width: 16,
    height: 16,
    palette: {
      o: "#13111c",
      s: "#231f33",
      S: "#2e2945",
      p: "#4c1d95",
    },
    rows: [
      "oooooooooooooooo",
      "oSSSSSSooSSSSSSo",
      "oSssssSooSssssSo",
      "oSsppsSooSssssSo",
      "oSssssSooSssssSo",
      "oooooooooooooooo",
      "oSSSoSSSSSSSoSSo",
      "oSsSoSsssssSoSsS",
      "oSSSoSsspssSoSSo",
      "ooooosssssssoooo",
      "oooooooooooooooo",
      "oSSSSSSooSSSSSSo",
      "oSssssSooSssssSo",
      "oSssssSooSsppsSo",
      "oSssssSooSssssSo",
      "oooooooooooooooo",
    ],
  },
  "tile-temple-wall": {
    width: 16,
    height: 16,
    palette: {
      o: "#09080f",
      d: "#1d182b",
      s: "#312947",
      p: "#7e22ce",
    },
    rows: [
      "oooooooooooooooo",
      "osssssssssssssso",
      "osddddddddddddso",
      "osdppddddddppdso",
      "osddddddddddddso",
      "oooooooooooooooo",
      "ossssssoosssssso",
      "osddddsoosddddso",
      "osdppdsoosdppdso",
      "osddddsoosddddso",
      "oooooooooooooooo",
      "osssssssssssssso",
      "osddddddddddddso",
      "osdppddddddppdso",
      "osddddddddddddso",
      "oooooooooooooooo",
    ],
  },

  // ========================
  // INTERACTIVE OBJECTS
  // ========================
  "object-luna-cat": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      w: "#f1f5f9",
      W: "#cbd5e1",
      e: "#f59e0b",
      p: "#fda4af",
      s: "#22c55e", // slime stain on back (MQ1 clue!)
      S: "#4ade80",
    },
    rows: [
      "................",
      "...oo......oo...",
      "..owwo....owwo..",
      "..owpwoooowpwo..",
      "..owwwwwwwwwwo..",
      "..owwewwwwewwo..",
      "..owwwwppwwwwo..",
      "...oowwwwwwoo...",
      "....owwSSwwo....",
      "...owwwsswwwwo..",
      "...owwsssswwwo..",
      "...owwwwwwwwwo..",
      "....owwoowwoo...",
      "....owwoowwoo...",
      "....oooo.oooo...",
      "................",
    ],
  },
  "object-torch-red": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      r: "#dc2626",
      f: "#ff8552",
      y: "#fde047",
      w: "#fef9c3",
      b: "#5c3d2e",
      s: "#64748b",
    },
    rows: [
      ".......oo.......",
      "......ofyo......",
      ".....ofywo......",
      "....orfywfo.....",
      "....orfyyfo.....",
      ".....orffo......",
      ".....oosso......",
      ".....osssso.....",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      ".....osssso.....",
      ".....oooooo.....",
      "................",
    ],
  },
  "object-torch-purple": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      d: "#6b21a8",
      p: "#a855f7",
      P: "#d8b4fe",
      w: "#faf5ff",
      b: "#312e81",
      s: "#475569",
    },
    rows: [
      ".......oo.......",
      "......opPo......",
      ".....opPwo......",
      "....odpPwpo.....",
      "....odpPPpo.....",
      ".....odppo......",
      ".....oosso......",
      ".....osssso.....",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      "......obbo......",
      ".....osssso.....",
      ".....oooooo.....",
      "................",
    ],
  },
  "object-sacred-spring": {
    width: 24,
    height: 24,
    palette: {
      o: "#082f49",
      s: "#64748b",
      S: "#cbd5e1",
      d: "#0369a1",
      b: "#0ea5e9",
      c: "#4cc9f0",
      w: "#e0f2fe",
    },
    rows: [
      "........................",
      ".......oooooooooo.......",
      ".....ooSSSSSSSSSSoo.....",
      "....oSSssssssssssSSo....",
      "...oSsddddddddddddsSo...",
      "..oSsddbbbbbbbbbbddsSo..",
      "..oSdbbbccccccccbbbSSo..",
      ".oSsdbbccwwwwwwccbbdsSo.",
      ".oSdbbccwwwwwwwwccbbdSo.",
      ".oSdbbcwwccccccwwcbbdSo.",
      ".oSdbbcwccccccccwcbbdSo.",
      ".oSdbbcwwccccccwwcbbdSo.",
      ".oSdbbccwwwwwwwwccbbdSo.",
      ".oSsdbbccwwwwwwccbbdsSo.",
      "..oSdbbbccccccccbbbSSo..",
      "..oSsddbbbbbbbbbbddsSo..",
      "...oSsddddddddddddsSo...",
      "....oSSssssssssssSSo....",
      ".....ooSSSSSSSSSSoo.....",
      ".......oooooooooo.......",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "object-herb-node": {
    width: 16,
    height: 16,
    palette: {
      o: "#052e16",
      d: "#166534",
      g: "#4ade80",
      G: "#86efac",
      y: "#bef264",
    },
    rows: [
      "................",
      "......oooo......",
      "....oogGGgoo....",
      "...ogGyyyyGgo...",
      "..ogGyyddyyGgo..",
      "..oggddddddggo..",
      "...ooddddddoo...",
      "....ogGGGGgo....",
      "...ogGddddGgo...",
      "..oggddddddggo..",
      "...ooddddddoo...",
      "......oooo......",
      "................",
      "................",
      "................",
      "................",
    ],
  },
  "object-ironwood-node": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      b: "#5c3d2e",
      B: "#85583f",
      s: "#94a3b8",
    },
    rows: [
      "................",
      "................",
      "....oooooooo....",
      "...oBBBBBBBBo...",
      "..oBssBbbbbBBo..",
      "..oBssBbbbbBBo..",
      "..oBBBbbbbbbBo..",
      "..obbbbbbbbbbo..",
      "...oooooooooo...",
      "....obbbbbbo....",
      "....obssssbo....",
      "....obbbbbbo....",
      ".....oooooo.....",
      "................",
      "................",
      "................",
    ],
  },
  "object-guard-post-ruin": {
    width: 24,
    height: 24,
    palette: {
      o: "#0b0c14",
      w: "#5c3d2e",
      W: "#85583f",
      s: "#475569",
      S: "#94a3b8",
      p: "#7e22ce",
    },
    rows: [
      "........................",
      "........................",
      "....oooo........oooo....",
      "...oSSSSo......oWwwwo...",
      "...oSssSo......oWwwwo...",
      "....oooo........oooo....",
      "..ooooooo......ooooooo..",
      ".oWWWWWWWo....oSSSSSSSo.",
      ".oWwwwwwWo....oSsssssSo.",
      ".oWwwwwwWooooooSspppsSo.",
      "..oWwwwwWWWWWWWSsssssSo.",
      "...oWwwwwwwwwwwSsssssSo.",
      "...oSSssssssSSSSsssssSo.",
      "..oSssppppppSSssssssSSo.",
      "..oSssssssssSSssssssSo..",
      "...ooooooooo..ooooooo...",
      "......oWwwwo....oWwo....",
      "......ooooo......oo.....",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
    ],
  },
  "object-portal": {
    width: 16,
    height: 16,
    palette: {
      o: "#0b0c14",
      b: "#1d4ed8",
      c: "#4cc9f0",
      w: "#e0f2fe",
      g: "#e5a93c",
    },
    rows: [
      ".....oooooo.....",
      "...ooggbbggoo...",
      "..ogbbccccbbgo..",
      ".ogbcwwwwwwcbgo.",
      ".obcwwwwwwwwcbo.",
      "obcwwccccccwwcbo",
      "obcwccccccccwcbo",
      "obcwccwwwwccwcbo",
      "obcwccwwwwccwcbo",
      "obcwccccccccwcbo",
      "obcwwccccccwwcbo",
      ".obcwwwwwwwwcbo.",
      ".ogbcwwwwwwcbgo.",
      "..ogbbccccbbgo..",
      "...ooggbbggoo...",
      ".....oooooo.....",
    ],
  },
  "object-coin": {
    width: 16,
    height: 16,
    palette: {
      o: "#451a03",
      d: "#b45309",
      g: "#e5a93c",
      y: "#fde047",
      w: "#fef9c3",
    },
    rows: [
      "................",
      ".....oooooo.....",
      "...ooggggggoo...",
      "..oggyyyyyyggo..",
      ".ogyywwwwwwyygo.",
      ".ogywyyyyyywygo.",
      ".ogywyddddywygo.",
      ".ogywyddddywygo.",
      ".ogywyddddywygo.",
      ".ogywyddddywygo.",
      ".ogywyyyyyywygo.",
      ".ogyyyyyyyyyygo.",
      "..oggddddddggo..",
      "...ooddddddoo...",
      ".....oooooo.....",
      "................",
    ],
  },
};
