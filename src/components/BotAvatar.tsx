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
    // 3. ЗВЁЗДЫ ШАХМАТ
    // =======================================================================
    case 'chess_prodigy':
      return (
        <g>
          <HumanBase skin="#FDE0CB" shirt="#0284C7" shirtAccent="#FDE047">
            {/* Boyish fluffy hair */}
            <path d="M27 42 C25 22 39 14 52 15 C64 16 74 26 72 42 C66 32 58 31 50 31 C40 31 33 34 27 42 Z" fill="#B45309" stroke={INK} strokeWidth="2.3" />
            <circle cx="38" cy="51" r="1.1" fill="#B45309" opacity="0.5" />
            <circle cx="62" cy="51" r="1.1" fill="#B45309" opacity="0.5" />
            <Blush lx={35} rx={65} y={53} />
            <Eyes lx={42} rx={58} y={46} r={3.3} mood="wide" />
            <path d="M42 56 Q50 64 58 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Prominent Chess Knight figure held bottom-right */}
          <path
            d="M66 96 L88 96 L88 90 L83 87 C84 74 82 64 73 59 L74 54 L67 59 L62 68 L69 72 L66 77 L69 87 L66 90 Z"
            fill="#FDE047"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="71" cy="64" r="1.8" fill={INK} />
        </g>
      );

    case 'chess_gm':
      return (
        <g>
          {/* Sharp dark suit + white shirt + green Knightly tie */}
          <path d="M12 104 C13 76 28 69 50 69 C72 69 87 76 88 104 Z" fill="#0F172A" stroke={INK} strokeWidth={SW} />
          <polygon points="37,70 50,96 63,70" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          <polygon points="47,72 53,72 55,93 50,100 45,93" fill="#81B64C" stroke={INK} strokeWidth="2" />
          {/* Head */}
          <rect x="43" y="62" width="14" height="12" rx="4" fill="#F0C5A4" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="45" rx="21.5" ry="22.5" fill="#F0C5A4" stroke={INK} strokeWidth={SW} />
          {/* Slicked-back dark hair */}
          <path d="M28 40 C27 19 40 13 54 14 C67 15 73 24 72 40 C65 29 54 26 42 29 C35 31 31 34 28 40 Z" fill="#1E293B" stroke={INK} strokeWidth="2.4" />
          <Eyes lx={42} rx={58} y={45} r={3} mood="focused" />
          <path d="M44 56 Q51 58 57 54" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          {/* Golden Rook badge/piece bottom-right */}
          <path d="M68 96 L88 96 L88 90 L84 86 L84 71 L88 67 L88 60 L82 60 L82 64 L79 64 L79 60 L75 60 L75 64 L72 64 L72 60 L68 60 L68 67 L72 71 L72 86 L68 90 Z" fill="#FACC15" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
        </g>
      );

    case 'chess_endgame_queen':
      return (
        <g>
          <HumanBase skin="#F9D5BD" shirt="#6B21A8" shirtAccent="#FACC15">
            {/* Dark elegant hair */}
            <path d="M27 46 C24 22 36 16 50 16 C64 16 76 22 73 46 L73 68 L27 68 Z" fill="#1E1B4B" stroke={INK} strokeWidth="2.3" />
            <ellipse cx="50" cy="48" rx="20.5" ry="21" fill="#F9D5BD" stroke={INK} strokeWidth={SW} />
            <path d="M30 40 C34 28 46 27 56 30 C64 32 69 36 70 40 C62 34 50 33 38 37 Z" fill="#1E1B4B" />
            <Eyes lx={42} rx={58} y={47} r={3} mood="happy" />
            <Blush lx={36} rx={64} y={53} color="#F472B6" />
            <path d="M44 57 Q50 61 57 56" fill="none" stroke="#9F1239" strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Large golden queen crown */}
          <path d="M28 29 L26 11 L40 20 L50 6 L60 20 L74 11 L72 29 Z" fill="#FACC15" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="26" cy="10" r="3" fill="#FACC15" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="5.5" r="3.4" fill="#FDE047" stroke={INK} strokeWidth="1.8" />
          <circle cx="74" cy="10" r="3" fill="#FACC15" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="23" r="2.8" fill="#EC4899" stroke={INK} strokeWidth="1.5" />
          {/* Chess queen silhouette on bottom right */}
          <path d="M68 96 L88 96 L86 89 L89 72 L81 79 L78 69 L75 79 L67 72 L70 89 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      );

    case 'chess_attack_master':
      return (
        <g>
          {/* Stylized flame burst behind */}
          <path d="M12 68 C8 46 22 38 18 22 C30 28 36 16 48 6 C58 18 68 12 72 24 C84 20 92 40 86 68 Z" fill="#F97316" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M22 68 C22 48 34 36 48 20 C62 34 74 44 76 68 Z" fill="#FACC15" />
          <HumanBase skin="#E8B088" shirt="#7F1D1D" shirtAccent="#FDE047">
            <path d="M27 40 L28 24 L42 18 L52 24 L65 18 L72 28 L72 40 C65 32 56 30 48 31 C40 31 33 34 27 40 Z" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
            <Eyes lx={42} rx={58} y={46} r={3.2} mood="focused" />
            <path d="M41 58 Q50 53 59 58" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          </HumanBase>
        </g>
      );

    case 'chess_professor':
      return (
        <g>
          <HumanBase skin="#F2C8AA" shirt="#0F766E" shirtAccent="#FEF3C7">
            {/* Fluffy white professor hair */}
            <g fill="#FFFFFF" stroke={INK} strokeWidth="2.3">
              <circle cx="25" cy="40" r="9.5" />
              <circle cx="75" cy="40" r="9.5" />
              <circle cx="32" cy="24" r="9" />
              <circle cx="68" cy="24" r="9" />
            </g>
            {/* Big round spectacles */}
            <Eyes lx={42} rx={58} y={44} r={2.8} mood="happy" />
            <g fill="none" stroke={INK} strokeWidth="2.6">
              <circle cx="42" cy="44" r="7.5" />
              <circle cx="58" cy="44" r="7.5" />
              <line x1="49.5" y1="44" x2="50.5" y2="44" />
            </g>
            {/* Bushy white beard + mustache */}
            <path d="M27 50 C26 70 36 80 50 80 C64 80 74 70 73 50 C66 57 58 58 50 58 C42 58 34 57 27 50 Z" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
            <path d="M35 55 Q43 50 50 54 Q57 50 65 55" fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M44 61 Q50 65 56 61" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          </HumanBase>
          {/* Open book bottom-right */}
          <path d="M60 80 L76 76 L92 80 L92 98 L76 94 L60 98 Z" fill="#FEF3C7" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <line x1="76" y1="76" x2="76" y2="94" stroke={INK} strokeWidth="2.2" />
        </g>
      );

    case 'chess_blitz_champ':
      return (
        <g>
          {/* Lightning bolt */}
          <polygon points="18,12 28,12 22,28 31,28 14,50 19,32 10,32" fill="#FDE047" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <HumanBase skin="#F7D2BA" shirt="#365314" shirtAccent="#BEF264">
            {/* Dynamic ponytail */}
            <path d="M66 26 C80 20 88 32 82 48 C76 44 72 38 66 36 Z" fill="#7C2D12" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
            <path d="M28 40 C28 19 42 15 54 16 C66 17 72 26 72 40 C65 31 55 29 45 31 C36 33 31 36 28 40 Z" fill="#7C2D12" stroke={INK} strokeWidth="2.3" />
            <Eyes lx={42} rx={58} y={45} r={3.1} mood="focused" />
            <path d="M44 56 Q50 61 57 55" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Mini gold crown */}
          <path d="M36 20 L38 8 L45 15 L50 5 L55 15 L62 8 L64 20 Z" fill="#FACC15" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Big golden stopwatch bottom-right */}
          <circle cx="75" cy="79" r="14" fill="#FACC15" stroke={INK} strokeWidth={SW} />
          <circle cx="75" cy="79" r="10" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
          <rect x="71" y="61" width="8" height="4" rx="1.5" fill="#FACC15" stroke={INK} strokeWidth="1.8" />
          <path d="M75 79 L75 72 M75 79 L81 81" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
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

    // =======================================================================
    // 6. МУЗЫКАНТЫ
    // =======================================================================
    case 'musician_rapper':
      return (
        <g>
          <HumanBase skin="#7C4D30" shirt="#111827">
            {/* Sideways snapback cap */}
            <path d="M27 35 C27 16 40 12 52 13 C64 14 73 22 73 35 Z" fill="#DC2626" stroke={INK} strokeWidth={SW} />
            <path d="M52 29 L88 26 L86 34 L50 35 Z" fill="#B91C1C" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            {/* Cool shades */}
            <rect x="34" y="40" width="14" height="10" rx="3" fill="#0F172A" stroke="#FACC15" strokeWidth="2" />
            <rect x="52" y="40" width="14" height="10" rx="3" fill="#0F172A" stroke="#FACC15" strokeWidth="2" />
            <line x1="48" y1="45" x2="52" y2="45" stroke="#FACC15" strokeWidth="2.4" />
            <path d="M43 58 Q51 60 58 55" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </HumanBase>
          {/* Chunky gold chain */}
          <path d="M31 74 Q50 96 69 74" fill="none" stroke="#FACC15" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M31 74 Q50 96 69 74" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 4" />
          <circle cx="50" cy="89" r="5" fill="#FDE047" stroke={INK} strokeWidth="2" />
          {/* Handheld stage mic */}
          <rect x="74" y="64" width="8" height="28" rx="3" fill="#1E293B" stroke={INK} strokeWidth="2.2" transform="rotate(-18 78 78)" />
          <circle cx="72" cy="59" r="8.5" fill="#CBD5E1" stroke={INK} strokeWidth={SW} />
          <path d="M65 59 H79 M72 52 V66" stroke={INK} strokeWidth="1.5" />
        </g>
      );

    case 'musician_guitarist':
      return (
        <g>
          {/* Electric guitar neck peeking diagonally */}
          <g transform="rotate(36 62 56)">
            <rect x="72" y="4" width="8" height="68" fill="#B45309" stroke={INK} strokeWidth="2.2" />
            <rect x="69" y="0" width="14" height="14" rx="2" fill="#EF4444" stroke={INK} strokeWidth="2.2" />
          </g>
          <HumanBase skin="#F4C7A5" shirt="#18181B" shirtAccent="#EF4444">
            {/* Wild rock spiky hair */}
            <path d="M23 44 L14 28 L28 24 L25 9 L42 18 L52 4 L60 18 L76 10 L72 28 L86 32 L73 45 C68 32 58 29 50 29 C42 29 32 32 23 44 Z" fill="#111827" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            <Eyes lx={42} rx={58} y={46} r={3.2} mood="wink" />
            <path d="M41 56 Q50 66 59 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
          </HumanBase>
          {/* Prominent red electric guitar body across bottom */}
          <path d="M18 90 C18 74 34 72 44 80 L60 72 L76 80 C84 85 82 100 66 100 H26 C18 100 18 95 18 90 Z" fill="#EF4444" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <line x1="28" y1="88" x2="72" y2="88" stroke="#FFFFFF" strokeWidth="2.2" />
        </g>
      );

    case 'musician_dj':
      return (
        <g>
          <HumanBase skin="#E4B490" shirt="#312E81" shirtAccent="#22D3EE">
            <path d="M28 40 C28 19 42 15 53 16 C65 17 72 26 72 40 Z" fill="#0F172A" stroke={INK} strokeWidth="2.2" />
            {/* Cyan DJ sunglasses */}
            <rect x="33" y="40" width="15" height="10" rx="2" fill="#22D3EE" stroke={INK} strokeWidth="2.2" />
            <rect x="52" y="40" width="15" height="10" rx="2" fill="#22D3EE" stroke={INK} strokeWidth="2.2" />
            <line x1="48" y1="45" x2="52" y2="45" stroke={INK} strokeWidth="2.6" />
            <path d="M43 57 Q50 62 58 56" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            {/* Big neon DJ headphones */}
            <path d="M23 47 C23 13 38 9 50 9 C62 9 77 13 77 47" fill="none" stroke="#22D3EE" strokeWidth="6" />
            <rect x="16" y="36" width="12" height="22" rx="6" fill="#0F172A" stroke="#22D3EE" strokeWidth="3" />
            <rect x="72" y="36" width="12" height="22" rx="6" fill="#0F172A" stroke="#22D3EE" strokeWidth="3" />
          </HumanBase>
          {/* Prominent DJ Vinyl Turntable at bottom */}
          <rect x="14" y="76" width="72" height="24" rx="5" fill="#1E293B" stroke={INK} strokeWidth={SW} />
          <circle cx="38" cy="88" r="10.5" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
          <circle cx="38" cy="88" r="4" fill="#22D3EE" />
          <circle cx="64" cy="88" r="10.5" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
          <circle cx="64" cy="88" r="4" fill="#EC4899" />
        </g>
      );

    case 'musician_pianist':
      return (
        <g>
          {/* Musical notes */}
          <path d="M18 32 V18 L28 15 V29" fill="none" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="15.5" cy="32" r="3" fill="#FDE047" />
          <circle cx="25.5" cy="29" r="3" fill="#FDE047" />
          {/* Classic hair bun */}
          <circle cx="50" cy="14" r="11" fill="#1E1B18" stroke={INK} strokeWidth={SW} />
          <HumanBase skin="#F8D7C0" shirt="#312E81" shirtAccent="#F8FAFC">
            <path d="M28 42 C28 21 42 17 50 17 C58 17 72 21 72 42 C64 31 56 29 50 32 C44 29 36 31 28 42 Z" fill="#1E1B18" stroke={INK} strokeWidth="2.3" />
            <Blush lx={35} rx={65} y={51} color="#F472B6" />
            <Eyes lx={42} rx={58} y={45} r={3} mood="happy" />
            <path d="M44 55 Q50 61 56 55" fill="none" stroke="#9F1239" strokeWidth="2.4" strokeLinecap="round" />
          </HumanBase>
          {/* Unmistakable Piano Keys spanning bottom */}
          <rect x="6" y="76" width="88" height="24" rx="4" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <line x1="18.5" y1="76" x2="18.5" y2="100" stroke={INK} strokeWidth="1.8" />
          <line x1="31" y1="76" x2="31" y2="100" stroke={INK} strokeWidth="1.8" />
          <line x1="43.5" y1="76" x2="43.5" y2="100" stroke={INK} strokeWidth="1.8" />
          <line x1="56" y1="76" x2="56" y2="100" stroke={INK} strokeWidth="1.8" />
          <line x1="68.5" y1="76" x2="68.5" y2="100" stroke={INK} strokeWidth="1.8" />
          <line x1="81" y1="76" x2="81" y2="100" stroke={INK} strokeWidth="1.8" />
          <rect x="14.5" y="76" width="8" height="14" rx="1" fill="#0F172A" />
          <rect x="27" y="76" width="8" height="14" rx="1" fill="#0F172A" />
          <rect x="52" y="76" width="8" height="14" rx="1" fill="#0F172A" />
          <rect x="64.5" y="76" width="8" height="14" rx="1" fill="#0F172A" />
          <rect x="77" y="76" width="8" height="14" rx="1" fill="#0F172A" />
        </g>
      );

    case 'musician_drummer':
      return (
        <g>
          {/* Crossed drumsticks behind head */}
          <line x1="12" y1="12" x2="86" y2="86" stroke="#FDE68A" strokeWidth="6" strokeLinecap="round" />
          <line x1="88" y1="12" x2="14" y2="86" stroke="#FDE68A" strokeWidth="6" strokeLinecap="round" />
          <line x1="12" y1="12" x2="86" y2="86" stroke={INK} strokeWidth="1.8" opacity="0.35" strokeLinecap="round" />
          <line x1="88" y1="12" x2="14" y2="86" stroke={INK} strokeWidth="1.8" opacity="0.35" strokeLinecap="round" />
          <circle cx="13" cy="13" r="4.5" fill="#FDE047" stroke={INK} strokeWidth="2" />
          <circle cx="87" cy="13" r="4.5" fill="#FDE047" stroke={INK} strokeWidth="2" />
          <HumanBase skin="#E9BA94" shirt="#D97706" shirtAccent="#1E293B">
            <path d="M27 38 C28 19 42 15 53 16 C65 17 72 26 72 38 Z" fill="#451A03" stroke={INK} strokeWidth="2.2" />
            {/* Red rock bandana */}
            <rect x="27" y="28" width="46" height="8" rx="3" fill="#EF4444" stroke={INK} strokeWidth={SW} />
            <circle cx="50" cy="32" r="2.2" fill="#FFFFFF" />
            <Eyes lx={42} rx={58} y={46} r={3.1} mood="happy" />
            <path d="M42 56 Q50 65 58 56 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
          </HumanBase>
          {/* Snare drum peeking at bottom */}
          <ellipse cx="50" cy="88" rx="28" ry="8" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <rect x="22" y="88" width="56" height="14" fill="#EF4444" stroke={INK} strokeWidth={SW} />
        </g>
      );

    case 'musician_singer':
      return (
        <g>
          {/* Sparkle stars */}
          <polygon points="18,16 20,22 26,24 20,26 18,32 16,26 10,24 16,22" fill="#FDE047" />
          <polygon points="82,14 84,19 89,21 84,23 82,28 80,23 75,21 80,19" fill="#FDE047" />
          <HumanBase skin="#F4C7A5" shirt="#DB2777" shirtAccent="#FDE047">
            {/* Glamorous wavy hair */}
            <path d="M22 46 C20 18 35 12 50 12 C65 12 80 18 78 46 C80 68 78 80 72 86 L28 86 C22 80 20 68 22 46 Z" fill="#4C1D95" stroke={INK} strokeWidth={SW} />
            <ellipse cx="50" cy="46" rx="20.5" ry="21.5" fill="#F4C7A5" stroke={INK} strokeWidth={SW} />
            <path d="M29 40 C32 25 46 22 60 27 C67 30 70 35 71 42 C63 32 50 30 37 36 Z" fill="#4C1D95" />
            <Blush lx={36} rx={64} y={51} color="#FB7185" />
            <Eyes lx={42} rx={58} y={45} r={3.1} mood="happy" />
            {/* Singing open happy mouth */}
            <ellipse cx="50" cy="57" rx="5.8" ry="4.5" fill="#E11D48" stroke={INK} strokeWidth="2.1" />
          </HumanBase>
          {/* Prominent sparkly stage microphone on stand */}
          <line x1="72" y1="74" x2="78" y2="104" stroke="#1E293B" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="69" cy="64" r="10.5" fill="#FDE047" stroke={INK} strokeWidth={SW} />
          <path d="M60 64 H78 M69 55 V73" stroke="#CA8A04" strokeWidth="2" />
          <circle cx="65" cy="60" r="2.2" fill="#FFFFFF" />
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
