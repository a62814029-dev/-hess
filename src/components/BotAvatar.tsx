import React, { useId } from 'react';
import type { BotAvatarConfig, BotProfile } from '../data/bots';

interface BotAvatarProps {
  bot: Pick<BotProfile, 'name' | 'avatar'>;
  className?: string;
  dimmed?: boolean;
}

function darkenHex(hex: string, amount = 0.18): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const HolidayPortrait: React.FC<{
  variant: Extract<BotAvatarConfig, { kind: 'holiday' }>['variant'];
}> = ({ variant }) => {
  switch (variant) {
    case 'snowman':
      return (
        <g>
          {/* Broomstick peeking behind */}
          <line x1="76" y1="54" x2="72" y2="100" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M68 42 L85 45 L82 60 L66 57 Z" fill="#D97706" />
          <path d="M70 43 L70 57 M75 44 L74 58 M80 45 L79 59" stroke="#92400E" strokeWidth="1.3" />
          {/* Snowman body */}
          <ellipse cx="50" cy="92" rx="34" ry="22" fill="#F1F5F9" />
          <ellipse cx="50" cy="93" rx="30" ry="18" fill="#FFFFFF" />
          {/* Scarf */}
          <rect x="33" y="65" width="34" height="10" rx="5" fill="#1E293B" />
          <path d="M55 71 L63 93 L53 95 L48 73 Z" fill="#334155" />
          <rect x="50" y="70" width="9" height="4" rx="2" fill="#81B64C" />
          {/* Head */}
          <circle cx="50" cy="48" r="20" fill="#E2E8F0" />
          <circle cx="49" cy="47" r="19" fill="#FFFFFF" />
          {/* Rosy cheeks */}
          <circle cx="38" cy="52" r="4" fill="#93C5FD" opacity="0.55" />
          <circle cx="60" cy="52" r="4" fill="#93C5FD" opacity="0.55" />
          {/* Eyes */}
          <circle cx="42" cy="44" r="2.6" fill="#0F172A" />
          <circle cx="56" cy="44" r="2.6" fill="#0F172A" />
          <circle cx="41.2" cy="43.2" r="0.9" fill="#FFFFFF" />
          <circle cx="55.2" cy="43.2" r="0.9" fill="#FFFFFF" />
          {/* Carrot nose */}
          <path d="M48 48 L33 50.5 L48 53 Z" fill="#F97316" />
          <path d="M46 49.5 L43 50 M42 50 L39 50.5" stroke="#C2410C" strokeWidth="1" strokeLinecap="round" />
          {/* Smile dots */}
          <path d="M41 56 Q49 62 57 55" fill="none" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
          {/* Top hat */}
          <ellipse cx="52" cy="30" rx="20" ry="4.5" fill="#1E293B" transform="rotate(8 52 30)" />
          <rect x="39" y="11" width="24" height="19" rx="3" fill="#334155" transform="rotate(8 51 20)" />
          <rect x="38" y="24" width="25" height="4.5" rx="1.5" fill="#81B64C" transform="rotate(8 51 26)" />
          <circle cx="60" cy="24" r="2.5" fill="#EF4444" />
        </g>
      );

    case 'yeti':
      return (
        <g>
          {/* Fluffy shoulders */}
          <path d="M12 100 C14 76 26 67 50 67 C74 67 86 76 88 100 Z" fill="#CBD5E1" />
          <path d="M22 100 C25 81 36 74 50 74 C64 74 75 81 78 100 Z" fill="#F1F5F9" />
          {/* Fur mane */}
          <path
            d="M23 58 L19 46 L26 35 L25 23 L37 22 L45 12 L55 15 L63 11 L70 22 L79 25 L77 38 L83 49 L76 62 L66 73 L34 73 Z"
            fill="#E2E8F0"
          />
          {/* Horns */}
          <path d="M28 28 C20 20 21 12 29 14 C27 19 30 23 33 26 Z" fill="#94A3B8" />
          <path d="M72 28 C80 20 79 12 71 14 C73 19 70 23 67 26 Z" fill="#94A3B8" />
          {/* Icy blue face */}
          <rect x="31" y="28" width="38" height="40" rx="17" fill="#93C5FD" />
          <rect x="34" y="31" width="32" height="34" rx="14" fill="#BFDBFE" />
          {/* Bushy eyebrows */}
          <path d="M35 39 L47 42" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M65 39 L53 42" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
          {/* Eyes */}
          <circle cx="41" cy="45" r="3" fill="#0F172A" />
          <circle cx="59" cy="45" r="3" fill="#0F172A" />
          <circle cx="40" cy="44" r="1" fill="#FFFFFF" />
          <circle cx="58" cy="44" r="1" fill="#FFFFFF" />
          {/* Big playful open mouth with fangs */}
          <rect x="37" y="53" width="26" height="11" rx="5.5" fill="#1E293B" />
          <polygon points="40,53 43,58 46,53" fill="#FFFFFF" />
          <polygon points="54,53 57,58 60,53" fill="#FFFFFF" />
          <rect x="46" y="53" width="8" height="3" rx="1" fill="#FFFFFF" />
          <path d="M43 62 Q50 58 57 62" fill="#F87171" />
        </g>
      );

    case 'surfing_santa':
      return (
        <g>
          {/* Surfboard behind right shoulder */}
          <path d="M67 20 C83 25 87 65 80 100 L60 100 C61 65 62 34 67 20 Z" fill="#0EA5E9" />
          <path d="M69 25 C77 32 79 65 74 100 L67 100 C68 65 68 38 69 25 Z" fill="#38BDF8" />
          <line x1="71" y1="24" x2="71" y2="100" stroke="#F8FAFC" strokeWidth="2.5" />
          {/* Tropical shirt */}
          <path d="M16 100 C18 77 30 70 50 70 C70 70 82 77 84 100 Z" fill="#0284C7" />
          <path d="M27 83 Q33 78 36 86 Q29 88 27 83 Z" fill="#0369A1" />
          <path d="M62 84 Q69 79 73 87 Q66 89 62 84 Z" fill="#0369A1" />
          <path d="M40 71 L50 86 L60 71 Z" fill="#FDE68A" opacity="0.25" />
          {/* Ears */}
          <circle cx="29" cy="48" r="4.5" fill="#F3C1A0" />
          <circle cx="71" cy="48" r="4.5" fill="#F3C1A0" />
          {/* Face */}
          <rect x="31" y="28" width="38" height="42" rx="18" fill="#F4C7A5" />
          {/* Santa hat */}
          <path d="M28 34 C30 14 53 11 67 22 C74 28 73 35 72 37 Z" fill="#DC2626" />
          <rect x="27" y="29" width="44" height="9" rx="4.5" fill="#F8FAFC" />
          <circle cx="73" cy="36" r="5" fill="#F8FAFC" />
          {/* Sunglasses */}
          <rect x="33" y="40" width="15" height="10" rx="3" fill="#0F172A" />
          <rect x="52" y="40" width="15" height="10" rx="3" fill="#0F172A" />
          <line x1="48" y1="44" x2="52" y2="44" stroke="#94A3B8" strokeWidth="2.5" />
          <line x1="36" y1="42" x2="43" y2="48" stroke="#38BDF8" strokeWidth="1.6" opacity="0.7" />
          <line x1="55" y1="42" x2="62" y2="48" stroke="#38BDF8" strokeWidth="1.6" opacity="0.7" />
          {/* Big beard & cheerful smile */}
          <path d="M30 49 C29 67 39 76 50 76 C61 76 71 67 70 49 C64 53 56 54 50 54 C44 54 36 53 30 49 Z" fill="#F8FAFC" />
          <path d="M41 56 Q50 63 59 56 Z" fill="#FFFFFF" stroke="#991B1B" strokeWidth="1.4" />
          <path d="M38 53 Q45 50 50 54 Q55 50 62 53" fill="none" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
        </g>
      );

    case 'tree':
      return (
        <g>
          {/* Tree trunk */}
          <rect x="42" y="84" width="16" height="16" rx="2" fill="#78350F" />
          {/* Layered branches */}
          <path d="M50 20 L84 86 L16 86 Z" fill="#15803D" />
          <path d="M50 18 L77 65 L23 65 Z" fill="#16A34A" />
          <path d="M50 16 L70 44 L30 44 Z" fill="#22C55E" />
          {/* Star topper */}
          <polygon
            points="50,6 52.8,12 59.2,12.6 54.4,17 55.8,23.2 50,19.8 44.2,23.2 45.6,17 40.8,12.6 47.2,12"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="1"
          />
          {/* Ornaments */}
          <circle cx="34" cy="74" r="4" fill="#EF4444" />
          <circle cx="67" cy="73" r="4" fill="#38BDF8" />
          <circle cx="37" cy="39" r="3.2" fill="#FACC15" />
          <circle cx="64" cy="40" r="3.2" fill="#F472B6" />
          <circle cx="28" cy="59" r="3.2" fill="#FACC15" />
          <circle cx="72" cy="59" r="3.2" fill="#EF4444" />
          {/* Cute face in middle */}
          <circle cx="43" cy="52" r="2.7" fill="#0F172A" />
          <circle cx="57" cy="52" r="2.7" fill="#0F172A" />
          <circle cx="42.2" cy="51.2" r="0.9" fill="#FFFFFF" />
          <circle cx="56.2" cy="51.2" r="0.9" fill="#FFFFFF" />
          <circle cx="37" cy="56" r="3" fill="#FDA4AF" opacity="0.6" />
          <circle cx="63" cy="56" r="3" fill="#FDA4AF" opacity="0.6" />
          <path d="M44 59 Q50 64 56 59" fill="none" stroke="#052E16" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 'elf':
      return (
        <g>
          {/* Elf tunic */}
          <path d="M18 100 C20 77 32 71 50 71 C68 71 80 77 82 100 Z" fill="#16A34A" />
          <path d="M35 71 L50 82 L65 71 L69 78 L58 84 L50 78 L42 84 L31 78 Z" fill="#DC2626" />
          <circle cx="50" cy="88" r="2.4" fill="#FACC15" />
          <circle cx="50" cy="96" r="2.4" fill="#FACC15" />
          {/* Neck */}
          <rect x="44" y="64" width="12" height="10" rx="4" fill="#EDB997" />
          {/* Pointy elf ears */}
          <path d="M30 46 L16 39 L24 53 Z" fill="#F5CBAE" />
          <path d="M70 46 L84 39 L76 53 Z" fill="#F5CBAE" />
          {/* Face */}
          <rect x="31" y="30" width="38" height="38" rx="17" fill="#FAD4BA" />
          {/* Hair bangs */}
          <path d="M31 40 C32 32 42 29 50 32 C58 29 68 32 69 40 Z" fill="#B45309" />
          {/* Elf hat */}
          <path d="M27 36 C32 16 58 6 76 18 C70 26 70 32 71 36 Z" fill="#15803D" />
          <rect x="27" y="31" width="46" height="7" rx="3.5" fill="#FACC15" />
          <circle cx="77" cy="18" r="4" fill="#FACC15" />
          {/* Cheeks & playful wink */}
          <circle cx="37" cy="53" r="3.4" fill="#FB7185" opacity="0.45" />
          <circle cx="63" cy="53" r="3.4" fill="#FB7185" opacity="0.45" />
          <circle cx="42" cy="47" r="2.5" fill="#1E293B" />
          <path d="M55 47 Q59 44 62 47" fill="none" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M43 56 Q50 61 57 55" fill="none" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'gingerbread':
      return (
        <g>
          {/* Cookie shoulders */}
          <path d="M16 100 C18 76 31 68 50 68 C69 68 82 76 84 100 Z" fill="#B45309" />
          <path d="M18 100 C20 79 32 71 50 71 C68 71 80 79 82 100 Z" fill="#D97706" />
          {/* Icing trim on cuffs/collar */}
          <path
            d="M32 75 Q38 80 44 75 Q50 80 56 75 Q62 80 68 75"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Red bowtie */}
          <polygon points="50,79 39,74 39,84" fill="#DC2626" />
          <polygon points="50,79 61,74 61,84" fill="#DC2626" />
          <circle cx="50" cy="79" r="3" fill="#991B1B" />
          {/* Green icing button */}
          <circle cx="50" cy="91" r="4" fill="#22C55E" />
          {/* Cookie head */}
          <circle cx="50" cy="44" r="24" fill="#B45309" />
          <circle cx="49" cy="43" r="22.5" fill="#D97706" />
          {/* Top icing wave */}
          <path
            d="M31 32 Q37 26 43 32 Q50 26 57 32 Q63 26 69 32"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Icing eyes */}
          <circle cx="41" cy="42" r="3.4" fill="#F8FAFC" />
          <circle cx="59" cy="42" r="3.4" fill="#F8FAFC" />
          <circle cx="41" cy="42" r="1.7" fill="#1E293B" />
          <circle cx="59" cy="42" r="1.7" fill="#1E293B" />
          {/* Frosting smile */}
          <path d="M40 53 Q50 61 60 53" fill="none" stroke="#F8FAFC" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      );
  }
};

const HumanPortrait: React.FC<{
  cfg: Extract<BotAvatarConfig, { kind: 'character' }>;
}> = ({ cfg }) => {
  const skinShadow = darkenHex(cfg.skinColor, 0.14);
  const outfitDark = darkenHex(cfg.outfitColor, 0.22);
  const accent = cfg.outfitAccent || '#81B64C';
  const glasses = cfg.glasses || 'none';
  const headwear = cfg.headwear || 'none';
  const facialHair = cfg.facialHair || 'none';

  return (
    <g>
      {/* Back Hair Layer */}
      {cfg.hairStyle === 'long' && (
        <path d="M25 40 C24 62 24 82 28 96 L72 96 C76 82 76 62 75 40 C75 20 64 13 50 13 C36 13 25 20 25 40 Z" fill={cfg.hairColor} />
      )}
      {cfg.hairStyle === 'bob' && (
        <path d="M26 42 C25 56 26 67 32 70 L68 70 C74 67 75 56 74 42 C74 22 63 14 50 14 C37 14 26 22 26 42 Z" fill={cfg.hairColor} />
      )}
      {cfg.hairStyle === 'curly' && (
        <g fill={cfg.hairColor}>
          <circle cx="29" cy="36" r="10" />
          <circle cx="71" cy="36" r="10" />
          <circle cx="34" cy="22" r="11" />
          <circle cx="66" cy="22" r="11" />
          <circle cx="50" cy="18" r="12" />
        </g>
      )}
      {cfg.hairStyle === 'braids' && (
        <g fill={cfg.hairColor}>
          <rect x="25" y="38" width="8" height="44" rx="4" />
          <rect x="67" y="38" width="8" height="44" rx="4" />
          <circle cx="50" cy="26" r="19" />
        </g>
      )}
      {cfg.hairStyle === 'bun' && (
        <g fill={cfg.hairColor}>
          <circle cx="50" cy="13" r="9.5" />
          <circle cx="50" cy="32" r="20" />
        </g>
      )}
      {cfg.hairStyle === 'fluffy' && (
        <path d="M27 42 C24 22 36 12 50 12 C64 12 76 22 73 42 Z" fill={cfg.hairColor} />
      )}

      {/* Shoulders & Outfit */}
      <path d="M15 100 C17 76 30 69 50 69 C70 69 83 76 85 100 Z" fill={cfg.outfitColor} />
      {cfg.outfit === 'hoodie' && (
        <g>
          <path d="M31 70 C36 81 64 81 69 70 L66 67 C60 76 40 76 34 67 Z" fill={outfitDark} />
          <line x1="43" y1="77" x2="43" y2="93" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="57" y1="77" x2="57" y2="93" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {cfg.outfit === 'suit' && (
        <g>
          <polygon points="39,70 50,92 61,70" fill="#F8FAFC" />
          <polygon points="48,73 52,73 53,91 50,95 47,91" fill={accent} />
          <polygon points="34,70 46,91 37,93 30,74" fill={outfitDark} />
          <polygon points="66,70 54,91 63,93 70,74" fill={outfitDark} />
        </g>
      )}
      {cfg.outfit === 'jersey' && (
        <g>
          <path d="M38 69 L50 81 L62 69" fill="none" stroke={accent} strokeWidth="3" strokeLinejoin="round" />
          <rect x="23" y="83" width="6" height="17" fill={accent} opacity="0.85" />
          <rect x="71" y="83" width="6" height="17" fill={accent} opacity="0.85" />
        </g>
      )}
      {cfg.outfit === 'jacket' && (
        <g>
          <polygon points="37,70 48,88 35,88" fill={outfitDark} />
          <polygon points="63,70 52,88 65,88" fill={outfitDark} />
          <rect x="44" y="72" width="12" height="28" fill={accent} opacity="0.85" />
          <line x1="50" y1="75" x2="50" y2="100" stroke="#0F172A" strokeWidth="1.8" />
        </g>
      )}
      {cfg.outfit === 'turtleneck' && (
        <rect x="38" y="65" width="24" height="12" rx="4" fill={outfitDark} />
      )}
      {cfg.outfit === 'sweater' && (
        <path d="M35 70 Q50 82 65 70" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
      )}

      {/* Neck & Chin Shadow */}
      <rect x="43" y="59" width="14" height="14" rx="5" fill={skinShadow} />
      <rect x="44" y="59" width="12" height="11" rx="4" fill={cfg.skinColor} />

      {/* Ears + optional earrings */}
      <circle cx="31" cy="46" r="4.5" fill={skinShadow} />
      <circle cx="69" cy="46" r="4.5" fill={skinShadow} />
      {cfg.earring && (
        <>
          <circle cx="30" cy="51.5" r="2" fill="#FACC15" />
          <circle cx="70" cy="51.5" r="2" fill="#FACC15" />
        </>
      )}

      {/* Head */}
      <rect x="32" y="23" width="36" height="43" rx="17.5" fill={cfg.skinColor} />

      {/* Hair on top (behind glasses & headwear) */}
      {cfg.hairStyle === 'spiky' && (
        <path
          d="M31 38 L30 24 L37 15 L44 21 L51 12 L58 20 L66 15 L70 25 L69 38 C65 30 57 28 50 28 C43 28 35 30 31 38 Z"
          fill={cfg.hairColor}
        />
      )}
      {cfg.hairStyle === 'parted' && (
        <path
          d="M31 39 C30 23 39 16 51 16 C63 16 70 23 69 39 C64 31 56 29 48 31 C40 33 35 31 31 39 Z"
          fill={cfg.hairColor}
        />
      )}
      {cfg.hairStyle === 'pompadour' && (
        <path
          d="M31 38 C30 21 39 11 54 11 C66 11 71 21 69 38 C64 29 56 26 47 26 C39 26 35 30 31 38 Z"
          fill={cfg.hairColor}
        />
      )}
      {cfg.hairStyle === 'fluffy' && (
        <path
          d="M30 39 C31 28 39 22 50 22 C61 22 69 28 70 39 C64 33 58 31 50 32 C42 31 36 33 30 39 Z"
          fill={cfg.hairColor}
        />
      )}
      {(cfg.hairStyle === 'long' || cfg.hairStyle === 'bob' || cfg.hairStyle === 'bun') && (
        <path
          d="M31 38 C32 24 41 18 51 18 C61 18 68 25 69 38 C63 29 56 26 49 29 C42 31 36 30 31 38 Z"
          fill={cfg.hairColor}
        />
      )}
      {cfg.hairStyle === 'braids' && (
        <path
          d="M32 35 C34 22 41 18 50 18 C59 18 66 22 68 35 C61 28 55 27 50 27 C45 27 39 28 32 35 Z"
          fill={cfg.hairColor}
        />
      )}
      {cfg.hairStyle === 'curly' && (
        <path
          d="M31 36 C33 25 41 21 50 21 C59 21 67 25 69 36 C63 30 56 29 50 29 C44 29 37 30 31 36 Z"
          fill={cfg.hairColor}
        />
      )}

      {/* Facial Hair */}
      {facialHair === 'stubble' && (
        <path d="M33 49 C34 61 41 66 50 66 C59 66 66 61 67 49 C64 56 58 61 50 61 C42 61 36 56 33 49 Z" fill={cfg.hairColor} opacity="0.28" />
      )}
      {facialHair === 'beard' && (
        <path d="M32 47 C32 61 40 68 50 68 C60 68 68 61 68 47 C64 51 58 53 50 53 C42 53 36 51 32 47 Z" fill={cfg.hairColor} />
      )}
      {facialHair === 'goatee' && (
        <path d="M41 53 C41 62 45 67 50 67 C55 67 59 62 59 53 C56 55 53 55 50 55 C47 55 44 55 41 53 Z" fill={cfg.hairColor} />
      )}
      {facialHair === 'mustache' && (
        <path d="M40 53 Q46 49 50 52 Q54 49 60 53" fill="none" stroke={cfg.hairColor} strokeWidth="3.2" strokeLinecap="round" />
      )}

      {/* Subtle freckles */}
      {cfg.freckles && (
        <g fill="#B45309" opacity="0.45">
          <circle cx="38" cy="49" r="0.8" />
          <circle cx="40" cy="51" r="0.8" />
          <circle cx="42" cy="49.5" r="0.8" />
          <circle cx="58" cy="49.5" r="0.8" />
          <circle cx="60" cy="51" r="0.8" />
          <circle cx="62" cy="49" r="0.8" />
        </g>
      )}

      {/* Eyes & Brows */}
      <g>
        {cfg.emotion === 'focused' ? (
          <>
            <line x1="37" y1="38" x2="45" y2="40" stroke="#1E1B18" strokeWidth="2.1" strokeLinecap="round" />
            <line x1="63" y1="38" x2="55" y2="40" stroke="#1E1B18" strokeWidth="2.1" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M37 39 Q41 37 45 39" fill="none" stroke="#1E1B18" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M55 39 Q59 37 63 39" fill="none" stroke="#1E1B18" strokeWidth="1.9" strokeLinecap="round" />
          </>
        )}

        <circle cx="41.5" cy="44" r="2.3" fill="#1E1B18" />
        <circle cx="40.9" cy="43.3" r="0.7" fill="#FFFFFF" />

        {cfg.emotion === 'wink' ? (
          <path d="M55.5 44 Q58.5 41.5 61.5 44" fill="none" stroke="#1E1B18" strokeWidth="2.1" strokeLinecap="round" />
        ) : (
          <>
            <circle cx="58.5" cy="44" r="2.3" fill="#1E1B18" />
            <circle cx="57.9" cy="43.3" r="0.7" fill="#FFFFFF" />
          </>
        )}
      </g>

      {/* Nose */}
      <path d="M50 45 L48.5 50.5 L51.5 50.5" fill="none" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

      {/* Mouth by Emotion */}
      {cfg.emotion === 'smile' && (
        <path d="M44 56 Q50 60 56 56" fill="none" stroke="#6B2D26" strokeWidth="2" strokeLinecap="round" />
      )}
      {cfg.emotion === 'grin' && (
        <path d="M42 55 Q50 63 58 55 Z" fill="#FFFFFF" stroke="#6B2D26" strokeWidth="1.2" />
      )}
      {cfg.emotion === 'excited' && (
        <path d="M43 54 Q50 64 57 54 Z" fill="#991B1B" />
      )}
      {cfg.emotion === 'smirk' && (
        <path d="M45 57 Q52 58 57 54" fill="none" stroke="#6B2D26" strokeWidth="2" strokeLinecap="round" />
      )}
      {(cfg.emotion === 'focused' || cfg.emotion === 'wink') && (
        <path d="M45 57 L55 56" fill="none" stroke="#6B2D26" strokeWidth="2" strokeLinecap="round" />
      )}

      {/* Glasses */}
      {glasses === 'round' && (
        <g fill="none" stroke="#1E293B" strokeWidth="2">
          <circle cx="41.5" cy="44" r="6" />
          <circle cx="58.5" cy="44" r="6" />
          <line x1="47.5" y1="44" x2="52.5" y2="44" />
        </g>
      )}
      {glasses === 'square' && (
        <g fill="none" stroke="#111827" strokeWidth="2">
          <rect x="35" y="39" width="12.5" height="9.5" rx="2" />
          <rect x="52.5" y="39" width="12.5" height="9.5" rx="2" />
          <line x1="47.5" y1="43" x2="52.5" y2="43" />
        </g>
      )}
      {glasses === 'sunglasses' && (
        <g>
          <rect x="34.5" y="39" width="13.5" height="9.5" rx="2.5" fill="#0F172A" stroke="#334155" strokeWidth="1.4" />
          <rect x="52" y="39" width="13.5" height="9.5" rx="2.5" fill="#0F172A" stroke="#334155" strokeWidth="1.4" />
          <line x1="48" y1="43" x2="52" y2="43" stroke="#334155" strokeWidth="2" />
          <line x1="37" y1="41" x2="43" y2="46.5" stroke="#94A3B8" strokeWidth="1.2" opacity="0.7" />
          <line x1="54.5" y1="41" x2="60.5" y2="46.5" stroke="#94A3B8" strokeWidth="1.2" opacity="0.7" />
        </g>
      )}
      {glasses === 'visor' && (
        <g>
          <path d="M33 40 L67 40 L65 48 Q50 51 35 48 Z" fill="#0EA5E9" opacity="0.82" stroke="#0F172A" strokeWidth="1.6" />
          <line x1="36" y1="42.5" x2="56" y2="42.5" stroke="#BAE6FD" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {/* Headwear */}
      {headwear === 'cap' && (
        <g>
          <path d="M31 30 C32 16 42 13 50 13 C58 13 68 16 69 30 Z" fill={cfg.headwearColor || '#2563EB'} />
          <path d="M31 29 L75 29 C75 33 65 34 50 32 L31 32 Z" fill={darkenHex(cfg.headwearColor || '#2563EB', 0.2)} />
        </g>
      )}
      {headwear === 'cap_back' && (
        <g>
          <path d="M31 30 C32 16 42 13 50 13 C58 13 68 16 69 30 Z" fill={cfg.headwearColor || '#E5E7EB'} />
          <rect x="44" y="25" width="12" height="5" rx="2.5" fill={darkenHex(cfg.headwearColor || '#E5E7EB', 0.25)} />
        </g>
      )}
      {headwear === 'beanie' && (
        <g>
          <path d="M30 33 C31 15 41 11 50 11 C59 11 69 15 70 33 Z" fill={cfg.headwearColor || '#D97706'} />
          <rect x="29" y="27" width="42" height="8" rx="4" fill={darkenHex(cfg.headwearColor || '#D97706', 0.16)} />
        </g>
      )}
      {headwear === 'headphones' && (
        <g>
          <path d="M28 44 C28 19 40 13 50 13 C60 13 72 19 72 44" fill="none" stroke={cfg.headwearColor || '#EF4444'} strokeWidth="4.2" strokeLinecap="round" />
          <rect x="25" y="38" width="6.5" height="15" rx="3.2" fill={cfg.headwearColor || '#EF4444'} />
          <rect x="68.5" y="38" width="6.5" height="15" rx="3.2" fill={cfg.headwearColor || '#EF4444'} />
        </g>
      )}
      {headwear === 'crown' && (
        <path
          d="M34 27 L36 14 L44 21 L50 11 L56 21 L64 14 L66 27 Z"
          fill={cfg.headwearColor || '#FBBF24'}
          stroke="#B45309"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
      {headwear === 'headband' && (
        <rect x="31" y="26" width="38" height="5" rx="2.5" fill={cfg.headwearColor || '#F8FAFC'} />
      )}
      {headwear === 'turban' && (
        <g>
          <ellipse cx="50" cy="24" rx="23" ry="12" fill={cfg.headwearColor || '#F8FAFC'} />
          <path d="M31 27 Q50 18 69 27" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
          <circle cx="50" cy="22" r="3.5" fill="#DC2626" stroke="#FBBF24" strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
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
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={cfg.bgFrom} />
          <stop offset="100%" stopColor={cfg.bgTo} />
        </linearGradient>
      </defs>

      <rect width="100" height="100" fill={`url(#${gradId})`} />
      {/* Subtle arched Knightly window silhouette */}
      <path
        d="M24 100 L24 44 C24 22 36 12 50 12 C64 12 76 22 76 44 L76 100 Z"
        fill="#FFFFFF"
        opacity="0.04"
      />

      {cfg.kind === 'holiday' ? (
        <HolidayPortrait variant={cfg.variant} />
      ) : (
        <HumanPortrait cfg={cfg} />
      )}
    </svg>
  );
};
