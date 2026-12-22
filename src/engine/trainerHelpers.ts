import { Chess, type Move } from 'chess.js';
import { analysisEngine } from './analysisEngine';
import type { StockfishKeyPosition } from './keyPositionFinder';

export type TrainerMode = 'candidates' | 'calc3' | 'opponent_threat' | 'read_opponent';

export interface CandidateEvalResult {
  hits: number;
  pickedCount: number;
  topSans: string[];
  topUcis: string[];
  foundBest: boolean;
  summaryText: string;
}

export interface Calc3Sequence {
  uci0: string;
  san0: string;
  from0: string;
  to0: string;
  fenAfter0: string;
  uci1: string;
  san1: string;
  from1: string;
  to1: string;
  fenAfter1: string;
  uci2: string;
  san2: string;
}

export interface OpponentReadOption {
  id: string;
  label: string;
  uci: string;
  isCorrect: boolean;
}

export interface OpponentReadPrompt {
  title: string;
  subtitle: string;
  options: OpponentReadOption[];
  explanation: string;
}

const PIECE_GENITIVE_RU: Record<string, string> = {
  p: 'пешку',
  n: 'коня',
  b: 'слона',
  r: 'ладью',
  q: 'ферзя',
  k: 'короля',
};

const PIECE_NOM_RU: Record<string, string> = {
  p: 'пешкой',
  n: 'конём',
  b: 'слоном',
  r: 'ладьёй',
  q: 'ферзём',
  k: 'королём',
};

/**
 * Evaluates user-selected 2-3 candidate moves against Stockfish MultiPV=3 lines.
 */
export function evaluateCandidateMoves(
  keyPos: StockfishKeyPosition,
  pickedMoves: Array<{ uci: string; san: string }>
): CandidateEvalResult {
  const topLines = keyPos.bestLines.slice(0, 3);
  const topUcis = Array.from(
    new Set([
      ...topLines.map((l) => l.bestMoveUci).filter(Boolean),
      keyPos.bestMoveUci,
      keyPos.gameMoveUci,
    ])
  ).slice(0, 3);

  const topSans = topUcis.map((uci) => {
    const matchedLine = topLines.find((l) => l.bestMoveUci === uci);
    if (matchedLine?.bestMoveSan) return matchedLine.bestMoveSan;
    if (uci === keyPos.bestMoveUci) return keyPos.bestMoveSan;
    if (uci === keyPos.gameMoveUci) return keyPos.gameMoveSan;
    return uci;
  });

  const hits = pickedMoves.filter((p) => topUcis.includes(p.uci)).length;
  const foundBest = pickedMoves.some(
    (p) => p.uci === keyPos.bestMoveUci || p.uci === keyPos.gameMoveUci
  );

  let summaryText: string;
  if (hits >= 2 && foundBest) {
    summaryText = `Отличный отбор! Ты включил в кандидаты сильнейший ход ${keyPos.bestMoveSan}. Топ-линии Stockfish: ${topSans.join(', ')}.`;
  } else if (hits >= 1) {
    summaryText = `Хорошее начало: совпало ${hits} из ${pickedMoves.length}. Основные кандидаты по Stockfish: ${topSans.join(', ')}.`;
  } else {
    summaryText = `Сильнейшие кандидаты в этой структуре по Stockfish: ${topSans.join(', ')}. Теперь выбери лучший ход на доске.`;
  }

  return {
    hits,
    pickedCount: pickedMoves.length,
    topSans,
    topUcis,
    foundBest,
    summaryText,
  };
}

/**
 * Extracts a verified 3-ply calculation sequence from Stockfish PV for Lesson 3 ("Считай на 3 хода").
 */
export function getCalc3Sequence(keyPos: StockfishKeyPosition): Calc3Sequence | null {
  const ucis = keyPos.bestLineUci;
  if (!ucis || ucis.length < 3) return null;

  try {
    const c = new Chess(keyPos.fen);
    const applyUci = (uci: string): Move | null => {
      if (uci.length < 4) return null;
      return c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || 'q',
      });
    };

    const m0 = applyUci(ucis[0]);
    if (!m0) return null;
    const fenAfter0 = c.fen();

    const m1 = applyUci(ucis[1]);
    if (!m1) return null;
    const fenAfter1 = c.fen();

    const m2 = applyUci(ucis[2]);
    if (!m2) return null;

    return {
      uci0: `${m0.from}${m0.to}${m0.promotion ?? ''}`,
      san0: m0.san,
      from0: m0.from,
      to0: m0.to,
      fenAfter0,
      uci1: `${m1.from}${m1.to}${m1.promotion ?? ''}`,
      san1: m1.san,
      from1: m1.from,
      to1: m1.to,
      fenAfter1,
      uci2: `${m2.from}${m2.to}${m2.promotion ?? ''}`,
      san2: m2.san,
    };
  } catch {
    return null;
  }
}

function describeOpponentMoveRu(move: Move): string {
  if (move.san.includes('#')) {
    return `Объявить мат ходом ${move.san}`;
  }
  if (move.san.includes('+')) {
    return `Дать опасный шах ${move.san} на ${move.to}`;
  }
  if (move.captured) {
    const targetName = PIECE_GENITIVE_RU[move.captured] || 'фигуру';
    return `Забрать ${targetName} на ${move.to} (${move.san})`;
  }
  if (move.piece === 'p') {
    if (['d', 'e', 'c', 'f'].includes(move.to[0])) {
      return `Нанести пешечный удар/захватить центр: ${move.san}`;
    }
    return `Надвинуть пешку ${move.san}, вскрывая линии`;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    return `Увести короля в рокировку (${move.san}) и соединить ладьи`;
  }
  if (move.piece === 'q' || move.piece === 'r') {
    return `Активизировать тяжёлую фигуру (${move.san}) с давлением по линии`;
  }
  return `Перевести ${PIECE_NOM_RU[move.piece] || 'фигуру'} на ${move.to} (${move.san})`;
}

function buildFlipTurnFen(fen: string): string | null {
  const parts = fen.split(' ');
  if (parts.length < 4) return null;
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-'; // clear en passant to keep FEN legal after null-move flip
  return parts.join(' ');
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Generates a real 3-choice opponent intention question grounded in Stockfish + chess.js
 * for Lesson 4 ("Что хочет соперник?") and Lessons 7 & 8 ("Прочитай соперника").
 */
export async function generateOpponentReadPrompt(
  fen: string,
  mode: 'opponent_threat' | 'read_opponent'
): Promise<OpponentReadPrompt | null> {
  try {
    const baseChess = new Chess(fen);
    const inCheck = baseChess.inCheck();

    // If current side is NOT in check, try flipping the turn to find opponent's real threat/plan
    if (!inCheck) {
      const flippedFen = buildFlipTurnFen(fen);
      if (flippedFen) {
        try {
          const oppChess = new Chess(flippedFen);
          const oppMoves = oppChess.moves({ verbose: true });
          if (oppMoves.length >= 3) {
            const res = await analysisEngine
              .analyzePosition(flippedFen, { depth: 8, maxTimeMs: 360, multiPV: 1 })
              .catch(() => null);

            const bestUci = res?.lines?.[0]?.bestMoveUci;
            const bestMove =
              (bestUci &&
                oppMoves.find(
                  (m) => `${m.from}${m.to}${m.promotion ?? ''}` === bestUci
                )) ||
              oppMoves.find((m) => m.san.includes('+')) ||
              oppMoves.find((m) => m.captured) ||
              oppMoves[0];

            const bestMoveUci = `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ''}`;
            const distractors: Move[] = [];
            // Pick up to 2 plausible distractors from different pieces/squares
            const sortedAlt = oppMoves
              .filter((m) => `${m.from}${m.to}${m.promotion ?? ''}` !== bestMoveUci)
              .sort((a, b) => {
                const aScore = (a.captured ? 3 : 0) + (a.piece !== 'k' ? 1 : 0);
                const bScore = (b.captured ? 3 : 0) + (b.piece !== 'k' ? 1 : 0);
                return bScore - aScore;
              });

            const usedLabels = new Set<string>([describeOpponentMoveRu(bestMove)]);
            for (const cand of sortedAlt) {
              if (distractors.length >= 2) break;
              const label = describeOpponentMoveRu(cand);
              if (usedLabels.has(label) || cand.from === bestMove.from) continue;
              usedLabels.add(label);
              distractors.push(cand);
            }
            for (const cand of sortedAlt) {
              if (distractors.length >= 2) break;
              const label = describeOpponentMoveRu(cand);
              if (usedLabels.has(label)) continue;
              usedLabels.add(label);
              distractors.push(cand);
            }

            if (distractors.length >= 2) {
              const rawOptions: OpponentReadOption[] = [
                {
                  id: 'correct',
                  label: describeOpponentMoveRu(bestMove),
                  uci: bestMoveUci,
                  isCorrect: true,
                },
                ...distractors.map((d, idx) => ({
                  id: `alt-${idx}`,
                  label: describeOpponentMoveRu(d),
                  uci: `${d.from}${d.to}${d.promotion ?? ''}`,
                  isCorrect: false,
                })),
              ];

              const title =
                mode === 'opponent_threat'
                  ? 'Что хочет соперник?'
                  : 'Прочитай соперника';
              const subtitle =
                mode === 'opponent_threat'
                  ? 'Если передать ход сопернику прямо сейчас — что он сделает первым?'
                  : 'Определи сильнейшую идею соперника, чтобы перехватить темп или поставить профилактику.';

              return {
                title,
                subtitle,
                options: deterministicShuffle(rawOptions, fen),
                explanation: `Если не помешать, соперник готовит ${bestMove.san} (${describeOpponentMoveRu(bestMove).toLowerCase()}). Учти это перед своим ходом!`,
              };
            }
          }
        } catch {
          // Fall through to in-check / base legal fallback
        }
      }
    }

    // Fallback for in-check positions: ask about best urgent defense / counterplay among mover's legal moves
    const legalMoves = baseChess.moves({ verbose: true });
    if (legalMoves.length < 2) return null;

    const res = await analysisEngine
      .analyzePosition(fen, { depth: 9, maxTimeMs: 360, multiPV: 1 })
      .catch(() => null);
    const bestUci = res?.lines?.[0]?.bestMoveUci;
    const bestMove =
      (bestUci &&
        legalMoves.find((m) => `${m.from}${m.to}${m.promotion ?? ''}` === bestUci)) ||
      legalMoves[0];
    const bestMoveUci = `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ''}`;
    const distractors = legalMoves
      .filter((m) => `${m.from}${m.to}${m.promotion ?? ''}` !== bestMoveUci)
      .slice(0, 2);

    if (distractors.length < 2) return null;

    const rawOptions: OpponentReadOption[] = [
      {
        id: 'correct',
        label: describeOpponentMoveRu(bestMove),
        uci: bestMoveUci,
        isCorrect: true,
      },
      ...distractors.map((d, idx) => ({
        id: `alt-${idx}`,
        label: describeOpponentMoveRu(d),
        uci: `${d.from}${d.to}${d.promotion ?? ''}`,
        isCorrect: false,
      })),
    ];

    return {
      title: mode === 'opponent_threat' ? 'Что хочет соперник?' : 'Прочитай соперника',
      subtitle: 'Позиция острая (шах или прямая угроза). Какая задача сейчас главная?',
      options: deterministicShuffle(rawOptions, fen),
      explanation: `Точнее всего сразу ответить ${bestMove.san}: ${describeOpponentMoveRu(bestMove).toLowerCase()}.`,
    };
  } catch {
    return null;
  }
}
