/* タロット22枚の細い線画シンボル（SVG）。色は currentColor に従う。 */

export default function KiriTarotGlyph({ index, className }: { index: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className ?? "kiri-tarot-art"}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {index === 0 && (
        <>
          <circle cx="84" cy="30" r="7" />
          <path d="M18 96c22-6 34-18 42-36 5-11 17-9 14 3-2 10-13 11-18 5" />
          <path d="M50 100l6-12 6 12" />
          <path d="M30 30v10M25 35h10" />
        </>
      )}
      {index === 1 && (
        <>
          <path d="M60 62c-9-14-25-14-25 0s16 14 25 0 25-14 25 0-16 14-25 0z" />
          <path d="M60 16v86" />
          <circle cx="60" cy="14" r="4" />
          <path d="M44 92h32" />
        </>
      )}
      {index === 2 && (
        <>
          <path d="M32 24v74M88 24v74" />
          <path d="M66 36a22 22 0 1 0 14 38 17 17 0 1 1-14-38z" />
          <circle cx="40" cy="60" r="1.6" />
          <circle cx="80" cy="60" r="1.6" />
        </>
      )}
      {index === 3 && (
        <>
          <path d="M30 48l8-18 10 12 12-20 12 20 10-12 8 18z" />
          <circle cx="60" cy="80" r="13" />
          <path d="M60 67v26M48 80h24" />
        </>
      )}
      {index === 4 && (
        <>
          <path d="M38 96V56h44v40" />
          <path d="M38 56c-8-8-4-18 6-16M82 56c8-8 4-18-6-16" />
          <path d="M60 62v26M50 76h20" />
          <path d="M30 96h60" />
        </>
      )}
      {index === 5 && (
        <>
          <path d="M34 96V60c0-20 52-20 52 0v36" />
          <circle cx="60" cy="52" r="3" />
          <circle cx="50" cy="72" r="2" />
          <circle cx="70" cy="72" r="2" />
          <path d="M60 72v18M52 96h16" />
        </>
      )}
      {index === 6 && (
        <>
          <circle cx="46" cy="66" r="17" />
          <circle cx="74" cy="66" r="17" />
          <path d="M60 20v8M56 24h8M60 28l-6 10h12z" />
        </>
      )}
      {index === 7 && (
        <>
          <path d="M32 58V42c0-12 56-12 56 0v16z" />
          <path d="M28 58h64v24H28z" />
          <circle cx="42" cy="90" r="5" />
          <circle cx="78" cy="90" r="5" />
          <path d="M60 58v24" />
        </>
      )}
      {index === 8 && (
        <>
          <path d="M60 40c-7-11-21-11-21 0s14 11 21 0 21-11 21 0-14 11-21 0z" />
          <path d="M32 78c14 12 42 12 56 0" />
          <path d="M46 74v9M60 76v9M74 74v9" />
        </>
      )}
      {index === 9 && (
        <>
          <path d="M38 22v78" />
          <path d="M76 46l11 13-11 13-11-13z" />
          <circle cx="76" cy="40" r="3.5" />
          <path d="M76 30v-6M92 60h6M54 60h4M84 36l5-5M68 36l-4-5" />
        </>
      )}
      {index === 10 && (
        <>
          <circle cx="60" cy="60" r="30" />
          <circle cx="60" cy="60" r="11" />
          <path d="M60 30v-10M60 90v10M30 60H20M90 60h10M39 39l-7-7M81 81l7 7M81 39l7-7M39 81l-7 7" />
        </>
      )}
      {index === 11 && (
        <>
          <path d="M60 18v78M46 96h28" />
          <path d="M26 36h68" />
          <path d="M26 36v16M94 36v16" />
          <path d="M15 60h22M15 60c3 8 19 8 22 0" />
          <path d="M83 60h22M83 60c3 8 19 8 22 0" />
        </>
      )}
      {index === 12 && (
        <>
          <path d="M34 20h52M60 20v20" />
          <circle cx="60" cy="48" r="7" />
          <path d="M60 55v24M60 79l-13 15M60 79l13 15M47 62h26" />
        </>
      )}
      {index === 13 && (
        <>
          <path d="M32 102L86 26" />
          <path d="M86 26c-18-2-36 4-42 20 12-7 26-10 38-8" />
          <circle cx="42" cy="82" r="3" />
          <circle cx="52" cy="90" r="1.6" />
        </>
      )}
      {index === 14 && (
        <>
          <path d="M28 40h24l-12 20zM68 40h24l-12 20z" />
          <path d="M40 60c8 10-2 20 8 30M80 60c-8 10 2 20-8 30" />
          <circle cx="60" cy="68" r="3" />
        </>
      )}
      {index === 15 && (
        <>
          <circle cx="60" cy="64" r="24" />
          <path d="M44 45c-9-8-6-17 5-15M76 45c9-8 6-17-5-15" />
          <circle cx="51" cy="60" r="1.8" />
          <circle cx="69" cy="60" r="1.8" />
          <path d="M52 76c5-4 11-4 16 0" />
          <circle cx="44" cy="98" r="5" />
          <circle cx="76" cy="98" r="5" />
          <path d="M49 98h22" />
        </>
      )}
      {index === 16 && (
        <>
          <path d="M44 98V54h32v44" />
          <path d="M44 54v-9h8v5h8v-5h8v5h8v-5h8v9z" />
          <path d="M62 16l-11 20h12l-9 18" />
          <path d="M36 98h48" />
        </>
      )}
      {index === 17 && (
        <>
          <path d="M60 20v80M20 60h80M32 32l56 56M88 32L32 88" />
          <circle cx="60" cy="60" r="6" />
        </>
      )}
      {index === 18 && (
        <>
          <path d="M62 34a24 24 0 1 0 16 42 19 19 0 1 1-16-42z" />
          <circle cx="86" cy="34" r="2" />
          <path d="M38 100h44" />
          <path d="M46 100v-12M70 100v-12" />
        </>
      )}
      {index === 19 && (
        <>
          <circle cx="60" cy="60" r="18" />
          <path d="M60 24v-10M60 96v10M24 60H14M96 60h10M35 35l-7-7M85 85l7 7M85 35l7-7M35 85l-7 7" />
        </>
      )}
      {index === 20 && (
        <>
          <path d="M30 88l48-48 14 14-48 48z" />
          <path d="M90 24c8 5 12 12 12 20M80 18c12 7 20 18 22 32" />
          <circle cx="34" cy="92" r="3" />
        </>
      )}
      {index === 21 && (
        <>
          <circle cx="60" cy="60" r="28" />
          <path d="M60 42c14 0 14 36 0 36s-14-36 0-36z" />
          <circle cx="26" cy="26" r="1.6" />
          <circle cx="94" cy="26" r="1.6" />
          <circle cx="26" cy="94" r="1.6" />
          <circle cx="94" cy="94" r="1.6" />
        </>
      )}
    </svg>
  );
}
