import React, { useId } from 'react';
import type { BotAvatarVariant, BotProfile } from '../data/bots';

interface BotAvatarProps {
  bot: Pick<BotProfile, 'name' | 'avatar'>;
  className?: string;
  dimmed?: boolean;
}

const INK = '#161D18';
const SW = 2.6;

/** Shared cartoon eyes helper */
function Eyes({
  lx = 41,
  rx = 59,
  y = 46,
  r = 3.1,
  mood = 'happy',
}: {
  lx?: number;
  rx?: number;
  y?: number;
  r?: number;
  mood?: 'happy' | 'focused' | 'wink' | 'cool' | 'wide';
}) {
  if (mood === 'cool') {
    return null;
  }
  return (
    <g>
      {mood === 'focused' ? (
        <>
          <line x1={lx - 5} y1={y - 8} x2={lx + 5} y2={y - 5.5} stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <line x1={rx + 5} y1={y - 8} x2={rx - 5} y2={y - 5.5} stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : mood === 'wide' ? (
        <>
          <path d={`M${lx - 4.5} ${y - 7.5} Q${lx} ${y - 11} ${lx + 4.5} ${y - 7.5}`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d={`M${rx - 4.5} ${y - 7.5} Q${rx} ${y - 11} ${rx + 4.5} ${y - 7.5}`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={`M${lx - 4.5} ${y - 7} Q${lx} ${y - 9.5} ${lx + 4.5} ${y - 7}`} fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <path d={`M${rx - 4.5} ${y - 7} Q${rx} ${y - 9.5} ${rx + 4.5} ${y - 7}`} fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
        </>
      )}

      {/* Left eye */}
      <circle cx={lx} cy={y} r={r} fill={INK} />
      <circle cx={lx - 1} cy={y - 1.1} r={r * 0.36} fill="#FFFFFF" />

      {/* Right eye */}
      {mood === 'wink' ? (
        <path d={`M${rx - 4} ${y} Q${rx} ${y - 4.5} ${rx + 4} ${y}`} fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      ) : (
        <>
          <circle cx={rx} cy={y} r={r} fill={INK} />
          <circle cx={rx - 1} cy={y - 1.1} r={r * 0.36} fill="#FFFFFF" />
        </>
      )}
    </g>
  );
}

/** Shared cartoon blush */
function Blush({ lx = 34, rx = 66, y = 52, color = '#FB7185' }: { lx?: number; rx?: number; y?: number; color?: string }) {
  return (
    <g opacity="0.45">
      <ellipse cx={lx} cy={y} rx="4.5" ry="2.8" fill={color} />
      <ellipse cx={rx} cy={y} rx="4.5" ry="2.8" fill={color} />
    </g>
  );
}

/** Shared base shoulders + head shape for human characters */
function HumanBase({
  skin,
  shirt,
  shirtAccent,
  neckY = 63,
  headCy = 46,
  headRx = 22,
  headRy = 23,
  children,
}: {
  skin: string;
  shirt: string;
  shirtAccent?: string;
  neckY?: number;
  headCy?: number;
  headRx?: number;
  headRy?: number;
  children?: React.ReactNode;
}) {
  return (
    <g>
      {/* Shoulders */}
      <path
        d="M12 104 C13 77 27 69 50 69 C73 69 87 77 88 104 Z"
        fill={shirt}
        stroke={INK}
        strokeWidth={SW}
        strokeLinejoin="round"
      />
      {shirtAccent && (
        <path
          d="M35 70 Q50 84 65 70"
          fill="none"
          stroke={shirtAccent}
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
      {/* Neck */}
      <rect x="43" y={neckY} width="14" height="12" rx="4" fill={skin} stroke={INK} strokeWidth="2.2" />
      {/* Ears */}
      <circle cx={50 - headRx + 1} cy={headCy + 2} r="5.2" fill={skin} stroke={INK} strokeWidth="2.3" />
      <circle cx={50 + headRx - 1} cy={headCy + 2} r="5.2" fill={skin} stroke={INK} strokeWidth="2.3" />
      {/* Head */}
      <ellipse cx="50" cy={headCy} rx={headRx} ry={headRy} fill={skin} stroke={INK} strokeWidth={SW} />
      {children}
    </g>
  );
}

const PortraitArtwork: React.FC<{ variant: BotAvatarVariant }> = ({ variant }) => {
  switch (variant) {
    // =======================================================================
    // 1. ПРАЗДНИЧНЫЕ
    // =======================================================================
    case 'santa':
      return (
        <g>
          {/* Gift sack peeking right */}
          <path d="M68 58 Q88 55 92 78 L92 104 L62 104 Z" fill="#B91C1C" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M74 58 L70 50 L82 52 Z" fill="#FACC15" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Red coat shoulders */}
          <path d="M10 104 C12 76 28 69 50 69 C72 69 88 76 90 104 Z" fill="#DC2626" stroke={INK} strokeWidth={SW} />
          <rect x="44" y="72" width="12" height="32" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          {/* Face */}
          <circle cx="27" cy="48" r="5" fill="#F6C6A5" stroke={INK} strokeWidth="2.2" />
          <circle cx="73" cy="48" r="5" fill="#F6C6A5" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="47" rx="22" ry="22" fill="#F9CEB0" stroke={INK} strokeWidth={SW} />
          <Blush lx={35} rx={65} y={50} color="#F43F5E" />
          <Eyes lx={41} rx={59} y={44} r={3} mood="happy" />
          {/* Round glasses */}
          <g fill="none" stroke="#FACC15" strokeWidth="2">
            <circle cx="41" cy="44" r="6.5" />
            <circle cx="59" cy="44" r="6.5" />
            <line x1="47.5" y1="44" x2="52.5" y2="44" />
          </g>
          {/* Rosy button nose */}
          <circle cx="50" cy="49" r="3.6" fill="#EF4444" stroke={INK} strokeWidth="1.8" />
          {/* Big fluffy white beard */}
          <path
            d="M24 51 C22 72 34 86 50 86 C66 86 78 72 76 51 C69 57 60 59 50 59 C40 59 31 57 24 51 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Mustache */}
          <path
            d="M50 54 C42 49 32 52 30 59 C38 61 46 58 50 56 C54 58 62 61 70 59 C68 52 58 49 50 54 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth="2.2"
          />
          <path d="M44 62 Q50 67 56 62" fill="#DC2626" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          {/* Santa hat */}
          <path d="M23 35 C26 10 56 6 77 18 C83 22 86 30 85 37 L69 32 C66 25 56 22 50 24 Z" fill="#DC2626" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="22" y="29" width="54" height="10" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <circle cx="84" cy="39" r="6.5" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
        </g>
      );

    case 'snow_maiden':
      return (
        <g>
          {/* Floating snowflakes */}
          <g stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round">
            <path d="M16 24v10M11 29h10M12.5 25.5l7 7M19.5 25.5l-7 7" />
            <path d="M84 22v8M80 26h8" />
          </g>
          {/* Braid */}
          <path d="M68 48 C76 58 76 76 70 94" fill="none" stroke="#FDE047" strokeWidth="11" strokeLinecap="round" />
          <path d="M68 48 C76 58 76 76 70 94" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0 1" opacity="0.25" />
          <path d="M65 89 L75 89" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" />
          {/* Blue fur coat */}
          <path d="M10 104 C12 76 28 69 50 69 C72 69 88 76 90 104 Z" fill="#0EA5E9" stroke={INK} strokeWidth={SW} />
          <path d="M33 70 C36 82 64 82 67 70" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <rect x="44" y="79" width="12" height="25" rx="4" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
          {/* Face */}
          <ellipse cx="50" cy="48" rx="21.5" ry="22" fill="#FDE2D2" stroke={INK} strokeWidth={SW} />
          {/* Blonde bangs */}
          <path d="M29 44 C31 30 42 27 50 32 C58 27 69 30 71 44 C66 36 58 35 50 38 C42 35 34 36 29 44 Z" fill="#FDE047" stroke={INK} strokeWidth="2.2" />
          <Blush lx={36} rx={64} y={53} color="#FB7185" />
          <Eyes lx={42} rx={58} y={48} r={3} mood="happy" />
          <path d="M44 58 Q50 63 56 58" fill="none" stroke="#9F1239" strokeWidth="2.4" strokeLinecap="round" />
          {/* Royal blue kokoshnik */}
          <path d="M22 36 C24 12 40 6 50 6 C60 6 76 12 78 36 C67 28 58 25 50 25 C42 25 33 28 22 36 Z" fill="#0284C7" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M28 31 C33 17 44 13 50 13 C56 13 67 17 72 31" fill="none" stroke="#BAE6FD" strokeWidth="2.2" />
          <circle cx="50" cy="18" r="4" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
          <circle cx="36" cy="22" r="2.3" fill="#FDE047" />
          <circle cx="64" cy="22" r="2.3" fill="#FDE047" />
        </g>
      );

    case 'snowman':
      return (
        <g>
          {/* Body */}
          <ellipse cx="50" cy="94" rx="34" ry="22" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <circle cx="50" cy="88" r="3" fill="#1E293B" />
          <circle cx="50" cy="97" r="3" fill="#1E293B" />
          {/* Red scarf */}
          <path d="M58 66 L72 95 L59 98 L49 69 Z" fill="#EF4444" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="28" y="62" width="44" height="11" rx="5.5" fill="#EF4444" stroke={INK} strokeWidth={SW} />
          <line x1="36" y1="67.5" x2="64" y2="67.5" stroke="#FCA5A5" strokeWidth="2" strokeDasharray="4 4" />
          {/* Head */}
          <circle cx="50" cy="46" r="22.5" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <Blush lx={36} rx={64} y={50} color="#60A5FA" />
          <Eyes lx={42} rx={58} y={42} r={3.2} mood="happy" />
          {/* Big bright carrot nose */}
          <path d="M50 45 L25 50 L50 54 Z" fill="#F97316" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <line x1="42" y1="47" x2="42" y2="51" stroke="#C2410C" strokeWidth="1.6" />
          {/* Coal smile */}
          <path d="M41 58 Q50 64 59 58" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeDasharray="0.1 4.8" />
          {/* Tilted bucket / top hat */}
          <g transform="rotate(8 50 24)">
            <ellipse cx="50" cy="27" rx="22" ry="5" fill="#1E293B" stroke={INK} strokeWidth={SW} />
            <rect x="36" y="7" width="28" height="20" rx="3" fill="#334155" stroke={INK} strokeWidth={SW} />
            <rect x="36" y="21" width="28" height="5" fill="#EF4444" stroke={INK} strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'yeti':
      return (
        <g>
          {/* Icicle held on right */}
          <path d="M84 44 L91 74 L78 72 Z" fill="#BAE6FD" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Fluffy shoulders */}
          <path d="M6 104 C8 74 26 66 50 66 C74 66 92 74 94 104 Z" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          {/* Shaggy mane */}
          <path
            d="M19 60 L14 44 L23 32 L21 17 L35 16 L46 6 L57 12 L68 6 L74 18 L85 24 L80 39 L87 54 L76 68 L64 76 L35 76 Z"
            fill="#F1F5F9"
            stroke={INK}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Horns */}
          <path d="M27 25 C16 17 17 7 28 9 C27 16 30 20 33 24 Z" fill="#FDE68A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M73 25 C84 17 83 7 72 9 C73 16 70 20 67 24 Z" fill="#FDE68A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          {/* Blue face */}
          <rect x="29" y="27" width="42" height="42" rx="19" fill="#67E8F9" stroke={INK} strokeWidth={SW} />
          {/* Thick brows + eyes */}
          <path d="M33 37 L47 41" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M67 37 L53 41" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="41" cy="45" r="3.4" fill={INK} />
          <circle cx="59" cy="45" r="3.4" fill={INK} />
          <circle cx="40" cy="44" r="1.2" fill="#FFFFFF" />
          <circle cx="58" cy="44" r="1.2" fill="#FFFFFF" />
          {/* Big toothy grin */}
          <rect x="35" y="53" width="30" height="12" rx="6" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
          <polygon points="39,53 43,60 47,53" fill="#FFFFFF" />
          <polygon points="53,53 57,60 61,53" fill="#FFFFFF" />
          <path d="M41 64 Q50 59 59 64" fill="#FB7185" />
        </g>
      );

    case 'christmas_tree':
      return (
        <g>
          {/* Trunk */}
          <rect x="41" y="84" width="18" height="20" rx="2" fill="#92400E" stroke={INK} strokeWidth={SW} />
          {/* Pine tiers */}
          <path d="M50 22 L90 88 L10 88 Z" fill="#15803D" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M50 19 L81 66 L19 66 Z" fill="#16A34A" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M50 16 L71 45 L29 45 Z" fill="#22C55E" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          {/* Big golden star */}
          <polygon
            points="50,3 54,12 64,13 56.5,19.5 58.5,29 50,24 41.5,29 43.5,19.5 36,13 46,12"
            fill="#FACC15"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Ornaments */}
          <circle cx="29" cy="76" r="5.5" fill="#EF4444" stroke={INK} strokeWidth="2" />
          <circle cx="71" cy="75" r="5.5" fill="#38BDF8" stroke={INK} strokeWidth="2" />
          <circle cx="25" cy="59" r="4.5" fill="#FACC15" stroke={INK} strokeWidth="2" />
          <circle cx="75" cy="59" r="4.5" fill="#EC4899" stroke={INK} strokeWidth="2" />
          <circle cx="38" cy="39" r="3.8" fill="#FACC15" stroke={INK} strokeWidth="1.8" />
          <circle cx="62" cy="39" r="3.8" fill="#EF4444" stroke={INK} strokeWidth="1.8" />
          {/* Cute expressive face */}
          <Eyes lx={42} rx={58} y={53} r={3.2} mood="happy" />
          <Blush lx={34} rx={66} y={58} color="#FB7185" />
          <path d="M43 60 Q50 67 57 60" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      );

    case 'gingerbread':
      return (
        <g>
          {/* Candy cane peeking right */}
          <path d="M78 96 L78 52 C78 40 91 40 91 52" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
          <path d="M78 96 L78 52 C78 40 91 40 91 52" fill="none" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" strokeDasharray="6 6" />
          <path d="M78 96 L78 52 C78 40 91 40 91 52" fill="none" stroke={INK} strokeWidth="1.8" opacity="0.35" strokeLinecap="round" />
          {/* Cookie body */}
          <path d="M12 104 C15 74 30 67 50 67 C70 67 85 74 88 104 Z" fill="#C26A1B" stroke={INK} strokeWidth={SW} />
          {/* Icing trim */}
          <path d="M27 77 Q35 84 42 77 Q50 84 58 77 Q65 84 73 77" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          {/* Red bowtie */}
          <polygon points="50,79 36,71 36,87" fill="#EF4444" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="50,79 64,71 64,87" fill="#EF4444" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="50" cy="79" r="4" fill="#991B1B" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="94" r="4.5" fill="#22C55E" stroke={INK} strokeWidth="2" />
          {/* Head */}
          <circle cx="48" cy="43" r="26" fill="#D97706" stroke={INK} strokeWidth={SW} />
          {/* Top icing wave */}
          <path d="M27 32 Q34 22 41 31 Q48 22 55 31 Q62 22 69 32" fill="none" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
          {/* Eyes & icing smile */}
          <circle cx="39" cy="42" r="4.8" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          <circle cx="57" cy="42" r="4.8" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          <circle cx="39" cy="42" r="2.3" fill={INK} />
          <circle cx="57" cy="42" r="2.3" fill={INK} />
          <Blush lx={31} rx={65} y={50} color="#F87171" />
          <path d="M38 54 Q48 63 58 54" fill="none" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
        </g>
      );

    // =======================================================================
    // 2. СТРИМЕРЫ
    // =======================================================================
    case 'streamer_headphones':
      return (
        <g>
          {/* Sound wave arcs */}
          <path d="M12 42 Q8 48 12 54" fill="none" stroke="#A7F3D0" strokeWidth="3" strokeLinecap="round" />
          <path d="M88 42 Q92 48 88 54" fill="none" stroke="#A7F3D0" strokeWidth="3" strokeLinecap="round" />
          <HumanBase skin="#F4C7A5" shirt="#059669" shirtAccent="#A7F3D0">
            {/* Hair */}
            <path d="M28 40 C27 20 40 16 52 17 C65 18 74 26 72 42 C66 32 58 29 48 31 C39 33 33 34 28 40 Z" fill="#1E293B" stroke={INK} strokeWidth="2.3" />
            <Eyes lx={42} rx={58} y={46} r={3.1} mood="happy" />
            <path d="M43 56 Q50 63 57 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
            {/* Oversized neon headphones */}
            <path d="M24 47 C24 14 38 9 50 9 C62 9 76 14 76 47" fill="none" stroke="#1E293B" strokeWidth="7" strokeLinecap="round" />
            <path d="M24 47 C24 14 38 9 50 9 C62 9 76 14 76 47" fill="none" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
            <rect x="17" y="37" width="12" height="22" rx="6" fill="#4ADE80" stroke={INK} strokeWidth={SW} />
            <rect x="71" y="37" width="12" height="22" rx="6" fill="#4ADE80" stroke={INK} strokeWidth={SW} />
            <circle cx="23" cy="48" r="2.5" fill="#FFFFFF" />
            <circle cx="77" cy="48" r="2.5" fill="#FFFFFF" />
            {/* Boom mic */}
            <path d="M23 58 Q26 66 44 62" fill="none" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="46" cy="62" r="3.5" fill="#4ADE80" stroke={INK} strokeWidth="1.8" />
          </HumanBase>
        </g>
      );

    case 'streamer_mic':
      return (
        <g>
          <HumanBase skin="#E8B48D" shirt="#1D4ED8" shirtAccent="#FBBF24">
            {/* Wavy hair */}
            <path d="M28 42 C26 22 39 14 52 15 C66 16 74 26 72 42 C66 32 56 29 48 31 C40 32 33 34 28 42 Z" fill="#451A03" stroke={INK} strokeWidth="2.3" />
            {/* Beard stubble */}
            <path d="M31 53 C32 65 40 69 50 69 C60 69 68 65 69 53 C64 60 58 62 50 62 C42 62 36 60 31 53 Z" fill="#451A03" opacity="0.28" />
            <Eyes lx={42} rx={58} y={44} r={3} mood="happy" />
            <path d="M43 54 Q50 61 57 54" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Large studio condenser mic in foreground */}
          <line x1="78" y1="88" x2="78" y2="104" stroke="#334155" strokeWidth="5" />
          <path d="M65 72 C65 86 91 86 91 72" fill="none" stroke="#1E293B" strokeWidth="3.2" />
          <rect x="69" y="48" width="18" height="30" rx="9" fill="#CBD5E1" stroke={INK} strokeWidth={SW} />
          <line x1="71" y1="56" x2="85" y2="56" stroke={INK} strokeWidth="2" />
          <line x1="71" y1="62" x2="85" y2="62" stroke={INK} strokeWidth="2" />
          <line x1="71" y1="68" x2="85" y2="68" stroke={INK} strokeWidth="2" />
          <rect x="69" y="70" width="18" height="8" rx="3" fill="#FBBF24" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'streamer_gamer':
      return (
        <g>
          <HumanBase skin="#F2C9A8" shirt="#4F46E5" shirtAccent="#38BDF8">
            {/* Spiky hair */}
            <path d="M27 38 L28 21 L38 14 L46 21 L55 11 L63 20 L72 17 L73 38 C67 30 58 28 50 28 C42 28 33 30 27 38 Z" fill="#1E293B" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            {/* Gaming visor glasses */}
            <rect x="33" y="38" width="34" height="12" rx="5" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
            <rect x="36" y="41" width="12" height="6" rx="2" fill="#38BDF8" />
            <rect x="52" y="41" width="12" height="6" rx="2" fill="#22D3EE" />
            <path d="M44 58 Q50 63 57 56" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            {/* Headset band */}
            <path d="M25 45 C25 18 38 12 50 12 C62 12 75 18 75 45" fill="none" stroke="#38BDF8" strokeWidth="4" />
            <rect x="20" y="39" width="8" height="16" rx="4" fill="#38BDF8" stroke={INK} strokeWidth="2.2" />
            <rect x="72" y="39" width="8" height="16" rx="4" fill="#38BDF8" stroke={INK} strokeWidth="2.2" />
          </HumanBase>
          {/* Prominent Gamepad at bottom */}
          <path d="M26 78 C20 78 16 86 18 96 C19 102 27 101 32 95 L68 95 C73 101 81 102 82 96 C84 86 80 78 74 78 Z" fill="#F8FAFC" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M31 84v8M27 88h8" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="67" cy="84" r="2.7" fill="#EF4444" stroke={INK} strokeWidth="1.2" />
          <circle cx="73" cy="89" r="2.7" fill="#22C55E" stroke={INK} strokeWidth="1.2" />
          <circle cx="61" cy="89" r="2.7" fill="#3B82F6" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'streamer_vlogger':
      return (
        <g>
          <HumanBase skin="#F8D2B7" shirt="#D97706" shirtAccent="#FEF3C7">
            {/* Long chestnut hair */}
            <path d="M26 42 C24 19 38 12 50 12 C62 12 76 19 74 42 C74 58 76 68 72 78 L28 78 C24 68 26 58 26 42 Z" fill="#78350F" stroke={INK} strokeWidth="2.4" />
            <ellipse cx="50" cy="46" rx="20.5" ry="21.5" fill="#F8D2B7" stroke={INK} strokeWidth={SW} />
            <path d="M30 39 C33 27 46 24 58 29 C65 32 69 36 70 41 C63 33 52 31 39 36 Z" fill="#78350F" stroke={INK} strokeWidth="2" />
            <Blush lx={36} rx={64} y={51} />
            <Eyes lx={42} rx={58} y={45} r={3} mood="wink" />
            <path d="M44 55 Q50 61 57 55" fill="none" stroke="#9F1239" strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Prominent Vlogger Camera */}
          <rect x="48" y="64" width="42" height="28" rx="6" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <rect x="54" y="58" width="14" height="8" rx="2" fill="#334155" stroke={INK} strokeWidth="2" />
          <circle cx="69" cy="78" r="10.5" fill="#475569" stroke={INK} strokeWidth="2.4" />
          <circle cx="69" cy="78" r="6" fill="#38BDF8" stroke={INK} strokeWidth="1.8" />
          <circle cx="67" cy="76" r="2" fill="#FFFFFF" />
          <circle cx="83" cy="70" r="3" fill="#EF4444" />
        </g>
      );

    case 'streamer_night':
      return (
        <g>
          {/* Crescent moon */}
          <path d="M77 12 A11 11 0 1 0 88 26 A8.5 8.5 0 1 1 77 12 Z" fill="#FDE047" stroke={INK} strokeWidth="1.8" />
          {/* Dark hoodie hood */}
          <path d="M12 104 C13 76 26 68 50 68 C74 68 87 76 88 104 Z" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <path d="M22 68 C19 25 32 14 50 14 C68 14 81 25 78 68 Z" fill="#334155" stroke={INK} strokeWidth={SW} />
          {/* Shadowed face inside hood */}
          <ellipse cx="50" cy="49" rx="19.5" ry="20.5" fill="#E8C2A8" stroke={INK} strokeWidth={SW} />
          {/* Neon purple rim glasses */}
          <rect x="34" y="42" width="14" height="10" rx="3" fill="#0F172A" stroke="#C084FC" strokeWidth="2.5" />
          <rect x="52" y="42" width="14" height="10" rx="3" fill="#0F172A" stroke="#C084FC" strokeWidth="2.5" />
          <line x1="48" y1="47" x2="52" y2="47" stroke="#C084FC" strokeWidth="2.4" />
          <circle cx="41" cy="47" r="2" fill="#A855F7" />
          <circle cx="59" cy="47" r="2" fill="#A855F7" />
          <path d="M44 59 Q50 61 56 57" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          {/* Hoodie strings */}
          <line x1="41" y1="74" x2="41" y2="93" stroke="#C084FC" strokeWidth="3" strokeLinecap="round" />
          <line x1="59" y1="74" x2="59" y2="93" stroke="#C084FC" strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'streamer_pink_hair':
      return (
        <g>
          {/* Bright flowing pink hair back */}
          <path d="M18 46 C15 16 32 10 50 10 C68 10 85 16 82 46 C83 68 86 84 78 96 L22 96 C14 84 17 68 18 46 Z" fill="#F472B6" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          {/* Cat ear headphones */}
          <polygon points="23,28 21,6 39,18" fill="#1E293B" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <polygon points="26,23 25,12 34,18" fill="#F472B6" />
          <polygon points="77,28 79,6 61,18" fill="#1E293B" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <polygon points="74,23 75,12 66,18" fill="#F472B6" />
          {/* Shoulders */}
          <path d="M16 104 C18 78 31 70 50 70 C69 70 82 78 84 104 Z" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <path d="M36 72 L50 84 L64 72" fill="none" stroke="#F472B6" strokeWidth="4" strokeLinecap="round" />
          {/* Face */}
          <ellipse cx="50" cy="49" rx="20.5" ry="21" fill="#FDE4D6" stroke={INK} strokeWidth={SW} />
          {/* Pink bangs */}
          <path d="M29 44 C30 28 42 25 50 32 C58 25 70 28 71 44 C64 35 55 34 50 39 C45 34 36 35 29 44 Z" fill="#EC4899" stroke={INK} strokeWidth="2.2" />
          <Blush lx={36} rx={64} y={54} color="#F43F5E" />
          <Eyes lx={42} rx={58} y={49} r={3.2} mood="happy" />
          <path d="M44 59 Q50 65 56 59" fill="#F43F5E" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          {/* Headphone ear cups */}
          <rect x="19" y="40" width="11" height="20" rx="5.5" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <rect x="70" y="40" width="11" height="20" rx="5.5" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <circle cx="24.5" cy="50" r="3" fill="#F472B6" />
          <circle cx="75.5" cy="50" r="3" fill="#F472B6" />
        </g>
      );

    // =======================================================================
    // 3. ВЕЛИКИЕ ШАХМАТИСТЫ (7 исторических по фото в мультяшном стиле + 3 вымышленных)
    // =======================================================================
    case 'gp_morphy':
      // Пол Морфи (1837–1884): очень молодое гладкое лицо, высокий чистый лоб, пробор справа и пышные волны по бокам, большой широкий галстук-бабочка
      return (
        <g>
          {/* Warm sepia vignette */}
          <ellipse cx="50" cy="48" rx="45" ry="47" fill="#F2E2C9" opacity="0.22" />
          {/* Dark Victorian tweed jacket */}
          <path d="M4 104 C7 81 24 72 50 72 C76 72 93 81 96 104 Z" fill="#2A2420" stroke={INK} strokeWidth={SW} />
          {/* Subtle shoulder highlights & lapels */}
          <path d="M16 104 C18 89 24 81 31 76 L39 104 Z" fill="#3B332C" opacity="0.6" />
          <path d="M84 104 C82 89 76 81 69 76 L61 104 Z" fill="#201B17" opacity="0.6" />
          {/* Tall crisp white upturned collar flaring wide */}
          <polygon points="27,76 37,65 50,76 63,65 73,76 58,92 42,92" fill="#F7EFE0" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M35 69 L44 82" stroke="#D8C8AE" strokeWidth="1.4" opacity="0.8" />
          <path d="M65 69 L56 82" stroke="#D8C8AE" strokeWidth="1.4" opacity="0.8" />
          {/* Very large wide dark striped Victorian bow tie */}
          <path d="M50 81 C42 75 29 73 26 83 C25 91 31 99 39 98 C44 97 47 91 50 86 Z" fill="#463C34" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M50 81 C58 75 71 73 74 83 C75 91 69 99 61 98 C56 97 53 91 50 86 Z" fill="#3A312A" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Vertical subtle stripes on big bow */}
          <path d="M33 77 L31 96 M39 77 L38 97 M44 79 L44 93" stroke="#6E6053" strokeWidth="1.5" opacity="0.55" />
          <path d="M56 79 L56 93 M61 77 L62 97 M67 77 L69 96" stroke="#6E6053" strokeWidth="1.5" opacity="0.55" />
          {/* Center bow knot */}
          <rect x="44.5" y="79.5" width="11" height="10.5" rx="3" fill="#2B231D" stroke={INK} strokeWidth="1.9" />
          {/* Back voluminous soft hair puffs flaring wide behind ears */}
          <path
            d="M21 51 C16 40 19 25 26 19 C32 13 42 8 53 9 C65 10 76 19 80 30 C86 38 87 51 77 56 C70 59 64 56 64 56 L30 56 C26 57 23 55 21 51 Z"
            fill="#5D4838"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Young smooth neck with soft chin shadow */}
          <path d="M40 60 L40 73 C44 77 56 77 60 73 L60 60 Z" fill="#E8CCB0" stroke={INK} strokeWidth="2" />
          <ellipse cx="48" cy="65" rx="9" ry="5" fill="#C9A383" opacity="0.55" />
          {/* Right ear peeking beneath puffy curls */}
          <path d="M68 47 C74 44 77 51 73 56 C70 59 66 57 66 54" fill="#E5C5A7" stroke={INK} strokeWidth="1.9" />
          <path d="M70 49 C73 49 73 54 70 54" fill="none" stroke="#BD9675" strokeWidth="1.3" strokeLinecap="round" />
          {/* Youthful soft oval-heart face, tall smooth forehead, slight 3/4 turn left */}
          <path
            d="M28 38 C28 22 36 16 49 16 C62 16 70 24 70 39 C70 52 62 67 48 68 C34 67 28 53 28 38 Z"
            fill="#F4DEC6"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Soft cheek & temple shading for youthful volume */}
          <path d="M58 29 C67 33 69 48 61 60 C57 65 51 67 46 67 C54 64 59 56 61 46 C62 38 61 32 58 29 Z" fill="#DFBE9F" opacity="0.45" />
          <ellipse cx="38" cy="27" rx="8" ry="6" fill="#FBF0E2" opacity="0.45" />
          <ellipse cx="35" cy="49" rx="5.5" ry="3.2" fill="#E6A994" opacity="0.22" />
          <ellipse cx="57" cy="49" rx="5" ry="3" fill="#E6A994" opacity="0.18" />
          {/* Swept wavy hair with distinctive deep side part on viewer's right */}
          <path
            d="M26 39 C24 27 28 19 33 17 C31 12 39 8 50 9 C59 10 66 14 66 19 C61 17 51 17 42 19 C34 21 29 25 28 33 Z"
            fill="#6B533F"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Deep side-part hair curling out over viewer's right ear */}
          <path
            d="M65 18 C73 20 80 30 82 43 C83 50 79 55 73 55 C71 48 70 43 68 38 C66 32 66 25 65 18 Z"
            fill="#564131"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Soft wavy sheen lines on top and sides */}
          <path d="M35 14 Q46 11 58 15" fill="none" stroke="#9B7E64" strokeWidth="2.1" opacity="0.7" strokeLinecap="round" />
          <path d="M32 19 Q45 15 61 19" fill="none" stroke="#9B7E64" strokeWidth="1.5" opacity="0.55" strokeLinecap="round" />
          <path d="M72 28 Q78 36 77 48" fill="none" stroke="#8C7159" strokeWidth="1.7" opacity="0.6" strokeLinecap="round" />
          <path d="M23 36 Q22 44 25 50" fill="none" stroke="#8C7159" strokeWidth="1.6" opacity="0.55" strokeLinecap="round" />
          {/* Gentle arched eyebrows */}
          <path d="M31 38 Q36.5 34.8 42.5 37.5" fill="none" stroke="#5A4535" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M51 37 Q57 34 63.5 37.5" fill="none" stroke="#5A4535" strokeWidth="2.1" strokeLinecap="round" />
          {/* Calm dreamy young eyes with eyelid folds */}
          <path d="M31.5 40.5 Q37 38 42 40.5" fill="none" stroke="#9C7A60" strokeWidth="1.1" opacity="0.7" />
          <path d="M51.5 40 Q57 37.8 62.5 40.5" fill="none" stroke="#9C7A60" strokeWidth="1.1" opacity="0.7" />
          <ellipse cx="37" cy="43.5" rx="4.2" ry="2.7" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="57" cy="43.2" rx="4.2" ry="2.7" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <circle cx="36.6" cy="43.5" r="2.1" fill="#2A2018" />
          <circle cx="56.6" cy="43.2" r="2.1" fill="#2A2018" />
          <circle cx="35.9" cy="42.7" r="0.8" fill="#FFFFFF" />
          <circle cx="55.9" cy="42.4" r="0.8" fill="#FFFFFF" />
          {/* Soft straight nose with slight shadow & nostrils */}
          <path d="M46.5 43.5 C46 47.5 44.5 51.5 43.5 53 C43 54.5 46 55.2 48.5 54.6 C50.5 54.2 51.5 53 50.5 51.5" fill="#E8C7A8" opacity="0.6" />
          <path d="M47 43 L45 52.5 Q48.2 55 51.5 52.5" fill="none" stroke="#AE8667" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="45.2" cy="52.8" r="1.1" fill="#7D5A43" opacity="0.75" />
          <circle cx="49.7" cy="52.7" r="1.1" fill="#7D5A43" opacity="0.75" />
          {/* Small composed closed lips */}
          <path d="M41.5 59.5 Q47.2 58.6 53.5 59.2" fill="none" stroke="#754D3D" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M43 59.2 Q47.2 61 52 59.2" fill="#C98A7A" opacity="0.45" />
          <path d="M44.5 63 Q47.5 63.8 50.5 63" fill="none" stroke="#C9A283" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        </g>
      );

    case 'gp_anderssen':
      // Адольф Андерсен (1818–1879): лысая макушка, высокий лоб, пучки волос по бокам и густые бакенбарды под подбородком (чистые щёки/подбородок)
      return (
        <g>
          <ellipse cx="50" cy="49" rx="45" ry="47" fill="#EAE0D1" opacity="0.2" />
          {/* Broad 1860s grey-brown frock coat & dark waistcoat */}
          <path d="M4 104 C6 79 22 69 50 69 C78 69 94 79 96 104 Z" fill="#4E4A44" stroke={INK} strokeWidth={SW} />
          {/* Coat lapels */}
          <path d="M27 72 L38 104 L22 104 C18 89 20 79 27 72 Z" fill="#635D55" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M73 72 L62 104 L78 104 C82 89 80 79 73 72 Z" fill="#433F3A" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Dark waistcoat V-front */}
          <polygon points="36,72 50,104 64,72 58,72 50,94 42,72" fill="#302C28" stroke={INK} strokeWidth="1.6" />
          {/* Wide crisp white shirt front */}
          <polygon points="41,72 50,104 59,72" fill="#F2ECE0" stroke={INK} strokeWidth="1.5" />
          {/* Necktie / dark throat cravat */}
          <path d="M36 69 Q50 77 64 69 L60 76 Q50 81 40 76 Z" fill="#231F1C" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <ellipse cx="50" cy="74" rx="4.5" ry="3.2" fill="#171412" />
          {/* Fluffy dark side hair tufts STRICTLY around ears (bald crown!) */}
          <path
            d="M27 32 C22 36 19 42 20 48 C18 52 21 56 26 57 L32 54 L31 37 Z"
            fill="#3B312A"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M73 33 C77 37 78 43 76 49 L70 49 L70 36 Z"
            fill="#3B312A"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Iconic fluffy chin-curtain / sideburns (бакенбарды) wrapping under the chin */}
          <path
            d="M27 48 C25 58 29 70 40 74 C46 76 56 76 62 73 C71 69 75 58 73 46 L68 50 C68 61 61 67 52 67 C42 67 34 61 32 49 Z"
            fill="#3E322A"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Soft fuzzy beard edge texture lines */}
          <path d="M33 65 L35 71 M40 69 L41 74 M48 70 L49 75 M56 69 L57 74 M63 66 L64 72 M69 60 L72 64" stroke="#5A4A3E" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          {/* Visible left ear (viewer's left) */}
          <path d="M27 45 C22 44 21 51 25 55 C27 57 30 56 30 53" fill="#E1C3A7" stroke={INK} strokeWidth="1.9" />
          <path d="M26 48 C24 49 25 53 27 53" fill="none" stroke="#B69374" strokeWidth="1.3" strokeLinecap="round" />
          {/* Wide sturdy head with HIGH BALD glossy dome, turned slightly right */}
          <path
            d="M29 39 C29 19 37 11 52 11 C67 11 73 21 73 39 C73 54 66 66 53 67 C38 67 29 55 29 39 Z"
            fill="#EED6BE"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* High bald crown highlight & subtle right-side cheek shade */}
          <ellipse cx="47" cy="21" rx="13" ry="7.5" fill="#FFF6EA" opacity="0.55" />
          <path d="M32 39 C30 51 37 64 47 66 C39 62 35 53 35 42 C35 33 36 25 39 20 C34 25 32 32 32 39 Z" fill="#D5B293" opacity="0.45" />
          {/* Subtle forehead horizontal age lines */}
          <path d="M40 28 Q52 26.5 64 28.5" fill="none" stroke="#CFA988" strokeWidth="1.2" opacity="0.5" strokeLinecap="round" />
          {/* Straight thick low-set eyebrows */}
          <path d="M39 39.2 Q45 37.5 50.5 39.2" fill="none" stroke="#3B3027" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M56.5 39.2 Q62.5 37.5 69.5 39.5" fill="none" stroke="#3B3027" strokeWidth="2.6" strokeLinecap="round" />
          {/* Shrewd calm deep-set eyes */}
          <path d="M39.5 42.2 Q45 40.2 50 42.2" fill="none" stroke="#A68265" strokeWidth="1.2" opacity="0.7" />
          <path d="M57 42.2 Q62.5 40.2 68 42.2" fill="none" stroke="#A68265" strokeWidth="1.2" opacity="0.7" />
          <ellipse cx="45" cy="44.2" rx="4.1" ry="2.6" fill="#FBF5EC" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="62.5" cy="44" rx="3.9" ry="2.6" fill="#FBF5EC" stroke={INK} strokeWidth="1.4" />
          <circle cx="45.8" cy="44.2" r="2.1" fill="#231D19" />
          <circle cx="63.3" cy="44" r="2.1" fill="#231D19" />
          <circle cx="45.1" cy="43.5" r="0.75" fill="#FFFFFF" />
          <circle cx="62.6" cy="43.3" r="0.75" fill="#FFFFFF" />
          {/* Sturdy straight nose facing slightly right */}
          <path d="M54 43 L56.5 52.5 Q53 54.8 49.5 53" fill="#E0BC9B" opacity="0.55" />
          <path d="M54.5 42.5 L57 52.5 Q53.5 55.2 49.5 52.8" fill="none" stroke="#A67E5D" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="51" cy="52.9" r="1.1" fill="#78563D" opacity="0.7" />
          <circle cx="55.7" cy="52.8" r="1.1" fill="#78563D" opacity="0.7" />
          {/* Composed thin mouth with slight warm curve */}
          <path d="M47 59.5 Q54 61 60.5 58.6" fill="none" stroke="#614233" strokeWidth="2" strokeLinecap="round" />
          <path d="M50 63 Q54 64 58 62.6" fill="none" stroke="#C7A081" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
          {/* Tiny hair tufts sticking over right temple */}
          <path d="M71 42 Q75 41 75 45" fill="none" stroke="#3B312A" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'gp_steinitz':
      // Вильгельм Стейниц (1836–1900): высокий лысеющий лоб, поворот влево 3/4, огромная густая рыжеватая борода и пышные усы
      return (
        <g>
          <ellipse cx="50" cy="49" rx="45" ry="47" fill="#E8DCCB" opacity="0.2" />
          {/* Brown-grey Victorian suit coat */}
          <path d="M4 104 C6 81 22 71 50 71 C78 71 94 81 96 104 Z" fill="#595046" stroke={INK} strokeWidth={SW} />
          <path d="M24 104 C26 89 32 80 41 74 L48 104 Z" fill="#6B6054" opacity="0.65" />
          <path d="M76 104 C74 89 68 80 59 74 L52 104 Z" fill="#463E36" opacity="0.65" />
          {/* White collar & small bow tie peeking under huge beard */}
          <polygon points="48,74 68,72 64,96 46,96" fill="#F2EBE0" stroke={INK} strokeWidth="1.8" />
          <path d="M54 78 L63 75 L61 85 L52 84 Z" fill="#2A241E" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Back dark-auburn side hair curving around viewer's right ear */}
          <path
            d="M27 29 C28 19 36 14 48 14 C61 14 73 22 74 37 C75 45 73 53 70 59 L62 56 L62 34 Z"
            fill="#563826"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Broad compact head angled 3/4 LEFT with high domed forehead */}
          <path
            d="M24 38 C24 22 33 15 47 15 C60 15 69 24 69 40 C69 54 62 67 45 68 C31 67 24 53 24 38 Z"
            fill="#EBD0B3"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Smooth balding forehead highlight + right cheek shadow */}
          <ellipse cx="38" cy="24" rx="11" ry="6.5" fill="#FAF0E2" opacity="0.52" />
          <path d="M58 29 C65 36 66 50 58 61 C62 54 63 43 61 33 Z" fill="#CFA988" opacity="0.45" />
          {/* Prominent dark auburn sideburn sweeping toward viewer's right ear */}
          <path
            d="M52 16 C61 16 69 24 72 36 C73 43 72 48 67 49 C64 41 61 34 59 29 C56 24 54 20 52 16 Z"
            fill="#66412B"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Distinct visible ear (viewer's right) */}
          <path d="M67 43 C74 41 76 50 71 55 C68 58 64 56 64 52" fill="#E1C0A1" stroke={INK} strokeWidth="2" />
          <path d="M68 46 C71 46 71 52 67 52" fill="none" stroke="#B38C6B" strokeWidth="1.4" strokeLinecap="round" />
          {/* Thin hairline strip on top left curving back */}
          <path d="M27 27 C31 18 41 14 52 16 C42 17 34 21 29 28 Z" fill="#5A3A27" opacity="0.9" />
          {/* Stern angled brows looking left */}
          <path d="M25.5 39 Q30 37 35 39.2" fill="none" stroke="#4D3322" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M40.5 39.2 Q47 36.8 53.5 39.2" fill="none" stroke="#4D3322" strokeWidth="2.6" strokeLinecap="round" />
          {/* Focused deep-set eyes angled left */}
          <path d="M26 42 Q30 40 34.5 42" fill="none" stroke="#A67E5D" strokeWidth="1.1" opacity="0.7" />
          <path d="M41 42.2 Q47 40 53 42.2" fill="none" stroke="#A67E5D" strokeWidth="1.1" opacity="0.7" />
          <ellipse cx="30.5" cy="43.8" rx="3.4" ry="2.4" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="47" cy="44" rx="4.2" ry="2.6" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <circle cx="29.6" cy="43.8" r="1.9" fill="#231D19" />
          <circle cx="45.8" cy="44" r="2.2" fill="#231D19" />
          <circle cx="29.1" cy="43.1" r="0.65" fill="#FFFFFF" />
          <circle cx="45.1" cy="43.2" r="0.75" fill="#FFFFFF" />
          {/* Prominent sturdy rounded nose */}
          <path d="M36 42.5 C34 47 31 50.5 30 52 C29.5 54 34 55.2 38.5 54 C41.5 53 42 50 40 48.5" fill="#E3C1A1" stroke="#A87E5C" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32.5" cy="52.9" r="1.2" fill="#775138" opacity="0.8" />
          <circle cx="37.2" cy="52.8" r="1.1" fill="#775138" opacity="0.65" />
          {/* HUGE bushy reddish-brown (рыжеватая) full beard cascading down chest */}
          <path
            d="M21 51 C16 57 17 69 21 76 C19 82 25 89 32 91 C37 97 47 97 53 90 C60 88 64 81 66 71 C69 64 68 56 64 51 C60 55 55 57 49 58 C41 60 32 58 21 51 Z"
            fill="#8E5632"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Darker beard inner shadow for volume */}
          <path d="M23 64 C23 76 31 86 43 89 C52 87 58 80 61 68 C55 74 47 77 37 76 C30 75 26 70 23 64 Z" fill="#633820" opacity="0.5" />
          {/* Copper/auburn wavy beard highlights */}
          <path d="M26 60 Q28 73 25 82 M33 63 Q35 79 34 88 M42 66 Q43 82 44 91 M51 64 Q53 77 51 86 M59 58 Q61 70 57 79" fill="none" stroke="#B67647" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          {/* Massive bushy reddish mustache covering upper lip completely */}
          <path
            d="M21 54 C24 49 34 49 41 54 C46 58 49 62 47 65 C42 63 36 60 30 62 C24 64 19 60 21 54 Z"
            fill="#7D492A"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M24 55 Q33 52 43 58" fill="none" stroke="#B57546" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </g>
      );

    case 'gp_lasker':
      // Эмануил Ласкер (1868–1941): БЕЗ ОЧКОВ, пышные тёмные усы, характерные волнистые волосы с проседью и высоким зачёсом, твидовый костюм-тройка
      return (
        <g>
          <ellipse cx="50" cy="49" rx="45" ry="47" fill="#E8DED1" opacity="0.2" />
          {/* Textured warm grey-brown tweed suit jacket */}
          <path d="M4 104 C8 77 25 69 50 69 C75 69 92 77 96 104 Z" fill="#5A5349" stroke={INK} strokeWidth={SW} />
          {/* Tweed coat lapels */}
          <path d="M22 104 C25 87 33 75 43 70 L40 104 Z" fill="#6D6559" stroke={INK} strokeWidth="1.7" />
          <path d="M78 104 C75 87 67 75 57 70 L60 104 Z" fill="#4C463D" stroke={INK} strokeWidth="1.7" />
          {/* Buttoned tweed waistcoat visible at center */}
          <polygon points="34,74 52,104 66,73 59,72 47,96 40,73" fill="#4F4940" stroke={INK} strokeWidth="1.5" />
          <circle cx="43" cy="87" r="1.4" fill="#CFC4B4" />
          <circle cx="46" cy="95" r="1.4" fill="#CFC4B4" />
          {/* Crisp white shirt collar & tweed tie */}
          <polygon points="41,68 62,69 56,87 43,82" fill="#F4EFE6" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M48 72 L55 72 L52 84 L45 86 Z" fill="#665A4C" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Mature sturdy neck */}
          <path d="M39 59 L40 72 C46 76 58 75 62 71 L62 59 Z" fill="#E3C7AE" stroke={INK} strokeWidth="2" />
          <ellipse cx="47" cy="64" rx="10" ry="5" fill="#C4A081" opacity="0.55" />
          {/* Visible right ear (viewer's right) */}
          <path d="M67 43 C74 41 77 49 72 56 C69 59 65 57 65 53" fill="#DFC0A4" stroke={INK} strokeWidth="2" />
          <path d="M68 46 C72 46 71 53 68 53" fill="none" stroke="#B38D6E" strokeWidth="1.4" strokeLinecap="round" />
          {/* Back wavy graying hair volume behind viewer's right temple */}
          <path
            d="M27 36 C25 22 33 13 46 13 C57 12 69 18 75 29 C77 35 76 42 71 45 L64 43 L62 28 Z"
            fill="#5D564E"
            stroke={INK}
            strokeWidth="2.1"
          />
          {/* Broad mature jaw / rounded-square face angled slightly left */}
          <path
            d="M28 38 C28 24 36 18 49 18 C61 18 69 25 69 40 C69 54 62 66 47 67 C33 67 28 53 28 38 Z"
            fill="#F0D8C0"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Soft cheek shading & gentle expression lines */}
          <path d="M58 30 C66 36 67 50 58 62 C61 55 62 44 60 34 Z" fill="#D5B293" opacity="0.48" />
          <ellipse cx="37" cy="49" rx="5.5" ry="3.2" fill="#E3AA96" opacity="0.18" />
          {/* Unforgettable WILD WAVY GRAYING HAIR with sweeping left lock & notched right crest */}
          <path
            d="M29 31 C22 28 20 18 28 14 C33 9 45 7 53 12 C57 7 69 8 74 17 C78 24 76 34 70 39 C68 32 65 25 58 22 C52 20 44 21 38 25 C34 27 31 29 29 31 Z"
            fill="#665F57"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Silver-gray wavy streaks (проседь) matching the famous photo */}
          <path d="M29 19 Q38 11 49 15" fill="none" stroke="#C5BDB2" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
          <path d="M33 22 Q43 16 51 19" fill="none" stroke="#A79F94" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <path d="M59 13 Q68 14 72 24" fill="none" stroke="#CBC3B8" strokeWidth="2.3" strokeLinecap="round" opacity="0.8" />
          <path d="M62 18 Q68 20 71 29" fill="none" stroke="#ADA59A" strokeWidth="1.7" strokeLinecap="round" opacity="0.65" />
          {/* Expressive slightly raised dark brows (wise ironic smile) */}
          <path d="M30 37.2 Q35 33.8 40 36.6" fill="none" stroke="#362F2A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M47.5 36.5 Q54 33 61 36.8" fill="none" stroke="#362F2A" strokeWidth="2.6" strokeLinecap="round" />
          {/* Warm intelligent dark eyes with soft smile folds */}
          <path d="M30.5 40 Q35 38 39.5 40" fill="none" stroke="#A58265" strokeWidth="1.1" opacity="0.7" />
          <path d="M48 40 Q54 37.8 60 40.2" fill="none" stroke="#A58265" strokeWidth="1.1" opacity="0.7" />
          <ellipse cx="35.2" cy="42.5" rx="3.8" ry="2.6" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="53.5" cy="42.5" rx="4" ry="2.6" fill="#FAF4EA" stroke={INK} strokeWidth="1.4" />
          <circle cx="34.5" cy="42.5" r="2" fill="#231D19" />
          <circle cx="52.7" cy="42.5" r="2.1" fill="#231D19" />
          <circle cx="33.8" cy="41.8" r="0.75" fill="#FFFFFF" />
          <circle cx="52" cy="41.8" r="0.75" fill="#FFFFFF" />
          {/* Prominent broad slightly rounded nose */}
          <path d="M42.5 41.5 C40.5 46 37 50 36.5 52 C36.5 54 41 55.2 46 53.8 C48.5 53 49 50 47.5 48" fill="#E3C2A3" opacity="0.65" />
          <path d="M43 41.5 L37.8 51.2 Q42 54.8 47.8 52.2" fill="none" stroke="#A37B5C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="39.6" cy="52.2" r="1.2" fill="#77533B" opacity="0.8" />
          <circle cx="44.8" cy="52.2" r="1.1" fill="#77533B" opacity="0.65" />
          {/* Thick bushy dark mustache with subtle gray highlights (clean-shaven chin!) */}
          <path
            d="M32 56.5 C34 52.2 40.5 52 44.5 54.2 C49 51.8 55 52.5 57.5 56.8 C54 58.6 49 57.2 44.5 56.6 C40 57.4 35.5 58.6 32 56.5 Z"
            fill="#4A423B"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M35 55 Q41 53.5 44 55.2 M46 55 Q51 53.5 54.5 55.6" fill="none" stroke="#9C948A" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
          {/* Composed knowing lips directly beneath mustache */}
          <path d="M37 60 Q44.5 61.5 52 59.6" fill="none" stroke="#6E493A" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M41.5 63.2 Q45 64 49 63" fill="none" stroke="#C69F80" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        </g>
      );

    case 'gp_capablanca':
      // Хосе Рауль Капабланка (1888–1942): крупное прямоугольно-овальное лицо, гладко зачёсанные тёмные волосы с пробором, без усов, строгий костюм и галстук
      return (
        <g>
          <ellipse cx="50" cy="48" rx="45" ry="47" fill="#F2E7D5" opacity="0.22" />
          {/* Impeccable dark formal suit jacket */}
          <path d="M4 104 C7 80 23 72 50 72 C77 72 93 80 96 104 Z" fill="#232528" stroke={INK} strokeWidth={SW} />
          {/* Sharp suit lapels */}
          <path d="M22 76 L37 104 L18 104 C16 90 17 81 22 76 Z" fill="#32353A" stroke={INK} strokeWidth="1.7" />
          <path d="M78 76 L63 104 L82 104 C84 90 83 81 78 76 Z" fill="#1C1E20" stroke={INK} strokeWidth="1.7" />
          {/* Bright crisp white dress shirt & collar */}
          <polygon points="33,73 50,104 67,73 59,68 41,68" fill="#F9F6F0" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          {/* Dark textured silk necktie */}
          <polygon points="46.5,79 53.5,79 56.5,104 43.5,104" fill="#3D312B" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="44.5,75 55.5,75 53.5,83 46.5,83" fill="#2D231E" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
          {/* Subtle tie dots */}
          <circle cx="48" cy="89" r="0.9" fill="#7A6558" opacity="0.7" />
          <circle cx="52" cy="92" r="0.9" fill="#7A6558" opacity="0.7" />
          <circle cx="47.5" cy="97" r="0.9" fill="#7A6558" opacity="0.7" />
          <circle cx="52.5" cy="100" r="0.9" fill="#7A6558" opacity="0.7" />
          {/* Strong neck */}
          <path d="M38 61 L38 74 C44 79 56 79 62 74 L62 61 Z" fill="#E3C4A4" stroke={INK} strokeWidth="2" />
          <ellipse cx="49" cy="67" rx="11" ry="5" fill="#C29C79" opacity="0.5" />
          {/* Prominent left ear (viewer's left) matching photo */}
          <path d="M27 42 C20 40 19 49 23 55 C26 59 30 57 30 53" fill="#DFBE9E" stroke={INK} strokeWidth="2" />
          <path d="M25 46 C22 47 23 52 26 52" fill="none" stroke="#B08966" strokeWidth="1.4" strokeLinecap="round" />
          {/* Thick smooth dark hair mass hugging the sides */}
          <path
            d="M25 42 C22 28 24 17 34 11 C43 7 60 7 68 14 C75 21 76 31 74 42 L68 42 L68 25 L32 25 L29 42 Z"
            fill="#1D1916"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Broad handsome square-oval face, clean-shaven, commanding presence */}
          <path
            d="M28 36 C28 22 36 18 50 18 C64 18 72 23 72 37 C72 52 67 66 52 69 C36 69 28 55 28 36 Z"
            fill="#F1D5B8"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Subtle jawline & cheek shading */}
          <path d="M61 28 C69 36 69 52 59 64 C56 67 52 68 48 68 C56 65 62 56 64 46 C65 39 64 33 61 28 Z" fill="#D5B08F" opacity="0.48" />
          <ellipse cx="47" cy="28" rx="11" ry="5" fill="#FFF3E5" opacity="0.38" />
          {/* Sleek slicked-back dark hairline with subtle side part & wavy edge */}
          <path
            d="M27 36 C27 25 32 21 40 20 C49 18 61 19 67 22 C70 25 71 31 71 36 C73 27 72 17 65 13 C57 8 42 8 33 13 C25 18 24 27 27 36 Z"
            fill="#221D1A"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Smooth side-combed glossy hair highlights */}
          <path d="M32 16 Q46 11 63 16" fill="none" stroke="#5A5048" strokeWidth="2.1" opacity="0.65" strokeLinecap="round" />
          <path d="M36 20 Q50 16 64 20" fill="none" stroke="#5A5048" strokeWidth="1.4" opacity="0.5" strokeLinecap="round" />
          {/* Thick straight dark neat eyebrows close to eyes */}
          <path d="M34 39.2 Q40.5 36.8 46.5 38.8" fill="none" stroke="#1F1A17" strokeWidth="2.9" strokeLinecap="round" />
          <path d="M55.5 38.8 Q61.5 36.8 68 39" fill="none" stroke="#1F1A17" strokeWidth="2.9" strokeLinecap="round" />
          {/* Crisp direct confident dark eyes */}
          <path d="M35 41.8 Q41 39.8 46.2 41.8" fill="none" stroke="#9C785B" strokeWidth="1.1" opacity="0.7" />
          <path d="M55.5 41.8 Q61.5 39.8 67 41.8" fill="none" stroke="#9C785B" strokeWidth="1.1" opacity="0.7" />
          <ellipse cx="40.8" cy="43.8" rx="4.6" ry="2.8" fill="#FCF7F0" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="61.2" cy="43.8" rx="4.6" ry="2.8" fill="#FCF7F0" stroke={INK} strokeWidth="1.5" />
          <circle cx="40.8" cy="43.8" r="2.3" fill="#1F1814" />
          <circle cx="61.2" cy="43.8" r="2.3" fill="#1F1814" />
          <circle cx="40" cy="43" r="0.85" fill="#FFFFFF" />
          <circle cx="60.4" cy="43" r="0.85" fill="#FFFFFF" />
          {/* Broad sculpted straight nose */}
          <path d="M51 42 L53.5 51.5 Q50.5 54.5 46.5 52.8" fill="#DFBC9A" opacity="0.55" />
          <path d="M51.5 41.5 L53.8 51.8 Q50.5 54.8 46.5 52.5" fill="none" stroke="#9F7756" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="48.2" cy="52.6" r="1.2" fill="#724F38" opacity="0.8" />
          <circle cx="52.9" cy="52.5" r="1.2" fill="#724F38" opacity="0.8" />
          {/* Firm wide composed mouth (clean-shaven) */}
          <path d="M41.5 59.8 Q51 60.6 60.5 59.5" fill="none" stroke="#664436" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M46 63.5 Q51 64.5 56 63.5" fill="none" stroke="#C49C7B" strokeWidth="1.3" opacity="0.6" strokeLinecap="round" />
        </g>
      );

    case 'gp_alekhine':
      // Александр Алехин (1892–1946): угловатое волевое лицо 3/4 вправо, светлые редеющие волосы зачёсаны назад/набок, низкие брови, острый пронзительный взгляд
      return (
        <g>
          <ellipse cx="50" cy="48" rx="45" ry="47" fill="#ECE0CE" opacity="0.2" />
          {/* Sharp dark wool jacket */}
          <path d="M4 104 C6 80 22 71 50 71 C78 71 94 80 96 104 Z" fill="#1F1C1A" stroke={INK} strokeWidth={SW} />
          <path d="M22 76 L37 104 L18 104 C17 90 18 82 22 76 Z" fill="#302B27" stroke={INK} strokeWidth="1.6" />
          <path d="M78 76 L63 104 L82 104 C83 90 82 82 78 76 Z" fill="#181513" stroke={INK} strokeWidth="1.6" />
          {/* Tiny white pocket square peeking bottom-right */}
          <polygon points="73,96 79,92 84,96 79,99" fill="#F4EDE2" stroke={INK} strokeWidth="1.2" />
          {/* Stiff high white standing wing collar */}
          <polygon points="36,70 43,62 56,74 64,63 68,72 52,96 42,96" fill="#F8F3EA" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          {/* Narrow patterned silk dark tie */}
          <polygon points="48,73 55,73 58,104 46,104" fill="#3D3129" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="46,71 56,71 54.5,77 48,77" fill="#2A211B" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Strong slender neck with shadow */}
          <path d="M39 59 L40 72 C46 77 56 77 61 72 L61 59 Z" fill="#E3C7AC" stroke={INK} strokeWidth="2" />
          <ellipse cx="47" cy="64" rx="10" ry="5" fill="#BE9877" opacity="0.58" />
          {/* Both relatively small neat ears */}
          <path d="M29 41 C23 39 23 48 27 52 C29 54 32 52 32 49" fill="#E0C1A3" stroke={INK} strokeWidth="1.9" />
          <path d="M70 42 C75 40 76 47 72 51 C70 53 68 52 68 49" fill="#D5B496" stroke={INK} strokeWidth="1.9" />
          {/* Angular strong-jawed face turned 3/4 RIGHT */}
          <path
            d="M30 37 C30 22 39 17 52 17 C65 17 72 24 72 39 C71 52 65 65 54 67 C42 68 33 61 31 49 C30 45 30 41 30 37 Z"
            fill="#F3D9C0"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Dramatic chiaroscuro cheek & jaw shadow on viewer's left */}
          <path d="M32 39 C31 51 37 63 48 66 C40 62 36 53 36 42 C36 33 37 26 40 22 C35 26 32 32 32 39 Z" fill="#CFA988" opacity="0.52" />
          {/* High receding forehead shine */}
          <ellipse cx="56" cy="25" rx="10" ry="6" fill="#FFF7EC" opacity="0.48" />
          {/* Light sandy-blond thinning hair swept smoothly back/side with high side part */}
          <path
            d="M28 38 C26 24 31 15 41 12 C51 9 63 11 70 19 C73 24 73 30 72 35 C70 28 67 22 61 19 C53 16 42 18 35 24 C32 27 30 32 28 38 Z"
            fill="#A68255"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Sleek combed-over flat strands */}
          <path d="M33 21 Q47 13 62 17" fill="none" stroke="#D1B284" strokeWidth="1.9" opacity="0.72" strokeLinecap="round" />
          <path d="M37 16 Q50 11 64 16" fill="none" stroke="#C4A273" strokeWidth="1.4" opacity="0.6" strokeLinecap="round" />
          {/* Horizontal intense low-set eyebrows ("острый пронзительный взгляд") */}
          <path d="M36.5 39.2 L48.5 38.6" fill="none" stroke="#5A442C" strokeWidth="2.7" strokeLinecap="round" />
          <path d="M56.5 38.6 L68.5 39.2" fill="none" stroke="#5A442C" strokeWidth="2.6" strokeLinecap="round" />
          {/* Soft shadowed eye sockets beneath heavy brow */}
          <ellipse cx="43.5" cy="41.8" rx="6" ry="3.2" fill="#C49C79" opacity="0.35" />
          <ellipse cx="62" cy="41.8" rx="5.5" ry="3.2" fill="#C49C79" opacity="0.35" />
          {/* Piercing narrowed pale eyes locked forward */}
          <ellipse cx="43.5" cy="42.5" rx="4.3" ry="2.2" fill="#FAF5ED" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="62" cy="42.5" rx="4.1" ry="2.2" fill="#FAF5ED" stroke={INK} strokeWidth="1.4" />
          <circle cx="44.2" cy="42.5" r="1.9" fill="#3B4D59" />
          <circle cx="62.7" cy="42.5" r="1.9" fill="#3B4D59" />
          <circle cx="44.2" cy="42.5" r="0.95" fill="#181513" />
          <circle cx="62.7" cy="42.5" r="0.95" fill="#181513" />
          <circle cx="43.5" cy="41.9" r="0.65" fill="#FFFFFF" />
          <circle cx="62" cy="41.9" r="0.65" fill="#FFFFFF" />
          {/* Sharp straight nose angled slightly right */}
          <path d="M53.5 41 L56.5 51.5 Q53 54 48.5 52.2" fill="#DFBB99" opacity="0.58" />
          <path d="M54 40.5 L57 51.2 Q53.5 54 48.5 52" fill="none" stroke="#9F7756" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="50.4" cy="52.1" r="1.2" fill="#704E37" opacity="0.82" />
          <circle cx="55.3" cy="51.9" r="1.1" fill="#704E37" opacity="0.82" />
          {/* Determined firm closed mouth + subtle chin dimple */}
          <path d="M44.5 58.6 Q52.5 57.8 60.5 58.8" fill="none" stroke="#614031" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M49 62.6 Q52.8 63.5 56.5 62.4" fill="none" stroke="#C09775" strokeWidth="1.3" opacity="0.65" strokeLinecap="round" />
        </g>
      );

    case 'gp_tal':
      // Михаил Таль (1936–1992): лысая макушка и высокий лоб с залысинами, кудрявые тёмные волосы по бокам, густые брови, пронзительный взгляд, крупный нос, рука у подбородка (без сигареты)
      return (
        <g>
          <ellipse cx="50" cy="48" rx="45" ry="47" fill="#E9DAC7" opacity="0.2" />
          {/* Dark striped Soviet blazer */}
          <path d="M3 104 C6 79 20 70 49 70 C79 70 94 79 97 104 Z" fill="#2A2623" stroke={INK} strokeWidth={SW} />
          {/* Subtle vertical pinstripes */}
          <path d="M16 79 L14 104 M23 76 L21 104 M78 76 L80 104 M85 79 L87 104" stroke="#423C36" strokeWidth="1.1" opacity="0.6" />
          {/* Open-collar light gray-beige dress shirt (no tie!) */}
          <polygon points="34,68 49,104 64,68 57,63 41,63" fill="#B6ADA0" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="35,68 43,62 46,78 39,79" fill="#CFC6B8" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="63,68 55,62 52,78 59,79" fill="#C4BBB0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="49" y1="76" x2="49" y2="104" stroke="#857D72" strokeWidth="1.5" />
          <circle cx="49" cy="83" r="1.4" fill="#6B6359" />
          <circle cx="49" cy="94" r="1.4" fill="#6B6359" />
          {/* Dark blazer lapels */}
          <path d="M27 72 L40 104 L28 104 L22 83 Z" fill="#3B3530" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M72 72 L58 104 L70 104 L76 83 Z" fill="#211D1A" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Messy wavy dark-brown side hair behind head/ears (iconic bald top + fluffy curly sides!) */}
          <path
            d="M27 32 C20 35 16 44 19 52 C17 57 20 63 26 65 L32 61 L30 37 Z"
            fill="#322822"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M72 32 C79 36 82 46 79 54 C81 59 77 64 71 65 L66 60 L69 37 Z"
            fill="#2B221D"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Stray curly strands along ears */}
          <path d="M22 39 Q18 45 21 51 M21 53 Q19 59 24 61" fill="none" stroke="#5D4D42" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          <path d="M77 39 Q81 45 78 51 M78 53 Q80 59 74 61" fill="none" stroke="#5D4D42" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          {/* Neck */}
          <path d="M39 59 L40 70 C46 74 56 74 61 70 L61 59 Z" fill="#DFC0A3" stroke={INK} strokeWidth="2" />
          {/* Left ear visible peeking from curls */}
          <path d="M28 45 C23 44 23 51 27 55 C29 57 31 55 31 52" fill="#E0C0A2" stroke={INK} strokeWidth="1.8" />
          {/* Expressive broad-browed face with HIGH BALD DOME & deep temples */}
          <path
            d="M30 37 C30 19 37 12 50 12 C63 12 70 20 70 38 C70 53 63 66 50 67 C37 66 30 53 30 37 Z"
            fill="#ECD0B5"
            stroke={INK}
            strokeWidth={SW}
          />
          {/* Shiny bald crown highlight */}
          <ellipse cx="47" cy="20" rx="12" ry="6.5" fill="#FFF4E6" opacity="0.56" />
          {/* Subtle forehead wrinkle lines */}
          <path d="M38 27 Q50 24.5 62 27.5" fill="none" stroke="#C6A080" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
          <path d="M40 31 Q50 29 60 31.2" fill="none" stroke="#C6A080" strokeWidth="1.1" opacity="0.45" strokeLinecap="round" />
          {/* Soft cheek shading */}
          <path d="M32 45 C31 54 37 63 45 66 C39 62 36 55 35 46 Z" fill="#CFA988" opacity="0.4" />
          {/* Wispy graying-dark stray hairs framing the bald crown */}
          <path d="M33 21 Q30 28 31 35" fill="none" stroke="#362B25" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M62 17 Q68 23 69 34" fill="none" stroke="#362B25" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M65 23 Q70 27 72 34" fill="none" stroke="#6E6359" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          {/* Small dark sideburn peeking on viewer's left */}
          <path d="M30 43 L32 49" stroke="#332822" strokeWidth="2.4" strokeLinecap="round" />
          {/* ICONIC thick bushy dark expressive eyebrows */}
          <path d="M35 37.5 Q40.5 33 46.5 37.8" fill="none" stroke="#1E1713" strokeWidth="3.3" strokeLinecap="round" />
          <path d="M53.5 37.8 Q59.5 33.5 66.5 37.2" fill="none" stroke="#1E1713" strokeWidth="3.2" strokeLinecap="round" />
          {/* Deep-set piercing magnetic dark eyes with subtle under-eye shadow */}
          <ellipse cx="41.5" cy="43.5" rx="5.2" ry="3.2" fill="#C9A283" opacity="0.32" />
          <ellipse cx="59.5" cy="43.5" rx="5.2" ry="3.2" fill="#C9A283" opacity="0.32" />
          <ellipse cx="41.5" cy="42.5" rx="4.2" ry="2.7" fill="#FAF4EA" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="59.2" cy="42.5" rx="4.2" ry="2.7" fill="#FAF4EA" stroke={INK} strokeWidth="1.5" />
          <circle cx="41.8" cy="42.5" r="2.2" fill="#1D1612" />
          <circle cx="59.5" cy="42.5" r="2.2" fill="#1D1612" />
          <circle cx="41" cy="41.7" r="0.8" fill="#FFFFFF" />
          <circle cx="58.7" cy="41.7" r="0.8" fill="#FFFFFF" />
          {/* Prominent large sculpted nose */}
          <path d="M49 41 C46.5 46.5 47 51.5 50.5 53.2 C54.5 54.8 57.5 51.5 56 48.2 L53.5 41.5" fill="#E3C1A1" opacity="0.72" />
          <path d="M49.5 41.2 L47.5 51 Q51 55.2 56.2 51.5" fill="none" stroke="#9A7252" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="49.8" cy="52" r="1.25" fill="#6F4C35" opacity="0.8" />
          <circle cx="54.2" cy="51.9" r="1.15" fill="#6F4C35" opacity="0.7" />
          {/* Subtle mouth corner peeking above raised hand */}
          <path d="M45 58.2 Q50 57.6 54 58.5" fill="none" stroke="#614031" strokeWidth="1.8" strokeLinecap="round" />
          {/* Iconic thoughtful LEFT HAND resting near chin/jaw (NO cigarette!) */}
          {/* White shirt cuff emerging from dark blazer sleeve */}
          <path d="M77 95 L88 86 L96 96 L83 104 Z" fill="#EFE8DC" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M84 96 L97 96 L97 104 L81 104 Z" fill="#2A2623" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Hand palm & wrist curving up toward chin */}
          <path
            d="M81 84 C77 77 72 72 64 70 L53 69 C50 69 49 66 51 64 L61 62 L51 61 C48 61 48 57 51 56 L66 56 C71 56 75 61 78 68 L84 79 Z"
            fill="#EED2B6"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Finger lines & small wedding ring on ring finger */}
          <path d="M62 62 L54 64 M64 66 L57 68" stroke="#BC9372" strokeWidth="1.3" strokeLinecap="round" />
          <ellipse cx="64.2" cy="60.4" rx="1.6" ry="2.2" transform="rotate(-14 64.2 60.4)" fill="none" stroke="#D4AF37" strokeWidth="1.6" />
        </g>
      );

    case 'gp_bob_fisher':
      // Бобби Фишер — плоский взрослый стиль: естественные пропорции, без толстой обводки, тёмно-зелёный фон
      return (
        <g>
          {/* Solid dark-green background */}
          <rect x="0" y="0" width="100" height="100" fill="#26402B" />

          {/* Dark 1970s suit shoulders & jacket */}
          <path d="M2 104 C5 81 20 73 48 73 C77 73 94 81 98 104 Z" fill="#24272B" />
          <path d="M62 74 C79 77 93 84 98 104 L68 104 C66 91 63 81 58 74 Z" fill="#1B1E21" />
          {/* Crisp wide-pointed 1970s white dress shirt */}
          <polygon points="34,74 49,104 65,74 58,68 41,68" fill="#F2F1EC" />
          {/* Subtle shirt inner shadow */}
          <polygon points="49,80 62,74 54,104 49,104" fill="#E1DFD8" />
          {/* Wide pointed collar wings */}
          <polygon points="35,71 42,66 47,79 34,88" fill="#FAF9F5" />
          <polygon points="64,71 57,66 53,79 65,88" fill="#EDEBE5" />
          {/* Retro geometric diamond-patterned 1970s tie */}
          <polygon points="46,79 54,79 58.5,104 43.5,104" fill="#6F7478" />
          <polygon points="44.5,73.5 55.5,73.5 53.5,81 46.5,81" fill="#5D6266" />
          <polygon points="45,73.5 50,76.5 46.5,81" fill="#464A4E" />
          {/* Geometric square/diamond retro tie pattern */}
          <polygon points="50,82 55.5,87 50,92 44.5,87" fill="#323539" />
          <polygon points="45.5,91 50,95.5 45.5,100 43.5,97" fill="#464A4E" />
          <polygon points="54.5,92 58,96.5 54,102 49.5,97" fill="#2A2D31" />
          <polygon points="50,85 52.8,87.5 50,90 47.2,87.5" fill="#9AA0A6" opacity="0.55" />
          {/* Suit lapels */}
          <path d="M23 76 L37 104 L25 104 L18 85 Z" fill="#2E3237" />
          <path d="M77 76 L63 104 L74 104 L82 85 Z" fill="#181A1D" />

          {/* Natural adult neck with soft 2-tone chin shadow */}
          <path d="M40.5 57 L40.5 72 C44.5 75.5 54.5 75.5 58.5 72 L58.5 57 Z" fill="#E3BC9E" />
          <path d="M40.5 57 C45 64 53 66 58.5 60 L58.5 68 C51 70 44 68 40.5 63 Z" fill="#C99C7C" />

          {/* Ears (viewer's left ear clearly visible from slight turn) */}
          <path d="M32 39 C26.5 38 26 47 30 51.5 C31.8 53.5 34.5 52 34.5 49" fill="#DEB393" />
          <path d="M29.8 42.5 C28 43.5 28.5 48.5 31 49" fill="#BC8D6E" opacity="0.6" />
          <path d="M68 40 C72.5 39 73 46 69.5 49.5" fill="#D4A685" />

          {/* Full 1970s chestnut-brown hair behind temples/ears */}
          <path d="M28 41 C26 24 33 13 50 12 C66 12 75 22 72 41 L67 42 L67 24 L33 24 L32 42 Z" fill="#4D3A2D" />

          {/* Slim longer oval-diamond adult face (slight 3/4 turn right) */}
          <path d="M32.5 35 C32.5 22 40 18 52 18 C64 18 69 25 69 38 C69 49 65.5 58.5 58 63.5 C53 66.8 46.5 66 41.5 61.5 C35 55.5 32.5 45.5 32.5 35 Z" fill="#F2CEB2" />
          {/* Soft 2-tone facial shading (left jaw/cheek shadow & forehead highlight) */}
          <path d="M34 36 C33 49 38 59 47 64.5 C40 60 36.5 50 37 39 C37.3 32 38 26 41 22 C36 26 34 31 34 36 Z" fill="#DDB08E" opacity="0.62" />
          <ellipse cx="56" cy="26" rx="9" ry="5" fill="#FADEC7" opacity="0.5" />
          {/* Soft smile cheek contour */}
          <path d="M45 48 C43.5 51.5 42.8 54 43 56" fill="none" stroke="#CFA182" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
          <path d="M62.5 47 C64.2 50 64.6 52.5 64 54.5" fill="none" stroke="#CFA182" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />

          {/* 1970s side-parted swept chestnut hair */}
          <path d="M29 36 C28 24 35 13 51 12 C64 11.5 73 19 72 34 C69 27 65 22 57 22 C48 22 40 25 34 29 C32 31 30.5 33.5 29 36 Z" fill="#5E4636" />
          <path d="M34 21 C45 14 58 14 67 21 C59 17 48 18 39 23 Z" fill="#7D614D" opacity="0.7" />
          <path d="M30 29 C31 23 36 18 43 16 C37 21 34 26 32 33 Z" fill="#413025" opacity="0.65" />

          {/* Natural light-brown eyebrows */}
          <path d="M40.5 36.2 Q45.5 34.4 50.2 35.8" fill="none" stroke="#6E523F" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M57 35.5 Q61.5 34 65.8 35.6" fill="none" stroke="#6E523F" strokeWidth="1.8" strokeLinecap="round" />
          {/* Soft brow-socket shadow */}
          <ellipse cx="45.5" cy="38.2" rx="4.5" ry="2.2" fill="#CFA180" opacity="0.35" />
          <ellipse cx="61.2" cy="38" rx="4.2" ry="2.2" fill="#CFA180" opacity="0.35" />
          {/* Small realistic deep-set eyes */}
          <path d="M41.8 39 Q45.5 36.8 49.5 39" fill="none" stroke="#8C644B" strokeWidth="0.95" strokeLinecap="round" opacity="0.8" />
          <path d="M57.5 38.7 Q61 36.8 64.5 38.7" fill="none" stroke="#8C644B" strokeWidth="0.95" strokeLinecap="round" opacity="0.8" />
          <ellipse cx="45.6" cy="39.4" rx="3" ry="1.6" fill="#FBF8F3" />
          <ellipse cx="61.1" cy="39.1" rx="2.8" ry="1.5" fill="#FBF8F3" />
          <circle cx="46" cy="39.4" r="1.2" fill="#3B4954" />
          <circle cx="61.4" cy="39.1" r="1.15" fill="#3B4954" />
          <circle cx="46" cy="39.4" r="0.6" fill="#181A1D" />
          <circle cx="61.4" cy="39.1" r="0.58" fill="#181A1D" />
          <circle cx="45.6" cy="38.9" r="0.4" fill="#FFFFFF" />
          <circle cx="61" cy="38.6" r="0.4" fill="#FFFFFF" />

          {/* Long sculpted straight nose with soft shadow */}
          <path d="M54 38 L57.5 47.2 Q54.5 49.6 50.8 47.8" fill="#E1B595" />
          <path d="M54.8 38.2 L56.8 46.2" fill="none" stroke="#F8DFC9" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
          <path d="M51.2 47.5 Q54.5 49.5 57.5 47.4" fill="none" stroke="#B68768" strokeWidth="1.1" strokeLinecap="round" />

          {/* Warm wide open smile showing teeth */}
          <path d="M46 53.5 Q54.5 53 62.5 52.3 C61.2 57.5 56.5 59.5 52.2 59.3 C48 59.1 46.5 56.5 46 53.5 Z" fill="#C47D6E" />
          <path d="M47.4 53.9 Q54.5 53.5 61.3 52.9 C60.5 55.4 57.8 56.4 54.2 56.4 C50.5 56.4 48.2 55.4 47.4 53.9 Z" fill="#FAF8F4" />
          <path d="M48 58.2 Q54 60.8 60.5 57.3" fill="none" stroke="#B87464" strokeWidth="0.9" opacity="0.65" />
          {/* Subtle chin & beauty-mark mole */}
          <path d="M50 61.8 Q53.5 62.6 56.5 61.6" fill="none" stroke="#CE9F7F" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
          <circle cx="44.2" cy="54.2" r="0.65" fill="#7D5841" opacity="0.7" />
        </g>
      );

    case 'gp_endgame_mage':
      // Магнус Карлсен — плоский взрослый стиль: естественные пропорции, без толстой обводки, тёмно-зелёный фон
      return (
        <g>
          {/* Solid dark-green background */}
          <rect x="0" y="0" width="100" height="100" fill="#26402B" />

          {/* Clean modern white collared jacket / shirt shoulders */}
          <path d="M2 104 C6 82 22 72 50 72 C78 72 94 82 98 104 Z" fill="#ECEEF2" />
          <path d="M2 104 C6 82 22 72 41 72 L36 104 Z" fill="#DCE1E8" />
          {/* Subtle collar & shoulder seam */}
          <polygon points="39,71 50,86 64,71 58,66 43,66" fill="#F8F9FB" />
          <path d="M41 74 L51 94 L62 73" fill="none" stroke="#CBD2DC" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="48,79 54,75 56,82 49,87" fill="#C9A8A8" opacity="0.35" />
          {/* Subtle dark navy/blue trim on shoulder */}
          <path d="M68 78 L88 94 L94 104 L78 104 L65 86 Z" fill="#E1E6EE" />
          <rect x="78" y="88" width="10" height="2" rx="1" transform="rotate(24 78 88)" fill="#1E3A8A" opacity="0.55" />

          {/* Solid adult neck with soft shadow */}
          <path d="M42 57 L42 74 C47 78 58 77 63 72 L63 57 Z" fill="#E2B99D" />
          <path d="M42 58 C46 65 55 67 63 60 L63 69 C55 72 47 71 42 66 Z" fill="#C89B7E" opacity="0.85" />

          {/* Clearly visible ear (viewer's right) */}
          <path d="M67.5 39 C73.5 37 74.5 47 69.5 52 C67.2 54 64.5 52.5 64.5 49" fill="#E2B698" />
          <path d="M69 42 C71.8 42.5 71.2 48.5 68 49" fill="#BD8E70" opacity="0.6" />

          {/* Shorter tapered side hair behind head */}
          <path d="M30 38 C28 24 35 14 52 13 C66 13 73 21 71 39 L65 40 L63 24 L35 24 Z" fill="#4E3F34" />

          {/* Broad sturdy Scandinavian jaw & rounded-square face (slight 3/4 turn left) */}
          <path d="M30.5 35 C30.5 22 38 18 50 18 C62 18 68.5 25 68.5 39 C68.5 52 63.5 63.5 50 66 C36.5 66.5 30.5 53 30.5 35 Z" fill="#F2D0B7" />
          {/* Soft 2-tone cheek & temple shading */}
          <path d="M58 28 C66 35 66.5 50 57 62 C61.5 55 62.5 43 60.5 33 Z" fill="#DCB295" opacity="0.58" />
          <ellipse cx="42" cy="28" rx="8.5" ry="4.5" fill="#FCE5D4" opacity="0.5" />
          <ellipse cx="38" cy="46.5" rx="4.5" ry="2.6" fill="#E29E8B" opacity="0.22" />
          <ellipse cx="56" cy="47.5" rx="4.8" ry="2.8" fill="#E29E8B" opacity="0.2" />

          {/* Light trimmed stubble beard & mustache (soft muted 2-tone flat shading) */}
          <path d="M31.2 48.5 C31.5 59 38.5 66.2 49.8 66.2 C60 66.2 66.8 59 67.6 47.5 C64.2 53.2 60 58 51.5 59 C41.5 60 35 55 31.2 48.5 Z" fill="#7D695B" opacity="0.45" />
          <path d="M33.5 56 C37 62.5 43 65.8 50 65.8 C57 65.8 62.5 62 65.2 54.5 C60.5 59.5 55.2 62 49.5 62 C43 62 37.8 59.5 33.5 56 Z" fill="#59473A" opacity="0.58" />
          {/* Soft stubble mustache */}
          <path d="M36 52.8 Q43.5 49.5 51.5 52.8 Q47 54 43.5 53.6 Q40 54 36 52.8 Z" fill="#5E4B3E" opacity="0.62" />

          {/* Iconic thick textured tousled quiff hair swept up & left */}
          <path d="M29 33 C25 27 25 20 30 16 C31 11 39 7 49 9 C56 9 64 12 69 19 C72 24 72 32 70 39 C67 34 64 28 58 25 C50 22 41 22 35 25 C32 27 30.5 30 29 33 Z" fill="#5A483B" />
          <path d="M29 19 C35 12 45 10 56 14 C48 14 39 16 32 22 Z" fill="#8A7463" opacity="0.68" />
          <path d="M34 22 C41 16 51 15 61 19 C53 19 44 20 36 25 Z" fill="#735E4E" opacity="0.6" />
          <path d="M62 21 C67 25 69 31 69 38 C66 34 64 29 61 25 Z" fill="#42342A" opacity="0.7" />

          {/* Strong straight medium-brown eyebrows */}
          <path d="M31.5 37.2 Q36.2 35.8 40.8 37" fill="none" stroke="#5A473A" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M47 36.8 Q52.5 35.2 57.5 36.8" fill="none" stroke="#5A473A" strokeWidth="2.1" strokeLinecap="round" />
          {/* Soft eyelid shadow */}
          <ellipse cx="36.2" cy="39.4" rx="4.2" ry="2.2" fill="#CFA182" opacity="0.38" />
          <ellipse cx="52" cy="39.2" rx="4.5" ry="2.2" fill="#CFA182" opacity="0.38" />
          {/* Small realistic calm eyes (gentle slightly downward gaze) */}
          <ellipse cx="36.4" cy="40.1" rx="2.9" ry="1.4" fill="#FBF8F3" />
          <ellipse cx="52" cy="39.9" rx="3.1" ry="1.45" fill="#FBF8F3" />
          <circle cx="36.2" cy="40.3" r="1.2" fill="#3D4F5C" />
          <circle cx="51.8" cy="40.1" r="1.25" fill="#3D4F5C" />
          <circle cx="36.2" cy="40.3" r="0.6" fill="#181A1D" />
          <circle cx="51.8" cy="40.1" r="0.62" fill="#181A1D" />
          <path d="M33.2 39.1 Q36.5 37.9 39.6 39.2" fill="none" stroke="#855E47" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />
          <path d="M48.6 38.9 Q52 37.6 55.6 39" fill="none" stroke="#855E47" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />

          {/* Straight nose angled gently left */}
          <path d="M42.2 39 L38.8 47.4 Q42.2 49.8 46.2 48" fill="#DFB293" />
          <path d="M41.8 39.2 L39.8 46.6" fill="none" stroke="#FCE3CE" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
          <path d="M39.2 47.6 Q42.5 49.5 46 47.9" fill="none" stroke="#B68768" strokeWidth="1.1" strokeLinecap="round" />

          {/* Relaxed slight half-smile showing hint of teeth */}
          <path d="M38.5 54.4 Q44.2 54.8 49.8 53.6 C48.8 56.5 45.8 58 42.6 57.9 C40 57.8 38.8 56.2 38.5 54.4 Z" fill="#BF7C70" />
          <path d="M39.6 54.7 Q44.2 55 48.6 54.1 C47.6 55.8 45.5 56.4 43.2 56.4 C41.2 56.4 40 55.7 39.6 54.7 Z" fill="#F8F6F2" />
          <path d="M41.5 59.5 Q44.2 60.4 46.8 59.4" fill="none" stroke="#4D3D31" strokeWidth="1.1" strokeLinecap="round" opacity="0.55" />
        </g>
      );

    case 'gp_blitz_ninja':
      // Хикару Накамура — плоский взрослый стиль: естественные пропорции, без толстой обводки, тёмно-зелёный фон
      return (
        <g>
          {/* Solid dark-green background */}
          <rect x="0" y="0" width="100" height="100" fill="#26402B" />

          {/* Signature royal-purple collared polo shirt */}
          <path d="M2 104 C5 81 21 72 50 72 C79 72 95 81 98 104 Z" fill="#6D28D9" />
          <path d="M62 73 C80 76 94 84 98 104 L68 104 C66 91 63 81 58 73 Z" fill="#5B21B6" />
          <path d="M2 104 C5 82 20 73 39 72 L34 104 Z" fill="#7C3AED" opacity="0.55" />
          {/* Polo shirt collar & buttoned placket */}
          <polygon points="36,70 43,66 51,83 34,82" fill="#7C3AED" />
          <polygon points="64,70 57,66 51,83 66,82" fill="#5B21B6" />
          <polygon points="43,72 51,85 57,72 51,70" fill="#E8BE9E" />
          <rect x="49.2" y="83" width="6.5" height="21" rx="1" fill="#5B21B6" />
          <circle cx="52.4" cy="91" r="1.4" fill="#DDD6FE" />
          <circle cx="52.4" cy="98.5" r="1.4" fill="#DDD6FE" />

          {/* Solid adult neck with soft shadow */}
          <path d="M40 57 L40 73 C45 77 56 77 61 73 L61 57 Z" fill="#DFB291" />
          <path d="M40 58 C44 65 53 67 61 60 L61 69 C53 72 45 71 40 66 Z" fill="#C49270" opacity="0.82" />

          {/* Neat ear clearly visible (viewer's left) */}
          <path d="M31.5 39 C26 38 25.5 47 29.5 51.5 C31.5 53.5 34.5 52 34.5 48.5" fill="#DFB190" />
          <path d="M29.4 42.5 C27.8 43.5 28.4 48.2 31 48.6" fill="#BC8B69" opacity="0.62" />

          {/* Dense jet-black hair volume around head */}
          <path d="M28.5 38 C26 24 33 13 50 12 C67 12 74 22 72 40 L67 40 L66 25 L33 25 L31 39 Z" fill="#18181B" />

          {/* Broad rounded-square face (slight 3/4 turn right) */}
          <path d="M31.5 35 C31.5 22 39 18 52 18 C64.5 18 69.5 25 69.5 39 C69.5 53 64 64 52 65.5 C39 65.5 31.5 53 31.5 35 Z" fill="#F0C6A4" />
          {/* Soft 2-tone cheek & temple shading */}
          <path d="M33.5 37 C32.5 49 38 60 47.5 64.5 C40 60 36.5 50 37 39 C37.3 32 38 26 41 22 C36 26 33.5 31 33.5 37 Z" fill="#D8A784" opacity="0.56" />
          <ellipse cx="56" cy="27" rx="9" ry="4.8" fill="#F9DAC0" opacity="0.45" />

          {/* Full neat short dark beard & mustache framing jaw cleanly */}
          <path d="M32 48 C32.2 59.5 39.5 66 51.8 66 C63 66 69 59 69.2 47 C66.2 53.5 62.5 58.2 53.5 59.2 C43 60.2 35.8 55 32 48 Z" fill="#27272A" opacity="0.88" />
          <path d="M34.5 55.5 C38 62.2 44.5 65.6 52 65.6 C59.2 65.6 64.5 61.5 67.2 54.2 C62.5 59.5 57.5 62 51.8 62 C44.5 62 38.8 59.2 34.5 55.5 Z" fill="#18181B" opacity="0.7" />
          {/* Trimmed dark mustache */}
          <path d="M44 52.8 Q52.5 49.6 61.5 52.8 Q57 54 52.5 53.5 Q48.2 54 44 52.8 Z" fill="#18181B" opacity="0.92" />

          {/* Thick jet-black swept side-parted hair */}
          <path d="M29 36 C27 23 35 12 52 12 C66 12 74 20 72 35 C69 27 65 23 57 22.5 C47 22 39 25 34 29 C32 31 30 33.5 29 36 Z" fill="#1E1E22" />
          <path d="M35 20 C45 14 58 14 67 21 C59 17 48 17 39 22 Z" fill="#3F3F46" opacity="0.65" />
          <path d="M31 28 C32 22 37 17 45 15 C39 20 35 25 33 32 Z" fill="#0F0F11" opacity="0.7" />

          {/* Thick straight dark eyebrows */}
          <path d="M40.2 36.6 Q45.2 35.2 50 36.4" fill="none" stroke="#18181B" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M56.8 36.2 Q61.2 35 65.5 36.3" fill="none" stroke="#18181B" strokeWidth="2.3" strokeLinecap="round" />
          {/* Soft eyelid shadow */}
          <ellipse cx="45.2" cy="39" rx="4.2" ry="2" fill="#CFA07E" opacity="0.34" />
          <ellipse cx="61" cy="38.8" rx="4" ry="2" fill="#CFA07E" opacity="0.34" />
          {/* Small realistic almond dark eyes */}
          <ellipse cx="45.4" cy="39.5" rx="3" ry="1.35" fill="#FBF8F3" />
          <ellipse cx="61" cy="39.3" rx="2.8" ry="1.3" fill="#FBF8F3" />
          <circle cx="46" cy="39.5" r="1.2" fill="#1F1916" />
          <circle cx="61.5" cy="39.3" r="1.15" fill="#1F1916" />
          <circle cx="45.6" cy="39" r="0.38" fill="#FFFFFF" />
          <circle cx="61.1" cy="38.8" r="0.38" fill="#FFFFFF" />
          <path d="M41.8 38.9 Q45.4 37.6 49 39" fill="none" stroke="#75523C" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />
          <path d="M57.6 38.7 Q61 37.5 64.2 38.8" fill="none" stroke="#75523C" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />

          {/* Medium straight rounded nose */}
          <path d="M54 38.5 L57.5 47 Q54 49.4 50 47.6" fill="#DDA985" />
          <path d="M54.6 38.8 L56.4 45.8" fill="none" stroke="#F8DCC4" strokeWidth="1.15" strokeLinecap="round" opacity="0.6" />
          <path d="M50.4 47.3 Q54 49.3 57.2 47.2" fill="none" stroke="#B38262" strokeWidth="1.1" strokeLinecap="round" />

          {/* Composed serious full closed lips */}
          <path d="M47 55.6 Q53 54.4 59 55.4 C57.2 58.2 52.5 58.8 47 55.6 Z" fill="#C28174" />
          <path d="M47 55.6 Q53 56.2 59 55.4" fill="none" stroke="#854E45" strokeWidth="1" strokeLinecap="round" />
        </g>
      );

    // =======================================================================
    // 4. ЗНАМЕНИТОСТИ
    // =======================================================================
    case 'celeb_actor':
      return (
        <g>
          {/* Tuxedo */}
          <HumanBase skin="#EDC09B" shirt="#1E293B" shirtAccent="#FFFFFF">
            <path d="M27 38 C28 16 42 12 56 13 C68 15 74 24 72 38 C66 28 54 26 42 29 C35 31 30 34 27 38 Z" fill="#292524" stroke={INK} strokeWidth="2.3" />
            {/* Cool movie star sunglasses */}
            <rect x="33" y="39" width="15" height="10.5" rx="3" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
            <rect x="52" y="39" width="15" height="10.5" rx="3" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
            <line x1="48" y1="43" x2="52" y2="43" stroke="#FACC15" strokeWidth="2.6" />
            <line x1="36" y1="41" x2="43" y2="47" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            <line x1="55" y1="41" x2="62" y2="47" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            {/* Charismatic grin */}
            <path d="M42 56 Q50 64 59 55 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Red bowtie */}
          <polygon points="50,74 39,69 39,79" fill="#EF4444" stroke={INK} strokeWidth="2" />
          <polygon points="50,74 61,69 61,79" fill="#EF4444" stroke={INK} strokeWidth="2" />
          {/* Clapperboard bottom-right */}
          <rect x="59" y="72" width="32" height="24" rx="3" fill="#1E293B" stroke={INK} strokeWidth="2.4" />
          <path d="M58 73 L90 66 L92 73 L60 80 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          <path d="M65 71 L68 78 M75 69 L78 76 M85 67 L88 74" stroke={INK} strokeWidth="3.2" />
        </g>
      );

    case 'celeb_chef':
      return (
        <g>
          {/* White chef jacket */}
          <HumanBase skin="#F4C5A3" shirt="#FFFFFF" shirtAccent="#EF4444">
            <Eyes lx={42} rx={58} y={48} r={3.1} mood="happy" />
            <Blush lx={35} rx={65} y={53} color="#F87171" />
            {/* Big curly chef mustache */}
            <path d="M50 56 C43 50 32 54 32 61 C39 63 46 60 50 58 C54 60 61 63 68 61 C68 54 57 50 50 56 Z" fill="#451A03" stroke={INK} strokeWidth="2.2" />
            <path d="M44 63 Q50 67 56 63" fill="#EF4444" stroke={INK} strokeWidth="1.6" />
          </HumanBase>
          {/* Tall iconic white chef toque */}
          <path
            d="M27 36 C18 28 22 14 35 16 C40 4 60 4 65 16 C78 14 82 28 73 36 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <rect x="27" y="29" width="46" height="10" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          {/* Wooden spoon peeking right */}
          <line x1="76" y1="98" x2="86" y2="62" stroke="#92400E" strokeWidth="5.5" strokeLinecap="round" />
          <ellipse cx="87" cy="56" rx="7" ry="10" fill="#B45309" stroke={INK} strokeWidth="2.3" transform="rotate(14 87 56)" />
        </g>
      );

    case 'celeb_astronaut':
      return (
        <g>
          {/* Floating stars */}
          <circle cx="14" cy="20" r="2.2" fill="#FFFFFF" />
          <circle cx="85" cy="18" r="2.6" fill="#FDE047" />
          <circle cx="18" cy="58" r="1.8" fill="#38BDF8" />
          {/* Spacesuit torso */}
          <path d="M10 104 C12 76 28 69 50 69 C72 69 88 76 90 104 Z" fill="#F8FAFC" stroke={INK} strokeWidth={SW} />
          <rect x="35" y="79" width="30" height="17" rx="4" fill="#CBD5E1" stroke={INK} strokeWidth="2.2" />
          <circle cx="43" cy="87.5" r="3" fill="#EF4444" stroke={INK} strokeWidth="1.2" />
          <circle cx="51" cy="87.5" r="3" fill="#22C55E" stroke={INK} strokeWidth="1.2" />
          <circle cx="59" cy="87.5" r="3" fill="#3B82F6" stroke={INK} strokeWidth="1.2" />
          {/* Neck ring */}
          <rect x="28" y="65" width="44" height="9" rx="4.5" fill="#94A3B8" stroke={INK} strokeWidth={SW} />
          {/* Round helmet */}
          <circle cx="50" cy="43" r="30" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          {/* Glowing starry visor */}
          <ellipse cx="50" cy="43" rx="22" ry="18" fill="#0F172A" stroke={INK} strokeWidth={SW} />
          <ellipse cx="50" cy="43" rx="18" ry="14" fill="#1D4ED8" opacity="0.55" />
          {/* Reflection */}
          <path d="M35 37 Q44 30 56 32" fill="none" stroke="#BAE6FD" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
          <circle cx="62" cy="45" r="2.2" fill="#FDE047" />
          <circle cx="40" cy="48" r="1.6" fill="#FFFFFF" />
        </g>
      );

    case 'celeb_scientist':
      return (
        <g>
          <HumanBase skin="#F4CBB0" shirt="#FFFFFF" shirtAccent="#10B981">
            {/* Wild spiky hair */}
            <path d="M18 44 L10 30 L24 27 L18 12 L35 19 L46 5 L55 18 L70 8 L69 24 L86 22 L76 35 L88 45 L72 46 C69 30 60 26 50 26 C40 26 31 30 28 46 Z" fill="#F8FAFC" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            {/* Big green lab goggles */}
            <circle cx="41" cy="45" r="9" fill="#DCFCE7" stroke={INK} strokeWidth={SW} />
            <circle cx="59" cy="45" r="9" fill="#DCFCE7" stroke={INK} strokeWidth={SW} />
            <circle cx="41" cy="45" r="3.4" fill={INK} />
            <circle cx="59" cy="45" r="3.4" fill={INK} />
            <circle cx="40" cy="43.8" r="1.2" fill="#FFFFFF" />
            <circle cx="58" cy="43.8" r="1.2" fill="#FFFFFF" />
            <line x1="50" y1="45" x2="50" y2="45" stroke={INK} strokeWidth="3" />
            <path d="M41 59 Q50 67 59 58" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          </HumanBase>
          {/* Bubbling neon green flask bottom-right */}
          <path d="M74 58 L82 58 L82 70 L93 92 Q95 97 89 97 L67 97 Q61 97 63 92 L74 70 Z" fill="#DCFCE7" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M67 82 L89 82 L92 92 Q93 95 89 95 L67 95 Q63 95 64 92 Z" fill="#4ADE80" />
          <circle cx="75" cy="52" r="3.5" fill="#A3E635" stroke={INK} strokeWidth="1.8" />
          <circle cx="83" cy="46" r="2.6" fill="#A3E635" stroke={INK} strokeWidth="1.6" />
        </g>
      );

    case 'celeb_artist':
      return (
        <g>
          <HumanBase skin="#F5CBAE" shirt="#1E293B" shirtAccent="#F8FAFC">
            {/* Horizontal striped artist shirt hint */}
            <line x1="22" y1="84" x2="78" y2="84" stroke="#F8FAFC" strokeWidth="4" />
            <line x1="18" y1="95" x2="82" y2="95" stroke="#F8FAFC" strokeWidth="4" />
            <Eyes lx={42} rx={58} y={46} r={3} mood="happy" />
            {/* Pointy French mustache */}
            <path d="M50 55 C42 50 35 55 32 52 C35 61 44 60 50 57 C56 60 65 61 68 52 C65 55 58 50 50 55 Z" fill="#451A03" stroke={INK} strokeWidth="2" />
            <path d="M44 62 Q50 65 56 62" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          </HumanBase>
          {/* Classic red beret */}
          <ellipse cx="47" cy="23" rx="28" ry="12" fill="#EF4444" stroke={INK} strokeWidth={SW} transform="rotate(-10 47 23)" />
          <rect x="44" y="9" width="6" height="6" rx="2" fill="#B91C1C" stroke={INK} strokeWidth="2" />
          {/* Colorful wooden palette bottom-right */}
          <ellipse cx="74" cy="84" rx="20" ry="15" fill="#FDE68A" stroke={INK} strokeWidth={SW} transform="rotate(-12 74 84)" />
          <circle cx="64" cy="81" r="3.5" fill="#EF4444" stroke={INK} strokeWidth="1.2" />
          <circle cx="71" cy="75" r="3.5" fill="#3B82F6" stroke={INK} strokeWidth="1.2" />
          <circle cx="80" cy="76" r="3.5" fill="#22C55E" stroke={INK} strokeWidth="1.2" />
          <circle cx="85" cy="84" r="3.5" fill="#A855F7" stroke={INK} strokeWidth="1.2" />
          <circle cx="73" cy="89" r="3.2" fill="#78350F" />
        </g>
      );

    case 'celeb_designer':
      return (
        <g>
          <HumanBase skin="#F4CEB6" shirt="#1E1B4B" shirtAccent="#F43F5E">
            {/* Chic bob haircut */}
            <path d="M25 48 C23 20 35 14 50 14 C65 14 77 20 75 48 L74 66 L26 66 Z" fill="#0F172A" stroke={INK} strokeWidth={SW} />
            <ellipse cx="50" cy="48" rx="20" ry="21" fill="#F4CEB6" stroke={INK} strokeWidth={SW} />
            <path d="M29 42 C32 25 47 22 62 28 C67 30 70 35 71 42 C60 32 45 31 29 42 Z" fill="#0F172A" />
            {/* Cat-eye chic sunglasses/glasses */}
            <path d="M31 40 L48 42 L46 50 Q38 52 33 47 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
            <path d="M69 40 L52 42 L54 50 Q62 52 67 47 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
            <line x1="48" y1="43" x2="52" y2="43" stroke={INK} strokeWidth="2.4" />
            <circle cx="40" cy="45" r="2.2" fill={INK} />
            <circle cx="60" cy="45" r="2.2" fill={INK} />
            <path d="M44 58 Q50 61 56 57" fill="none" stroke="#E11D48" strokeWidth="2.8" strokeLinecap="round" />
          </HumanBase>
          {/* Stylish bright scarf */}
          <path d="M30 70 Q50 86 70 70 L74 82 Q50 96 26 82 Z" fill="#FDE047" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          {/* Golden scissors bottom-right */}
          <g transform="rotate(-20 77 78)">
            <line x1="72" y1="60" x2="80" y2="82" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
            <line x1="82" y1="60" x2="74" y2="82" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
            <circle cx="71" cy="86" r="5" fill="none" stroke="#FACC15" strokeWidth="3.2" />
            <circle cx="83" cy="86" r="5" fill="none" stroke="#FACC15" strokeWidth="3.2" />
          </g>
        </g>
      );

    // =======================================================================
    // 5. СПОРТСМЕНЫ
    // =======================================================================
    case 'athlete_footballer':
      return (
        <g>
          <HumanBase skin="#EDC19E" shirt="#16A34A" shirtAccent="#FFFFFF">
            {/* Athletic short hair */}
            <path d="M28 40 C28 19 42 15 53 16 C65 17 73 26 72 40 C66 30 57 29 48 30 C39 31 33 34 28 40 Z" fill="#451A03" stroke={INK} strokeWidth="2.3" />
            <Eyes lx={42} rx={58} y={45} r={3.1} mood="happy" />
            <path d="M43 55 Q50 63 57 55 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Prominent Classic Soccer Ball bottom-right */}
          <circle cx="76" cy="80" r="17" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <polygon points="76,72 83,77 80,85 72,85 69,77" fill="#0F172A" />
          <line x1="76" y1="72" x2="76" y2="63" stroke={INK} strokeWidth="2.2" />
          <line x1="83" y1="77" x2="91" y2="73" stroke={INK} strokeWidth="2.2" />
          <line x1="80" y1="85" x2="86" y2="92" stroke={INK} strokeWidth="2.2" />
          <line x1="72" y1="85" x2="66" y2="92" stroke={INK} strokeWidth="2.2" />
          <line x1="69" y1="77" x2="61" y2="73" stroke={INK} strokeWidth="2.2" />
        </g>
      );

    case 'athlete_basketballer':
      return (
        <g>
          <HumanBase skin="#8D5524" shirt="#2563EB" shirtAccent="#FDE047">
            {/* Curly hair + ponytail */}
            <g fill="#1E1B18" stroke={INK} strokeWidth="2">
              <circle cx="32" cy="24" r="9" />
              <circle cx="50" cy="18" r="11" />
              <circle cx="68" cy="24" r="9" />
            </g>
            {/* White athletic headband */}
            <rect x="27" y="29" width="46" height="7" rx="3.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
            <Eyes lx={42} rx={58} y={46} r={3.1} mood="happy" />
            <path d="M43 56 Q50 64 57 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Prominent Orange Basketball bottom-right */}
          <circle cx="76" cy="80" r="17" fill="#F97316" stroke={INK} strokeWidth={SW} />
          <path d="M59 80 H93 M76 63 V97 M64 68 Q76 80 64 92 M88 68 Q76 80 88 92" fill="none" stroke={INK} strokeWidth="2.2" />
        </g>
      );

    case 'athlete_boxer':
      return (
        <g>
          <HumanBase skin="#E4B08B" shirt="#1E293B" shirtAccent="#EF4444">
            {/* Boxer protective headgear */}
            <path d="M24 44 C22 18 36 12 50 12 C64 12 78 18 76 44 L73 56 L66 56 L66 36 C56 32 44 32 34 36 L34 56 L27 56 Z" fill="#DC2626" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            <Eyes lx={42} rx={58} y={45} r={3.1} mood="focused" />
            <path d="M43 57 L57 56" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          </HumanBase>
          {/* Big shiny red boxing glove bottom-right */}
          <path d="M58 76 C56 60 72 56 85 62 C94 67 95 82 86 90 L64 90 C57 86 56 81 58 76 Z" fill="#EF4444" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M56 76 C54 70 61 68 65 74 L65 86 C60 88 56 84 56 76 Z" fill="#DC2626" stroke={INK} strokeWidth="2.2" />
          <rect x="64" y="88" width="22" height="10" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
        </g>
      );

    case 'athlete_tennis':
      return (
        <g>
          {/* Tennis racket behind/right */}
          <g transform="rotate(24 77 56)">
            <ellipse cx="77" cy="40" rx="14" ry="18" fill="none" stroke="#F43F5E" strokeWidth="4.5" />
            <ellipse cx="77" cy="40" rx="14" ry="18" fill="none" stroke={INK} strokeWidth="1.6" />
            <path d="M68 28 V52 M77 22 V58 M86 28 V52 M64 34 H90 M64 46 H90" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.85" />
            <rect x="74" y="57" width="6" height="24" rx="2" fill="#1E293B" stroke={INK} strokeWidth="1.8" />
          </g>
          <HumanBase skin="#F6CEB2" shirt="#FFFFFF" shirtAccent="#EC4899">
            <path d="M27 38 C28 19 42 15 54 16 C66 17 72 26 72 38 Z" fill="#FDE047" stroke={INK} strokeWidth="2.2" />
            {/* Sport visor */}
            <path d="M24 34 L76 34 C76 26 64 23 50 23 C36 23 24 26 24 34 Z" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
            <path d="M23 33 Q50 40 77 33" fill="none" stroke="#EC4899" strokeWidth="4.5" strokeLinecap="round" />
            <Eyes lx={42} rx={58} y={46} r={3} mood="happy" />
            <Blush lx={35} rx={65} y={52} />
            <path d="M43 56 Q50 62 57 56" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Neon tennis ball bottom-left */}
          <circle cx="22" cy="82" r="12" fill="#BEF264" stroke={INK} strokeWidth={SW} />
          <path d="M13 76 Q22 82 13 88 M31 76 Q22 82 31 88" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
        </g>
      );

    case 'athlete_swimmer':
      return (
        <g>
          {/* Water droplets */}
          <path d="M18 28 Q23 18 23 28 Q23 34 18 34 Q13 34 18 28 Z" fill="#E0F2FE" stroke={INK} strokeWidth="1.6" />
          <path d="M84 36 Q88 28 88 36 Q88 41 84 41 Q80 41 84 36 Z" fill="#E0F2FE" stroke={INK} strokeWidth="1.6" />
          <HumanBase skin="#F0C29F" shirt="#0284C7" shirtAccent="#38BDF8">
            {/* Tight swim cap */}
            <path d="M27 42 C25 18 39 14 50 14 C61 14 75 18 73 42 C65 34 35 34 27 42 Z" fill="#0EA5E9" stroke={INK} strokeWidth={SW} />
            {/* Big swimming goggles pushed onto forehead/eyes */}
            <rect x="30" y="37" width="18" height="12" rx="6" fill="#38BDF8" stroke={INK} strokeWidth={SW} />
            <rect x="52" y="37" width="18" height="12" rx="6" fill="#38BDF8" stroke={INK} strokeWidth={SW} />
            <line x1="48" y1="43" x2="52" y2="43" stroke={INK} strokeWidth="3" />
            <line x1="34" y1="40" x2="41" y2="46" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <line x1="56" y1="40" x2="63" y2="46" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <path d="M43 57 Q50 64 57 57" fill="#FFFFFF" stroke={INK} strokeWidth="2.1" />
          </HumanBase>
          {/* Water wave across very bottom */}
          <path d="M0 90 Q25 82 50 90 T100 90 V104 H0 Z" fill="#38BDF8" stroke={INK} strokeWidth="2.2" />
          <path d="M0 96 Q25 88 50 96 T100 96" fill="none" stroke="#E0F2FE" strokeWidth="2.5" />
        </g>
      );

    case 'athlete_runner':
      return (
        <g>
          {/* Speed lines */}
          <line x1="6" y1="36" x2="20" y2="36" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="4" y1="46" x2="17" y2="46" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="8" y1="56" x2="21" y2="56" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
          <HumanBase skin="#A96E4B" shirt="#16A34A" shirtAccent="#FDE047">
            <path d="M27 38 C28 19 42 15 53 16 C65 17 72 26 72 38 Z" fill="#1E1B18" stroke={INK} strokeWidth="2.2" />
            {/* Yellow runner sweatband */}
            <rect x="27" y="29" width="46" height="7" rx="3.5" fill="#FDE047" stroke={INK} strokeWidth="2.2" />
            <Eyes lx={42} rx={58} y={46} r={3.1} mood="focused" />
            <path d="M43 56 Q50 63 57 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Gold winner medal on neck */}
          <path d="M38 71 L50 86 L62 71" fill="none" stroke="#EF4444" strokeWidth="5.5" strokeLinejoin="round" />
          <circle cx="50" cy="89" r="9.5" fill="#FACC15" stroke={INK} strokeWidth={SW} />
          <polygon points="50,83 52,87 56,87.5 53,90.5 54,94.5 50,92.5 46,94.5 47,90.5 44,87.5 48,87" fill="#FFFFFF" />
        </g>
      );

  }
};

export const BotAvatar: React.FC<BotAvatarProps> = ({
  bot,
  className = 'w-12 h-12 rounded-[8px]',
  dimmed = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `bot-bg-${uid}`;
  const cfg = bot.avatar;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`shrink-0 overflow-hidden select-none ${
        dimmed ? 'grayscale opacity-55 contrast-90' : ''
      } ${className}`}
      role="img"
      aria-label={bot.name}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={cfg.bgFrom} />
          <stop offset="100%" stopColor={cfg.bgTo} />
        </linearGradient>
      </defs>

      <rect width="100" height="100" fill={`url(#${gradId})`} />
      {/* Subtle bright comic halo behind character for crisp separation at thumbnail sizes */}
      <circle cx="50" cy="48" r="39" fill="#FFFFFF" opacity="0.14" />

      <PortraitArtwork variant={cfg.variant} />
    </svg>
  );
};
