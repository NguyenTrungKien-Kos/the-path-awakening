import {
  type CutsceneSlide,
  isCutsceneArtworkKey,
} from "@/lib/game/cutscene-slides";

export interface CutsceneArtworkProps {
  slide: CutsceneSlide;
}

const TWELVE_STARS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
  return {
    index,
    cx: Math.round(480 + Math.cos(angle) * 116),
    cy: Math.round(170 + Math.sin(angle) * 116),
  };
});

/**
 * Renders full-bleed pixel-fantasy SVG backgrounds for each cutscene slide.
 * Automatically swaps when `slide` changes, and supports PNG overrides via `useExternalImage`.
 */
export function CutsceneArtwork({ slide }: CutsceneArtworkProps) {
  if (slide.useExternalImage && slide.externalImagePath) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={slide.externalImagePath}
        alt={slide.title}
        data-artwork-key={slide.artworkKey}
        className="pixel-art h-full w-full object-cover"
      />
    );
  }

  const effectiveArtworkKey = isCutsceneArtworkKey(slide.artworkKey)
    ? slide.artworkKey
    : "pantheon-dawn";

  return (
    <svg
      viewBox="0 0 960 540"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={slide.title}
      data-artwork-key={effectiveArtworkKey}
      shapeRendering="crispEdges"
      className="pixel-art h-full w-full select-none"
    >
      <title>{slide.title}</title>
      <defs>
        <linearGradient id="sky-pantheon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#080a18" />
          <stop offset="65%" stopColor="#161b36" />
          <stop offset="100%" stopColor="#26233a" />
        </linearGradient>
        <linearGradient id="sky-betrayal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#191220" />
          <stop offset="50%" stopColor="#2b1224" />
          <stop offset="100%" stopColor="#120b1a" />
        </linearGradient>
        <linearGradient id="sky-dark-pathway" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090713" />
          <stop offset="60%" stopColor="#1d1130" />
          <stop offset="100%" stopColor="#0f0b1c" />
        </linearGradient>
        <linearGradient id="sky-candle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a0e1d" />
          <stop offset="70%" stopColor="#1b2038" />
          <stop offset="100%" stopColor="#2a1d18" />
        </linearGradient>
        <linearGradient id="sky-sparks" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070a15" />
          <stop offset="70%" stopColor="#12182d" />
          <stop offset="100%" stopColor="#0a0c16" />
        </linearGradient>
        <linearGradient id="sky-awakening" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0c0f1e" />
          <stop offset="60%" stopColor="#211d29" />
          <stop offset="100%" stopColor="#141118" />
        </linearGradient>
      </defs>

      {effectiveArtworkKey === "pantheon-dawn" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-pantheon)" />
          {/* Pixel stars */}
          {[
            [90, 52],
            [170, 96],
            [256, 44],
            [330, 82],
            [635, 68],
            [725, 42],
            [820, 96],
            [880, 56],
            [120, 180],
            [840, 175],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="6"
              height="6"
              fill="#f8e3a1"
              fillOpacity="0.75"
            />
          ))}
          {/* Golden celestial halo (pixel stepped rings) */}
          <circle
            cx="480"
            cy="170"
            r="142"
            fill="#e5a93c"
            fillOpacity="0.09"
          />
          <circle
            cx="480"
            cy="170"
            r="116"
            fill="none"
            stroke="#e5a93c"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeDasharray="10 8"
          />
          {TWELVE_STARS.map((star) => (
            <g key={star.index}>
              <rect
                x={star.cx - 8}
                y={star.cy - 8}
                width="16"
                height="16"
                fill="#e5a93c"
                fillOpacity="0.28"
              />
              <rect
                x={star.cx - 4}
                y={star.cy - 4}
                width="8"
                height="8"
                fill="#ffe599"
              />
            </g>
          ))}
          {/* Central radiant crystal */}
          <polygon
            points="480,104 516,170 480,236 444,170"
            fill="#e5a93c"
          />
          <polygon
            points="480,120 502,170 480,220 458,170"
            fill="#fff0b8"
          />
          {/* Distant pixel temple silhouette & mountains */}
          <rect x="0" y="340" width="960" height="200" fill="#101325" />
          <rect x="350" y="290" width="260" height="60" fill="#1b203b" />
          {[370, 415, 470, 525, 570].map((px) => (
            <rect key={px} x={px} y="250" width="20" height="90" fill="#252c4d" />
          ))}
          <polygon points="340,254 480,210 620,254" fill="#2d345c" />
          <rect x="0" y="368" width="960" height="172" fill="#090b15" />
        </g>
      )}

      {effectiveArtworkKey === "betrayal-war" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-betrayal)" />
          {/* Split heaven glow */}
          <rect x="0" y="0" width="460" height="380" fill="#e5a93c" fillOpacity="0.06" />
          <rect x="500" y="0" width="460" height="380" fill="#c792ff" fillOpacity="0.09" />
          {/* Jagged pixel lightning rift */}
          <rect x="472" y="0" width="16" height="84" fill="#ff9e9e" />
          <rect x="452" y="84" width="28" height="72" fill="#ff6b6b" />
          <rect x="480" y="156" width="24" height="80" fill="#ff9e9e" />
          <rect x="448" y="236" width="32" height="76" fill="#ff6b6b" />
          <rect x="476" y="312" width="18" height="80" fill="#ff9e9e" />
          {/* 6 Radiant Stars vs 6 Fallen Shards */}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={`light-${i}`}>
              <rect
                x={110 + (i % 3) * 100}
                y={85 + Math.floor(i / 3) * 95}
                width="26"
                height="26"
                fill="#e5a93c"
                fillOpacity="0.28"
              />
              <rect
                x={116 + (i % 3) * 100}
                y={91 + Math.floor(i / 3) * 95}
                width="14"
                height="14"
                fill="#ffd875"
              />
            </g>
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={`dark-${i}`}>
              <polygon
                points={`${615 + (i % 3) * 100},${75 + Math.floor(i / 3) * 95} ${632 + (i % 3) * 100},${105 + Math.floor(i / 3) * 95} ${598 + (i % 3) * 100},${105 + Math.floor(i / 3) * 95}`}
                fill="#c792ff"
              />
            </g>
          ))}
          {/* Shattered ruins */}
          <rect x="0" y="356" width="960" height="184" fill="#0d0a13" />
          <rect x="140" y="290" width="44" height="70" fill="#201929" />
          <rect x="760" y="280" width="52" height="80" fill="#22152e" />
          <rect x="290" y="325" width="90" height="36" fill="#181220" />
          <rect x="570" y="320" width="110" height="40" fill="#181220" />
        </g>
      )}

      {effectiveArtworkKey === "dark-pathway" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-dark-pathway)" />
          <circle cx="480" cy="195" r="190" fill="#c792ff" fillOpacity="0.14" />
          {/* Ancient corrupted obelisk & violet flame */}
          <rect x="444" y="130" width="72" height="220" fill="#1e1733" />
          <rect x="454" y="140" width="52" height="200" fill="#2a1f47" />
          <rect x="468" y="88" width="24" height="36" fill="#c792ff" />
          <rect x="474" y="64" width="12" height="24" fill="#f0d9ff" />
          {/* Violet corruption veins across forest floor */}
          <rect x="120" y="346" width="720" height="10" fill="#9d5cff" fillOpacity="0.65" />
          <rect x="220" y="330" width="120" height="8" fill="#c792ff" fillOpacity="0.5" />
          <rect x="610" y="332" width="140" height="8" fill="#c792ff" fillOpacity="0.5" />
          {/* Pixel dark pine trees */}
          {[70, 160, 260, 640, 740, 830].map((x, idx) => (
            <g key={x}>
              <rect x={x + 22} y="300" width="14" height="55" fill="#100d1b" />
              <polygon
                points={`${x},305 ${x + 29},${185 + (idx % 2) * 20} ${x + 58},305`}
                fill="#141126"
              />
              <polygon
                points={`${x + 6},255 ${x + 29},${155 + (idx % 2) * 20} ${x + 52},255`}
                fill="#1b1633"
              />
            </g>
          ))}
          {/* Glowing goblin/wolf eyes in the dark */}
          <rect x="210" y="316" width="6" height="6" fill="#ff6b6b" />
          <rect x="222" y="316" width="6" height="6" fill="#ff6b6b" />
          <rect x="712" y="314" width="6" height="6" fill="#a3ff7a" />
          <rect x="724" y="314" width="6" height="6" fill="#a3ff7a" />
          <rect x="0" y="352" width="960" height="188" fill="#090710" />
        </g>
      )}

      {effectiveArtworkKey === "shivering-candle" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-candle)" />
          <circle cx="480" cy="240" r="190" fill="#e5a93c" fillOpacity="0.14" />
          {/* Moon & night stars */}
          <rect x="130" y="56" width="44" height="44" fill="#f5e6ba" />
          <rect x="148" y="56" width="26" height="26" fill="#0a0e1d" />
          {[280, 390, 610, 740, 840].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={54 + (i % 3) * 28}
              width="6"
              height="6"
              fill="#f3efe6"
              fillOpacity="0.7"
            />
          ))}
          {/* Pixel cottages of Shivering Candle */}
          {/* Left cottage */}
          <rect x="200" y="236" width="128" height="114" fill="#232942" />
          <polygon points="184,236 264,174 344,236" fill="#4f3324" />
          <rect x="246" y="274" width="36" height="34" fill="#f7b94a" />
          {/* Center Elder Hall */}
          <rect x="396" y="182" width="168" height="168" fill="#2a304d" />
          <polygon points="378,182 480,112 582,182" fill="#633c26" />
          <rect x="456" y="234" width="48" height="48" fill="#ff8f4d" />
          <rect x="466" y="294" width="28" height="56" fill="#4d321c" />
          {/* Right cottage */}
          <rect x="632" y="246" width="128" height="104" fill="#232942" />
          <polygon points="616,246 696,186 776,246" fill="#4f3324" />
          <rect x="678" y="280" width="34" height="32" fill="#f7b94a" />
          {/* Wooden village palisade & warm lantern posts */}
          <rect x="110" y="308" width="60" height="42" fill="#3a2819" />
          <rect x="790" y="308" width="60" height="42" fill="#3a2819" />
          <rect x="358" y="284" width="10" height="66" fill="#4d341f" />
          <rect x="354" y="272" width="18" height="16" fill="#ffd266" />
          <rect x="592" y="284" width="10" height="66" fill="#4d341f" />
          <rect x="588" y="272" width="18" height="16" fill="#ffd266" />
          <rect x="0" y="350" width="960" height="190" fill="#11131e" />
        </g>
      )}

      {effectiveArtworkKey === "pathway-sparks" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-sparks)" />
          {/* Flamus Spark */}
          <circle cx="250" cy="175" r="78" fill="#ff8552" fillOpacity="0.18" />
          <rect x="226" y="151" width="48" height="48" fill="#ff8552" />
          <rect x="236" y="161" width="28" height="28" fill="#ffd1a8" />
          <text
            x="250"
            y="264"
            textAnchor="middle"
            fill="#ff9e73"
            fontSize="20"
            fontWeight="700"
            letterSpacing="3"
          >
            FLAMUS
          </text>

          {/* Aquamus Spark */}
          <circle cx="480" cy="135" r="78" fill="#4cc9f0" fillOpacity="0.18" />
          <rect x="456" y="111" width="48" height="48" fill="#4cc9f0" />
          <rect x="466" y="121" width="28" height="28" fill="#c7f2ff" />
          <text
            x="480"
            y="224"
            textAnchor="middle"
            fill="#7ce0ff"
            fontSize="20"
            fontWeight="700"
            letterSpacing="3"
          >
            AQUAMUS
          </text>

          {/* Bloomus Spark */}
          <circle cx="710" cy="175" r="78" fill="#4ade80" fillOpacity="0.18" />
          <rect x="686" y="151" width="48" height="48" fill="#4ade80" />
          <rect x="696" y="161" width="28" height="28" fill="#cbffdd" />
          <text
            x="710"
            y="264"
            textAnchor="middle"
            fill="#7ff2a8"
            fontSize="20"
            fontWeight="700"
            letterSpacing="3"
          >
            BLOOMUS
          </text>

          {/* Energy beams converging toward mortal silhouette */}
          <line
            x1="250"
            y1="199"
            x2="480"
            y2="335"
            stroke="#ff8552"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <line
            x1="480"
            y1="159"
            x2="480"
            y2="335"
            stroke="#4cc9f0"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <line
            x1="710"
            y1="199"
            x2="480"
            y2="335"
            stroke="#4ade80"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <rect x="456" y="315" width="48" height="48" fill="#e5a93c" fillOpacity="0.45" />
          <rect x="0" y="362" width="960" height="178" fill="#090b13" />
        </g>
      )}

      {effectiveArtworkKey === "awakening-destiny" && (
        <g>
          <rect width="960" height="540" fill="url(#sky-awakening)" />
          <circle cx="480" cy="195" r="190" fill="#e5a93c" fillOpacity="0.16" />
          {/* Ancient stone pedestal */}
          <rect x="360" y="292" width="240" height="64" fill="#23283d" />
          <rect x="380" y="280" width="200" height="16" fill="#363d5c" />
          {/* Pixel-fantasy Rusty Sword upright in stone */}
          <rect x="472" y="102" width="16" height="136" fill="#cbd5e1" />
          <rect x="476" y="84" width="8" height="18" fill="#f8fafc" />
          <rect x="444" y="232" width="72" height="14" fill="#d99b38" />
          <rect x="474" y="246" width="12" height="34" fill="#6b4423" />
          {/* Torch braziers flanking the village gate */}
          <rect x="260" y="244" width="28" height="110" fill="#25283a" />
          <rect x="264" y="216" width="20" height="24" fill="#ff8552" />
          <rect x="268" y="204" width="12" height="14" fill="#ffd97d" />
          <rect x="672" y="244" width="28" height="110" fill="#25283a" />
          <rect x="676" y="216" width="20" height="24" fill="#ff8552" />
          <rect x="680" y="204" width="12" height="14" fill="#ffd97d" />
          <rect x="0" y="352" width="960" height="188" fill="#0a0b12" />
        </g>
      )}
    </svg>
  );
}
