import * as React from 'react';

/**
 * Tactile 3D-shaded AI companion characters inspired by Strawberry's mascot row,
 * rendered as crisp inline SVGs in Reroute's palette.
 */
export function HeroCompanionsArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none mx-auto -mb-3 flex max-w-[920px] items-end justify-between px-4 sm:px-10"
    >
      {/* Left pair: Cyan Analyst + Amber Router */}
      <div className="flex items-end gap-2 sm:gap-4">
        <CompanionFigure primary="#00bbcb" secondary="#006772" accent="#eeffff" glasses />
        <CompanionFigure primary="#eaa700" secondary="#7a4200" accent="#fff7e0" headset />
      </div>

      {/* Right pair: Slate Auditor + Coral Guard */}
      <div className="flex items-end gap-2 sm:gap-4">
        <CompanionFigure primary="#3a3b3c" secondary="#151515" accent="#f5f5f5" />
        <CompanionFigure primary="#f34a60" secondary="#8e0b29" accent="#ffeeee" visor />
      </div>
    </div>
  );
}

export function CompanionFigure({
  primary,
  secondary,
  accent,
  glasses = false,
  headset = false,
  visor = false,
  className = 'h-20 w-16 sm:h-24 sm:w-20',
}: {
  primary: string;
  secondary: string;
  accent: string;
  glasses?: boolean;
  headset?: boolean;
  visor?: boolean;
  className?: string;
}) {
  const gradId = React.useId();
  return (
    <svg viewBox="0 0 80 96" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${gradId}-head`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={accent} />
          <stop offset="45%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </radialGradient>
        <linearGradient id={`${gradId}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="40" cy="91" rx="22" ry="4" fill="#151515" fillOpacity="0.08" />

      <path d="M24 59Q14 61 12 73" stroke={primary} strokeWidth="7" strokeLinecap="round" />
      <path className="companion-arm-right" d="M56 59Q66 61 68 73" stroke={primary} strokeWidth="7" strokeLinecap="round" />

      {/* Torso */}
      <path
        d="M22 64C22 55 30 50 40 50C50 50 58 55 58 64V84C58 87.3 55.3 90 52 90H28C24.7 90 22 87.3 22 84V64Z"
        fill={`url(#${gradId}-body)`}
      />
      {/* Chest badge */}
      <rect x="33" y="64" width="14" height="8" rx="4" fill="#ffffff" fillOpacity="0.28" />

      {/* Headset band */}
      {headset && (
        <path
          d="M15 34C15 19 26 9 40 9C54 9 65 19 65 34"
          stroke={secondary}
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}

      {/* Head */}
      <rect
        x="17"
        y="12"
        width="46"
        height="40"
        rx="20"
        fill={`url(#${gradId}-head)`}
      />
      {/* Hair / cap ridge */}
      <path
        d="M22 20C25 13 33 10 42 10C51 10 57 14 60 20C54 17 46 16 39 17C32 18 26 19 22 20Z"
        fill={secondary}
        fillOpacity="0.45"
      />

      {/* Eyes move only inside the scoped interactive landing scene. */}
      <g className="companion-eyes">
      <circle cx="32" cy="33" r="3" fill="#151515" />
      <circle cx="48" cy="33" r="3" fill="#151515" />
      <circle cx="31" cy="32" r="1" fill="#ffffff" />
      <circle cx="47" cy="32" r="1" fill="#ffffff" />

      </g>

      {/* Smile */}
      <path
        d="M35 41C37.5 43.2 42.5 43.2 45 41"
        stroke="#151515"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Glasses */}
      {glasses && (
        <g stroke="#151515" strokeWidth="1.8">
          <rect x="25" y="27" width="13" height="11" rx="4" fill="#ffffff" fillOpacity="0.2" />
          <rect x="42" y="27" width="13" height="11" rx="4" fill="#ffffff" fillOpacity="0.2" />
          <line x1="38" y1="32" x2="42" y2="32" />
        </g>
      )}

      {/* Visor */}
      {visor && (
        <rect
          x="23"
          y="27"
          width="34"
          height="11"
          rx="5.5"
          fill="#151515"
          fillOpacity="0.22"
          stroke="#151515"
          strokeWidth="1.5"
        />
      )}

      {/* Headset earcups */}
      {headset && (
        <>
          <rect x="12" y="27" width="6" height="14" rx="3" fill={secondary} />
          <rect x="62" y="27" width="6" height="14" rx="3" fill={secondary} />
        </>
      )}
    </svg>
  );
}

export function IsometricRouteStackArt() {
  return (
    <svg viewBox="0 0 260 140" fill="none" className="h-36 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="iso-card-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dff6f9" />
        </linearGradient>
      </defs>
      {/* Stacked isometric route cards */}
      {[0, 1, 2, 3].map((idx) => {
        const x = 34 + idx * 34;
        const y = 38 - idx * 6;
        return (
          <g key={idx} transform={`translate(${x}, ${y}) skewY(-12)`}>
            <rect
              x="0"
              y="0"
              width="78"
              height="64"
              rx="10"
              fill="url(#iso-card-grad)"
              stroke="#b7eef2"
              strokeWidth="1.5"
            />
            <rect x="10" y="14" width="38" height="6" rx="3" fill="#00bbcb" fillOpacity={0.25 + idx * 0.2} />
            <rect x="10" y="26" width="54" height="5" rx="2.5" fill="#151515" fillOpacity="0.12" />
            <rect x="10" y="36" width="40" height="5" rx="2.5" fill="#151515" fillOpacity="0.08" />
          </g>
        );
      })}
    </svg>
  );
}

export function FaqAnalystArt() {
  return (
    <div className="flex items-end gap-3 pt-4" aria-hidden="true">
      <CompanionFigure
        primary="#00bbcb"
        secondary="#006772"
        accent="#eeffff"
        glasses
        className="h-24 w-20"
      />
      <div className="mb-3 rounded-2xl rounded-bl-xs border border-[#e5e2dc] bg-[#faf8f5] px-3.5 py-2 text-[12px] text-[#3a3b3c] shadow-xs">
        Policy verified · 6/6 evals passing
      </div>
    </div>
  );
}
