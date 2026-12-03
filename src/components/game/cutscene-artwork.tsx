import type { CutsceneSlide } from "@/lib/game/cutscene-slides";

export interface CutsceneArtworkProps {
  slide: CutsceneSlide;
}

const TWELVE_STARS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
  return {
    index,
    cx: 400 + Math.cos(angle) * 108,
    cy: 165 + Math.sin(angle) * 108,
  };
});

/**
 * Renders Dark Fantasy layered SVG artwork for each of the 6 Intro Cutscene slides.
 * Supports external PNG override when `slide.useExternalImage` is enabled.
 */
export function CutsceneArtwork({ slide }: CutsceneArtworkProps) {
  if (slide.useExternalImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={slide.externalImagePath}
        alt={slide.title}
        className="pixel-art h-full w-full object-cover"
      />
    );
  }

  return (
    <svg
      viewBox="0 0 800 380"
      role="img"
      aria-label={slide.title}
      className="h-full w-full select-none"
    >
      <title>{slide.title}</title>
      <defs>
        <linearGradient id="bg-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090a14" />
          <stop offset="100%" stopColor="#161829" />
        </linearGradient>
        <radialGradient id="glow-gold" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#e5a93c" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#e5a93c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="glow-phantom" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#c792ff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#c792ff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="380" fill="url(#bg-night)" />

      {slide.artworkKey === "pantheon-dawn" && (
        <g>
          <circle cx="400" cy="165" r="180" fill="url(#glow-gold)" />
          <circle
            cx="400"
            cy="165"
            r="108"
            fill="none"
            stroke="#e5a93c"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          {TWELVE_STARS.map((star) => (
            <g key={star.index}>
              <circle cx={star.cx} cy={star.cy} r="10" fill="#e5a93c" fillOpacity="0.25" />
              <circle cx={star.cx} cy={star.cy} r="4.5" fill="#f8d884" />
            </g>
          ))}
          <polygon points="400,118 424,165 400,212 376,165" fill="#e5a93c" fillOpacity="0.8" />
          <path d="M0 320 L180 250 L310 295 L420 235 L580 290 L710 245 L800 300 L800 380 L0 380 Z" fill="#0d0f1b" />
        </g>
      )}

      {slide.artworkKey === "betrayal-war" && (
        <g>
          <rect x="0" y="0" width="400" height="380" fill="#17131a" fillOpacity="0.7" />
          <rect x="400" y="0" width="400" height="380" fill="#1b1027" fillOpacity="0.7" />
          <path d="M398 15 L415 110 L385 190 L422 275 L395 365" fill="none" stroke="#ff8f8f" strokeWidth="4" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle
              key={`good-${i}`}
              cx={110 + (i % 3) * 75}
              cy={105 + Math.floor(i / 3) * 85}
              r="11"
              fill="#e5a93c"
            />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <polygon
              key={`evil-${i}`}
              points={`${515 + (i % 3) * 75},${92 + Math.floor(i / 3) * 85} ${527 + (i % 3) * 75},${114 + Math.floor(i / 3) * 85} ${503 + (i % 3) * 75},${114 + Math.floor(i / 3) * 85}`}
              fill="#c792ff"
            />
          ))}
          <path d="M0 325 L260 285 L400 335 L560 280 L800 325 L800 380 L0 380 Z" fill="#090a12" />
        </g>
      )}

      {slide.artworkKey === "dark-pathway" && (
        <g>
          <circle cx="400" cy="190" r="190" fill="url(#glow-phantom)" />
          <polygon points="365,310 385,115 415,115 435,310" fill="#1d1830" stroke="#c792ff" strokeOpacity="0.5" strokeWidth="2" />
          <path d="M398 110 C385 88, 415 72, 400 45 C425 70, 422 95, 398 110 Z" fill="#c792ff" />
          <path d="M400 305 Q290 280 180 320 T40 300" fill="none" stroke="#c792ff" strokeWidth="4" strokeOpacity="0.65" />
          <path d="M400 305 Q510 275 620 320 T770 295" fill="none" stroke="#c792ff" strokeWidth="4" strokeOpacity="0.65" />
          {[90, 165, 625, 705].map((x) => (
            <polygon key={x} points={`${x},320 ${x + 28},195 ${x + 56},320`} fill="#0e111d" />
          ))}
          <rect x="0" y="315" width="800" height="65" fill="#090a11" />
        </g>
      )}

      {slide.artworkKey === "shivering-candle" && (
        <g>
          <circle cx="400" cy="215" r="170" fill="url(#glow-gold)" />
          {[95, 195, 290, 520, 610, 710].map((x, idx) => (
            <circle key={x} cx={x} cy={55 + (idx % 3) * 24} r="2" fill="#f3efe6" fillOpacity="0.7" />
          ))}
          <rect x="210" y="210" width="95" height="90" fill="#1b1f33" stroke="#e5a93c" strokeOpacity="0.3" />
          <polygon points="200,210 257,165 315,210" fill="#2c2420" />
          <rect x="242" y="248" width="24" height="24" fill="#e5a93c" fillOpacity="0.85" />
          <rect x="355" y="165" width="90" height="135" fill="#20253c" stroke="#e5a93c" strokeOpacity="0.45" />
          <polygon points="344,165 400,115 456,165" fill="#3b2820" />
          <rect x="385" y="205" width="30" height="32" fill="#ff8552" fillOpacity="0.9" />
          <rect x="495" y="220" width="95" height="80" fill="#1b1f33" stroke="#e5a93c" strokeOpacity="0.3" />
          <polygon points="485,220 542,175 600,220" fill="#2c2420" />
          <rect x="528" y="248" width="22" height="22" fill="#e5a93c" fillOpacity="0.8" />
          <rect x="0" y="300" width="800" height="80" fill="#0c0e17" />
          <path d="M80 300 L720 300" stroke="#e5a93c" strokeOpacity="0.3" strokeWidth="3" />
        </g>
      )}

      {slide.artworkKey === "pathway-sparks" && (
        <g>
          <g>
            <circle cx="230" cy="160" r="56" fill="#ff8552" fillOpacity="0.2" />
            <circle cx="230" cy="160" r="24" fill="#ff8552" />
            <text x="230" y="238" textAnchor="middle" fill="#ff8552" fontSize="15" fontWeight="bold">
              FLAMUS
            </text>
          </g>
          <g>
            <circle cx="400" cy="135" r="56" fill="#4cc9f0" fillOpacity="0.2" />
            <circle cx="400" cy="135" r="24" fill="#4cc9f0" />
            <text x="400" y="213" textAnchor="middle" fill="#4cc9f0" fontSize="15" fontWeight="bold">
              AQUAMUS
            </text>
          </g>
          <g>
            <circle cx="570" cy="160" r="56" fill="#4ade80" fillOpacity="0.2" />
            <circle cx="570" cy="160" r="24" fill="#4ade80" />
            <text x="570" y="238" textAnchor="middle" fill="#4ade80" fontSize="15" fontWeight="bold">
              BLOOMUS
            </text>
          </g>
          <circle cx="400" cy="290" r="18" fill="#e5a93c" fillOpacity="0.65" />
          <path d="M365 350 C365 315, 435 315, 435 350 Z" fill="#1c2136" />
          <rect x="0" y="340" width="800" height="40" fill="#090a12" />
        </g>
      )}

      {slide.artworkKey === "awakening-destiny" && (
        <g>
          <circle cx="400" cy="175" r="185" fill="url(#glow-gold)" />
          <rect x="310" y="265" width="180" height="55" rx="6" fill="#1d2236" stroke="#e5a93c" strokeOpacity="0.4" />
          {/* Stylized pixel-inspired sword */}
          <rect x="394" y="105" width="12" height="125" fill="#d8dde9" />
          <polygon points="394,105 400,82 406,105" fill="#f3efe6" />
          <rect x="372" y="224" width="56" height="10" rx="2" fill="#e5a93c" />
          <rect x="395" y="234" width="10" height="30" fill="#6b4423" />
          <circle cx="400" cy="264" r="7" fill="#e5a93c" />
          <rect x="0" y="320" width="800" height="60" fill="#090a12" />
        </g>
      )}
    </svg>
  );
}
