import { Chess } from 'chess.js';
import type { EngineLine, EvalScore } from '../types/chess';
import { formatEval } from './classification';
import {
  computeDynamicMovetime,
  countPieces,
  type GamePhase,
  isObviousRecaptureOrCheckReply,
  queryLichessCloudEval,
  queryLichessOpeningBook,
  queryLichessTablebase,
} from './externalChessData';
import { getEcoBookMove } from '../data/ecoBook';
import { isMobileDevice } from '../utils/storage';
import {
  isStockfishAssetCached,
  loadCachedStockfishAsset,
  recordEngineLoadTime,
  warmFullNnueInBackground,
} from './stockfishAssetCache';
import type { BotBehaviorConfig, BotStyleId } from '../data/bots';
import { getBotOpeningBookMove, type GreatPlayerBookId } from '../data/botOpeningBooks';
import {
  getChess960LegalMovesUci,
  isChess960GameOver,
  isChess960MoveLegal,
  pickRandomChess960LegalMoveUci,
  pvUciToSan960,
} from '../utils/chess960';

function pickStyledRandomMoveUci(fen: string, style: BotStyleId, plyCount: number): string {
  if (isShredderFen(fen)) return pickRandomChess960LegalMoveUci(fen);
  try {
    const g = new Chess(fen);
    const legal = g.moves({ verbose: true });
    if (legal.length === 0) return '';

    let preferred = legal;
    if (style === 'early_queen' && plyCount <= 12) {
      const qMoves = legal.filter((m) => m.piece === 'q');
      if (qMoves.length > 0 && Math.random() < 0.65) preferred = qMoves;
    } else if (style === 'knight_lover') {
      const nMoves = legal.filter((m) => m.piece === 'n');
      if (nMoves.length > 0 && Math.random() < 0.55) preferred = nMoves;
    } else if (style === 'aggressive') {
      const att = legal.filter((m) => Boolean(m.captured) || m.san.includes('+'));
      if (att.length > 0 && Math.random() < 0.65) preferred = att;
    } else if (style === 'defensive') {
      const def = legal.filter(
        (m) => m.flags.includes('k') || m.flags.includes('q') || !m.captured
      );
      if (def.length > 0 && Math.random() < 0.6) preferred = def;
    }

    const picked = preferred[Math.floor(Math.random() * preferred.length)];
    return `${picked.from}${picked.to}${picked.promotion || ''}`;
  } catch {
    return pickRandomLegalMoveUci(fen);
  }
}

function scoreCandidateForGreatPlayer(
  profile: GreatPlayerBookId,
  fen: string,
  move: ReturnType<Chess['move']>,
  topSideCp: number,
  plyCount: number,
  pieces: number
): number {
  let bonus = 0;
  const fromRank = Number(move.from[1]);
  const toRank = Number(move.to[1]);
  const isWhite = move.color === 'w';
  const advance = isWhite ? toRank - fromRank : fromRank - toRank;
  const isCheck = move.san.includes('+') || move.san.includes('#');
  const isCastle = move.flags.includes('k') || move.flags.includes('q');
  const isCapture = Boolean(move.captured);
  const isMinor = move.piece === 'n' || move.piece === 'b';
  const isBackRank = isWhite ? fromRank === 1 : fromRank === 8;
  const isCenter =
    move.to === 'd4' ||
    move.to === 'e4' ||
    move.to === 'd5' ||
    move.to === 'e5' ||
    move.to === 'c4' ||
    move.to === 'c5' ||
    move.to === 'f4' ||
    move.to === 'f5';
  const isQueenTrade = move.piece === 'q' && move.captured === 'q';
  const isPieceTrade = isCapture && move.captured !== 'p' && move.piece !== 'p';
  const isEndgame = pieces <= 16;

  switch (profile) {
    case 'morphy':
      // Rapid development, open lines, sacrifices/initiative, center & king safety
      if (plyCount <= 22 && isMinor && isBackRank) bonus += 28;
      if (isCastle) bonus += 24;
      if (isCheck) bonus += 26;
      if (isCapture) bonus += 14;
      if (move.piece === 'r' && (move.to[0] === 'd' || move.to[0] === 'e')) bonus += 18;
      if (isCenter) bonus += 14;
      if (advance > 0 && move.piece !== 'p') bonus += 6;
      break;

    case 'anderssen':
      // Gambits, combinations, king attack
      if (isCheck) bonus += 34;
      if (isCapture) bonus += 20;
      if (move.piece === 'q' || move.piece === 'b' || move.piece === 'n') {
        if ((isWhite && toRank >= 5) || (!isWhite && toRank <= 4)) bonus += 18;
      }
      if (move.piece === 'p' && (move.to[0] === 'f' || move.to[0] === 'g' || move.to[0] === 'h')) {
        bonus += 16;
      }
      if (isQueenTrade) bonus -= 22;
      break;

    case 'steinitz':
      // Positional play, solid defense, pawn grabs & holding tight
      if (move.captured === 'p') bonus += 30;
      if (isCastle) bonus += 22;
      if (move.piece === 'p' && !isCapture && advance === 1) bonus += 12;
      if (isCenter) bonus += 10;
      if (advance < 0 && move.piece !== 'k') bonus += 10; // solid regrouping
      if (isCheck && !isCapture) bonus -= 4;
      break;

    case 'lasker':
      // Stubborn defense, practical moves, complicates worse positions
      if (topSideCp < -30) {
        if (isQueenTrade) bonus -= 32;
        if (isPieceTrade) bonus -= 18;
        if (isCheck) bonus += 22;
        if (move.piece === 'p' && isCenter) bonus += 18;
        if (move.piece === 'n') bonus += 14;
      } else {
        if (isCenter) bonus += 14;
        if (isCastle) bonus += 16;
        if (isCapture) bonus += 10;
        if (isCheck) bonus += 12;
      }
      break;

    case 'capablanca':
      // Simple play, exchanges, strong endgame
      if (isQueenTrade && topSideCp >= -20) bonus += 34;
      if (isPieceTrade && topSideCp >= -20) bonus += 22;
      if (isEndgame && move.piece === 'k') bonus += 24;
      if (isCastle) bonus += 18;
      if (move.piece === 'r' && (move.to[0] === 'c' || move.to[0] === 'd' || move.to[0] === 'e')) {
        bonus += 14;
      }
      if (isCenter && !isCapture) bonus += 10;
      break;

    case 'alekhine':
      // Dynamic attack, long combinations, keeping tension
      if (isCheck) bonus += 28;
      if (isCapture && move.captured !== 'p') bonus += 14;
      if (isQueenTrade && topSideCp >= -30 && topSideCp < 180) bonus -= 20;
      if (isMinor && isCenter) bonus += 20;
      if (move.piece === 'p' && advance >= 1 && isCenter) bonus += 16;
      if (move.piece === 'r' && ((isWhite && toRank >= 5) || (!isWhite && toRank <= 4))) bonus += 16;
      break;

    case 'tal': {
      // Bold sacrifices, sharp tangled positions, king attack, no passive queen trades
      const pieceVal: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
      if (isCheck) bonus += 38;
      if (isCapture) {
        bonus += 20;
        const movedVal = pieceVal[move.piece] ?? 0;
        const capVal = pieceVal[move.captured ?? ''] ?? 0;
        if (movedVal > capVal) bonus += 34; // exchange/piece sacrifice tension
      }
      if (isQueenTrade && topSideCp < 220) bonus -= 32;
      if (move.piece === 'q' || move.piece === 'r' || move.piece === 'b' || move.piece === 'n') {
        if ((isWhite && toRank >= 5) || (!isWhite && toRank <= 4)) bonus += 18;
      }
      if (advance < 0 && move.piece !== 'k' && !isCapture) bonus -= 10;
      if (isCenter) bonus += 12;
      if (move.piece === 'p' && (move.to[0] === 'f' || move.to[0] === 'g' || move.to[0] === 'h')) {
        bonus += 14;
      }
      // Bonus for attacking squares near the opponent's king (king-ring pressure)
      try {
        const after = new Chess(fen);
        const applied = after.move({ from: move.from, to: move.to, promotion: move.promotion });
        if (applied) {
          const enemyColor = isWhite ? 'b' : 'w';
          const board = after.board();
          let enemyKing: { file: number; rank: number } | null = null;
          for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
              const sq = board[r][f];
              if (sq && sq.type === 'k' && sq.color === enemyColor) {
                enemyKing = { file: f, rank: 8 - r };
                break;
              }
            }
            if (enemyKing) break;
          }
          if (enemyKing) {
            let ringHits = 0;
            const ourColor = isWhite ? 'w' : 'b';
            for (let df = -1; df <= 1; df++) {
              for (let dr = -1; dr <= 1; dr++) {
                if (df === 0 && dr === 0) continue;
                const nf = enemyKing.file + df;
                const nr = enemyKing.rank + dr;
                if (nf < 0 || nf > 7 || nr < 1 || nr > 8) continue;
                const sqName = `${'abcdefgh'[nf]}${nr}` as Parameters<Chess['isAttacked']>[0];
                if (after.isAttacked(sqName, ourColor)) ringHits++;
              }
            }
            bonus += Math.min(28, ringHits * 7);
          }
        }
      } catch {
        // Ignore transient chess.js error
      }
      break;
    }

    case 'bob_fisher':
      // Precise & aggressive initiative, sharp central control
      if (isCheck) bonus += 22;
      if (isCapture) bonus += 14;
      if (isCastle) bonus += 18;
      if (isCenter) bonus += 16;
      if (move.piece === 'q' || move.piece === 'r' || move.piece === 'b') {
        if ((isWhite && toRank >= 5) || (!isWhite && toRank <= 4)) bonus += 12;
      }
      break;

    case 'endgame_mage':
      // Long pressure, favorable transitions, superb endgame
      if (isEndgame) {
        if (move.piece === 'k') bonus += 28;
        if (move.piece === 'p' && advance >= 1) bonus += 20;
        if (move.piece === 'r' && (toRank === 7 || toRank === 2)) bonus += 24;
      } else {
        if (isQueenTrade && topSideCp >= 10) bonus += 26;
        if (isPieceTrade && topSideCp >= 15) bonus += 18;
        if (isCastle) bonus += 14;
        if (move.piece === 'r' && (move.to[0] === 'c' || move.to[0] === 'd' || move.to[0] === 'e')) {
          bonus += 12;
        }
      }
      break;

    case 'blitz_ninja':
      // Sharp tactics, tenacious defense, fast maneuvering
      if (isCheck) bonus += 26;
      if (isCapture) bonus += 18;
      if (move.piece === 'n') bonus += 16;
      if (topSideCp < -20 && isQueenTrade) bonus -= 18;
      if (isCenter) bonus += 10;
      break;
  }

  return bonus;
}

function selectMultiPvMoveWithPersonality(
  fen: string,
  lines: EngineLine[],
  behavior: BotBehaviorConfig,
  plyCount: number,
  isChess960: boolean
): { uci: string; pvUci?: string[]; chosenDetail?: string } | null {
  if (!lines.length) return null;

  const turn = fen.split(' ')[1];
  const toSideCp = (score: EvalScore): number =>
    turn === 'b' ? -scoreToComparableCp(score) : scoreToComparableCp(score);

  // Deliberate blunder roll ONLY for weaker bots without a Great Player styleProfile
  if (
    !behavior.styleProfile &&
    behavior.blunderChance > 0 &&
    lines.length >= 2 &&
    Math.random() < behavior.blunderChance
  ) {
    const maxIdx = Math.min(lines.length - 1, behavior.rating < 650 ? 3 : 2);
    const pickIdx = 1 + Math.floor(Math.random() * maxIdx);
    const cand = lines[pickIdx];
    const uci = cand?.pvUci?.[0];
    if (uci && isMoveLegalForVariant(fen, uci, isChess960)) {
      return { uci, pvUci: cand.pvUci, chosenDetail: 'Ошибка стиля' };
    }
  }

  const topLine = lines[0];
  const topSideCp = toSideCp(topLine.score);
  const hasForcedMateForUs = topSideCp > 90000;

  // Dedicated fine-grained MultiPV style scorer for Great Players (never picks bad moves)
  if (!isChess960 && behavior.styleProfile && lines.length >= 2 && !hasForcedMateForUs) {
    const maxCpDrop = behavior.maxCpDrop ?? 38;
    const pieces = countPieces(fen);
    try {
      let bestChoice: { line: EngineLine; totalScore: number } | null = null;
      for (const line of lines) {
        const uci = line.pvUci?.[0];
        if (!uci || !isMoveLegalForVariant(fen, uci, false)) continue;
        const sideCp = toSideCp(line.score);
        if (sideCp < -90000) continue;
        const cpDrop = topSideCp - sideCp;
        if (cpDrop > maxCpDrop) continue;

        const g = new Chess(fen);
        const moved = g.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (!moved) continue;

        const styleBonus = scoreCandidateForGreatPlayer(
          behavior.styleProfile,
          fen,
          moved,
          topSideCp,
          plyCount,
          pieces
        );
        // Penalize evaluation loss gently while letting style tip near-equal moves
        const totalScore = styleBonus - cpDrop * 0.55;
        if (!bestChoice || totalScore > bestChoice.totalScore) {
          bestChoice = { line, totalScore };
        }
      }

      if (bestChoice && bestChoice.line.pvUci?.[0]) {
        return {
          uci: bestChoice.line.pvUci[0],
          pvUci: bestChoice.line.pvUci,
          chosenDetail: `Стиль: ${behavior.styleProfile}`,
        };
      }
    } catch {
      // Fallback to top engine move below
    }
  }

  // Standard character style bias among near-equal MultiPV candidates (standard chess)
  if (!isChess960 && behavior.style !== 'balanced' && lines.length >= 2 && !hasForcedMateForUs) {
    const maxCpDrop = behavior.rating < 1300 ? 120 : behavior.rating < 1900 ? 60 : 35;
    try {
      const g = new Chess(fen);
      const candidates = lines.filter((line) => {
        const uci = line.pvUci?.[0];
        if (!uci || !isMoveLegalForVariant(fen, uci, false)) return false;
        const sideCp = toSideCp(line.score);
        if (sideCp < -90000) return false;
        return topSideCp - sideCp <= maxCpDrop;
      });

      for (const line of candidates) {
        const uci = line.pvUci[0];
        const from = uci.slice(0, 2) as 'a1';
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;
        const piece = g.get(from);

        if (behavior.style === 'knight_lover' && piece?.type === 'n') {
          return { uci, pvUci: line.pvUci };
        }
        if (behavior.style === 'early_queen' && plyCount <= 12 && piece?.type === 'q') {
          return { uci, pvUci: line.pvUci };
        }

        const testG = new Chess(fen);
        const moved = testG.move({ from, to, promotion });
        if (!moved) continue;

        if (
          behavior.style === 'aggressive' &&
          (Boolean(moved.captured) || moved.san.includes('+'))
        ) {
          return { uci, pvUci: line.pvUci };
        }
        if (
          behavior.style === 'defensive' &&
          (moved.flags.includes('k') || moved.flags.includes('q'))
        ) {
          return { uci, pvUci: line.pvUci };
        }
      }
    } catch {
      // Ignore style introspection failures
    }
  }

  const bestUci = lines[0]?.pvUci?.[0];
  if (bestUci && isMoveLegalForVariant(fen, bestUci, isChess960)) {
    return { uci: bestUci, pvUci: lines[0].pvUci };
  }
  return null;
}

export type MoveSource =
  | 'stockfish'
  | 'book'
  | 'cloud'
  | 'tablebase'
  | 'forced'
  | 'ponderhit'
  | 'idle';

export interface EngineDebugSnapshot {
  engineLabel: string;
  engineLoadMs: number | null;
  threads: number;
  hashMb: number;
  crossOriginIsolated: boolean;
  ready: boolean;
  loading: boolean;
  source: MoveSource;
  sourceDetail: string;
  phase: GamePhase;
  pieces: number;
  depth: number;
  nps: number;
  timeMs: number;
  lastMoveUci: string;
  lastEvalText: string;
  tablebaseLabel: string;
  pondering: boolean;
}

interface SearchResult {
  bestMoveUci: string;
  lines: EngineLine[];
  depth: number;
  nps: number;
  elapsedMs: number;
  stopReason?: string;
}

interface DynamicStopConfig {
  targetMovetimeMs: number;
  criticalMaxMs: number;
  minDepth: number;
  obviousFast: boolean;
  earlyStopGapCp: number;
  earlyStopMinDepth: number;
  earlyStopStableDepths: number;
}

interface PendingSearch {
  id: number;
  epoch: number;
  fen: string;
  multiPV: number;
  startedAt: number;
  isPonder: boolean;
  isChess960?: boolean;
  predictedMoveUci?: string;
  hit: boolean;
  hitAt?: number;
  cancelled: boolean;
  stopSent: boolean;
  stopReason?: string;
  sourceOverride?: MoveSource;
  dynamicStop?: DynamicStopConfig;
  stopInterval?: number;
  stopAckTimer?: number;
  watchdogTimer?: number;
  // Early-stop & complexity tracking
  lastDepthTracked: number;
  lastBestMoveUci: string;
  stableDepths: number;
  lastEvalCp: number | null;
  extendedToCritical: boolean;
  onProgress?: (info: { lines: EngineLine[]; depth: number; nps: number; elapsedMs: number }) => void;
  resolve: (result: SearchResult) => void;
  reject: (err: Error) => void;
  linesMap: Map<number, EngineLine>;
  lastDepth: number;
  lastNps: number;
}

interface QueuedTask {
  epoch: number;
  run: () => Promise<void>;
  reject: (err: Error) => void;
}

const BOT_WATCHDOG_MS = 8000;
const STOP_ACK_TIMEOUT_MS = 1500;
const FALLBACK_DEPTH = 6;

function normalizeFenKey4(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

function isShredderFen(fen: string): boolean {
  return /[a-h]/i.test(fen.split(' ')[2] ?? '');
}

function isMoveLegalInFen(fen: string, uci: string): boolean {
  if (!uci || uci.length < 4) return false;
  if (isShredderFen(fen)) return isChess960MoveLegal(fen, uci);
  try {
    const g = new Chess(fen);
    const moved = g.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return Boolean(moved);
  } catch {
    return false;
  }
}

function pickRandomLegalMoveUci(fen: string): string {
  if (isShredderFen(fen)) return pickRandomChess960LegalMoveUci(fen);
  try {
    const g = new Chess(fen);
    const legal = g.moves({ verbose: true });
    if (legal.length === 0) return '';
    const idx = Math.floor(Math.random() * legal.length);
    const m = legal[idx];
    return `${m.from}${m.to}${m.promotion || ''}`;
  } catch {
    return '';
  }
}

function isMoveLegalForVariant(fen: string, uci: string, isChess960?: boolean): boolean {
  return isChess960 ? isChess960MoveLegal(fen, uci) : isMoveLegalInFen(fen, uci);
}

function pvUciToSan(fen: string, pvUci: string[], isChess960?: boolean): string[] {
  if (isChess960) return pvUciToSan960(fen, pvUci);
  const result: string[] = [];
  try {
    const game = new Chess(fen);
    for (const uci of pvUci) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const moved = game.move({ from, to, promotion });
      if (!moved) break;
      result.push(moved.san);
    }
  } catch {
    // Return partial PV
  }
  return result;
}

function scoreToComparableCp(score: EvalScore): number {
  if (score.mate !== null) {
    const sign = score.mate >= 0 ? 1 : -1;
    return sign * (100000 - Math.min(999, Math.abs(score.mate)) * 100);
  }
  return score.cp;
}

export function levelToElo(level1To20: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level1To20)));
  if (clamped === 20) return 3190;
  // Levels 1..19 smoothly mapped across 800..2800
  return Math.round(800 + ((clamped - 1) / 18) * 2000);
}

export function estimateBotElo(level1To20: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level1To20)));
  if (clamped === 20) return 3200;
  return levelToElo(clamped);
}

export function getBotTitle(level1To20: number): string {
  if (level1To20 <= 3) return 'Новичок';
  if (level1To20 <= 7) return 'Любитель';
  if (level1To20 <= 11) return 'Клубный игрок';
  if (level1To20 <= 15) return 'Кандидат в мастера';
  if (level1To20 <= 19) return 'Мастер';
  return 'Полная сила';
}

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

class StockfishEngine {
  private worker: Worker | null = null;
  private ready = false;
  private readyPromise: Promise<void> | null = null;
  private currentSearch: PendingSearch | null = null;
  private pendingStopPromise: Promise<void> | null = null;
  private resolvePendingStop: (() => void) | null = null;
  private nextSearchId = 1;
  private engineEpoch = 0;
  private queue: QueuedTask[] = [];
  private busy = false;

  private lastMultiPV = 1;
  private lastLimitStrength: boolean | null = null;
  private lastElo: number | null = null;
  private lastChess960: boolean | null = null;
  private hasPonderOption = false;
  private hasChess960Option = false;
  private eloMin = 1320;
  private eloMax = 3190;

  private debugListeners = new Set<(snap: EngineDebugSnapshot) => void>();
  private debug: EngineDebugSnapshot = {
    engineLabel: 'Ожидание загрузки',
    engineLoadMs: null,
    threads: 1,
    hashMb: isMobileDevice() ? 64 : 128,
    crossOriginIsolated: typeof self !== 'undefined' && Boolean(self.crossOriginIsolated),
    ready: false,
    loading: false,
    source: 'idle',
    sourceDetail: '—',
    phase: 'opening',
    pieces: 32,
    depth: 0,
    nps: 0,
    timeMs: 0,
    lastMoveUci: '—',
    lastEvalText: '0.0',
    tablebaseLabel: '—',
    pondering: false,
  };

  public getDebugSnapshot(): EngineDebugSnapshot {
    return { ...this.debug };
  }

  public subscribeDebug(listener: (snap: EngineDebugSnapshot) => void): () => void {
    this.debugListeners.add(listener);
    listener(this.getDebugSnapshot());
    return () => {
      this.debugListeners.delete(listener);
    };
  }

  private updateDebug(patch: Partial<EngineDebugSnapshot>) {
    this.debug = { ...this.debug, ...patch };
    const snap = this.getDebugSnapshot();
    this.debugListeners.forEach((cb) => cb(snap));
  }

  private async initWorkerWithVariant(
    jsFile: string,
    wasmFile: string,
    label: string,
    threads: number,
    hashMb: number
  ): Promise<void> {
    const t0 = performance.now();
    this.updateDebug({ loading: true, engineLabel: `Загрузка ${label}…` });

    const [jsAsset, wasmAsset] = await Promise.all([
      loadCachedStockfishAsset(jsFile),
      loadCachedStockfishAsset(wasmFile),
    ]);

    return new Promise<void>((resolve, reject) => {
      let worker: Worker | null = null;
      let uciOk = false;
      let settled = false;
      let ponderSupported = false;
      let chess960Supported = false;

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (worker) {
          try {
            worker.terminate();
          } catch {
            // ignore
          }
        }
        reject(err);
      };

      const timeout = window.setTimeout(() => {
        fail(new Error(`Таймаут загрузки ${label}`));
      }, 35000);

      try {
        // Multi-threaded pthreads work most reliably when main worker script uses HTTP URL + WASM blob hash
        const scriptBase = threads > 1 ? jsAsset.url : jsAsset.blobUrl;
        worker = new Worker(`${scriptBase}#${encodeURIComponent(wasmAsset.blobUrl)}`);
      } catch {
        try {
          worker = new Worker(`${jsAsset.url}#${encodeURIComponent(wasmAsset.blobUrl)}`);
        } catch (err) {
          fail(err instanceof Error ? err : new Error(`Не удалось создать Worker для ${label}`));
          return;
        }
      }

      worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data.trim() : '';
        if (!line) return;

        if (!settled) {
          const eloOpt = line.match(/option name UCI_Elo type spin .* min (\d+) max (\d+)/);
          if (eloOpt) {
            this.eloMin = Number(eloOpt[1]);
            this.eloMax = Number(eloOpt[2]);
          }
          if (line.startsWith('option name Ponder ')) {
            ponderSupported = true;
          }
          if (line.startsWith('option name UCI_Chess960 ')) {
            chess960Supported = true;
          }

          if (line === 'uciok') {
            uciOk = true;
            if (threads > 1) {
              worker!.postMessage(`setoption name Threads value ${threads}`);
            }
            worker!.postMessage(`setoption name Hash value ${hashMb}`);
            worker!.postMessage('setoption name Move Overhead value 30');
            worker!.postMessage('setoption name MultiPV value 1');
            if (ponderSupported) {
              worker!.postMessage('setoption name Ponder value true');
            }
            worker!.postMessage('isready');
          } else if (line === 'readyok' && uciOk) {
            settled = true;
            window.clearTimeout(timeout);
            const oldWorker = this.worker;
            this.worker = worker;
            this.ready = true;
            this.lastMultiPV = 1;
            this.lastLimitStrength = null;
            this.lastElo = null;
            this.lastChess960 = null;
            this.hasPonderOption = ponderSupported;
            this.hasChess960Option = chess960Supported;
            if (oldWorker && oldWorker !== worker) {
              try {
                oldWorker.onmessage = null;
                oldWorker.onerror = null;
                oldWorker.onmessageerror = null;
                oldWorker.terminate();
              } catch {
                // ignore
              }
            }
            const loadMs = Math.round(performance.now() - t0);
            recordEngineLoadTime(loadMs);
            this.updateDebug({
              engineLabel: label,
              engineLoadMs: loadMs,
              threads,
              hashMb,
              ready: true,
              loading: false,
            });
            resolve();
          }
          return;
        }

        // Ignore late messages from a terminated/replaced worker
        if (this.worker !== worker) return;
        this.handleEngineLine(line);
      };

      worker.onmessageerror = (event) => {
        console.error(`[Stockfish] Worker messageerror (${label}):`, event);
        if (!settled) {
          fail(new Error(`Ошибка сообщения Worker (${label})`));
        } else if (this.worker === worker) {
          this.terminateAndReset(`Ошибка сообщения Worker (${label})`);
        }
      };

      worker.onerror = (err) => {
        const message = err.message || `Ошибка Worker (${label})`;
        console.error(`[Stockfish] Worker error (${label}):`, err);
        if (!settled) {
          fail(new Error(message));
        } else if (this.worker === worker) {
          this.terminateAndReset(message);
        }
      };

      worker.postMessage('uci');
    });
  }

  private ensureWorker(): Promise<void> {
    if (this.ready && this.worker) return Promise.resolve();
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = (async () => {
      const mobile = isMobileDevice();
      const hashMb = mobile ? 64 : 128;
      const canUseThreads =
        typeof self !== 'undefined' &&
        Boolean(self.crossOriginIsolated) &&
        typeof SharedArrayBuffer !== 'undefined';

      const baseThreads = canUseThreads
        ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))
        : 1;
      const desiredThreads = mobile ? Math.min(2, baseThreads) : baseThreads;

      this.updateDebug({ loading: true, crossOriginIsolated: canUseThreads, hashMb });

      if (canUseThreads && desiredThreads > 1) {
        const mpCached = await isStockfishAssetCached('stockfish-19.wasm');
        if (mpCached) {
          try {
            await this.initWorkerWithVariant(
              'stockfish-19.js',
              'stockfish-19.wasm',
              'Stockfish 19 NNUE (MP)',
              desiredThreads,
              hashMb
            );
            return;
          } catch {
            // fallback below
          }
        }
      }

      const spCached = await isStockfishAssetCached('stockfish-19-single.wasm');
      if (spCached) {
        try {
          await this.initWorkerWithVariant(
            'stockfish-19-single.js',
            'stockfish-19-single.wasm',
            'Stockfish 19 NNUE (SP)',
            1,
            hashMb
          );
          return;
        } catch {
          // fallback below
        }
      }

      // Cold cache: start Lite immediately (1.8 MB) so bot plays within ~1s, and cache full NNUE in background
      try {
        await this.initWorkerWithVariant(
          'stockfish-19-lite-single.js',
          'stockfish-19-lite-single.wasm',
          'Stockfish 19 (Быстрый старт)',
          1,
          hashMb
        );
        warmFullNnueInBackground();
        return;
      } catch {
        // try full directly
      }

      const candidates: Array<{ js: string; wasm: string; label: string; threads: number }> = [];
      if (canUseThreads && desiredThreads > 1) {
        candidates.push({
          js: 'stockfish-19.js',
          wasm: 'stockfish-19.wasm',
          label: 'Stockfish 19 NNUE (MP)',
          threads: desiredThreads,
        });
      }
      candidates.push({
        js: 'stockfish-19-single.js',
        wasm: 'stockfish-19-single.wasm',
        label: 'Stockfish 19 NNUE (SP)',
        threads: 1,
      });

      let lastErr: Error | null = null;
      for (const c of candidates) {
        try {
          await this.initWorkerWithVariant(c.js, c.wasm, c.label, c.threads, hashMb);
          return;
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
        }
      }

      this.updateDebug({ loading: false, ready: false, engineLabel: 'Ошибка загрузки' });
      this.readyPromise = null;
      throw lastErr || new Error('Не удалось запустить Stockfish');
    })();

    return this.readyPromise;
  }

  private clearSearchTimers(search: PendingSearch) {
    if (search.stopInterval !== undefined) {
      window.clearInterval(search.stopInterval);
      search.stopInterval = undefined;
    }
    if (search.stopAckTimer !== undefined) {
      window.clearTimeout(search.stopAckTimer);
      search.stopAckTimer = undefined;
    }
    if (search.watchdogTimer !== undefined) {
      window.clearTimeout(search.watchdogTimer);
      search.watchdogTimer = undefined;
    }
  }

  private terminateAndReset(reason: string) {
    const err = new Error(reason);
    console.error(`[Stockfish] Сброс и остановка worker: ${reason}`);

    this.engineEpoch += 1;

    const pending = this.currentSearch;
    this.currentSearch = null;
    if (pending) {
      pending.cancelled = true;
      this.clearSearchTimers(pending);
      try {
        pending.reject(err);
      } catch {
        // ignore
      }
    }

    const oldQueue = this.queue;
    this.queue = [];
    for (const item of oldQueue) {
      try {
        item.reject(err);
      } catch {
        // ignore
      }
    }

    this.busy = false;
    this.ready = false;
    this.readyPromise = null;
    this.lastMultiPV = 1;
    this.lastLimitStrength = null;
    this.lastElo = null;
    this.releasePendingStop();

    const oldWorker = this.worker;
    this.worker = null;
    if (oldWorker) {
      try {
        oldWorker.onmessage = null;
        oldWorker.onerror = null;
        oldWorker.onmessageerror = null;
        oldWorker.terminate();
      } catch (e) {
        console.error('[Stockfish] Ошибка terminate():', e);
      }
    }

    this.updateDebug({
      ready: false,
      loading: false,
      pondering: false,
      sourceDetail: reason,
    });
  }

  /**
   * Terminates a stuck worker, resets active search/queue/flags, and starts a fresh worker.
   */
  public async resetAndRestartWorker(reason = 'Перезапуск движка'): Promise<void> {
    this.terminateAndReset(reason);
    await this.ensureWorker();
  }

  private armWatchdog(search: PendingSearch, timeoutMs: number) {
    if (search.watchdogTimer !== undefined) {
      window.clearTimeout(search.watchdogTimer);
    }
    search.watchdogTimer = window.setTimeout(() => {
      if (this.currentSearch !== search || search.cancelled) return;
      this.terminateAndReset(`Таймаут поиска Stockfish (${timeoutMs} мс)`);
    }, timeoutMs);
  }

  private releasePendingStop() {
    if (this.resolvePendingStop) {
      const r = this.resolvePendingStop;
      this.resolvePendingStop = null;
      this.pendingStopPromise = null;
      r();
    }
  }

  private sendStopForSearch(search: PendingSearch, reason: string) {
    if (search.stopSent || !this.worker || this.currentSearch !== search) return;
    search.stopSent = true;
    search.stopReason = reason;
    if (search.stopInterval !== undefined) {
      window.clearInterval(search.stopInterval);
      search.stopInterval = undefined;
    }
    try {
      this.worker.postMessage('stop');
    } catch (e) {
      console.error('[Stockfish] Ошибка отправки stop:', e);
      this.terminateAndReset('Ошибка отправки stop в worker');
      return;
    }
    // If Stockfish doesn't reply with bestmove promptly after `stop`, kill & reset worker instead of hanging
    if (search.stopAckTimer !== undefined) {
      window.clearTimeout(search.stopAckTimer);
    }
    search.stopAckTimer = window.setTimeout(() => {
      if (this.currentSearch !== search) return;
      console.error(`[Stockfish] Нет bestmove после stop (${reason}) — перезапуск worker`);
      this.terminateAndReset('Stockfish не ответил на команду stop');
    }, STOP_ACK_TIMEOUT_MS);
  }

  private startDynamicStopMonitor(search: PendingSearch, cfg: DynamicStopConfig) {
    if (search.stopInterval !== undefined) {
      window.clearInterval(search.stopInterval);
      search.stopInterval = undefined;
    }
    search.dynamicStop = cfg;
    const hardCapMs = Math.max(cfg.criticalMaxMs + 1500, 4500);

    const check = () => {
      if (this.currentSearch !== search || search.stopSent || search.cancelled) {
        this.clearSearchTimers(search);
        return;
      }

      const refStart = search.isPonder && search.hitAt ? search.hitAt : search.startedAt;
      const elapsed = performance.now() - refStart;
      const depth = search.lastDepth;

      // Safety cap so slow phones never hang
      if (elapsed >= hardCapMs) {
        this.sendStopForSearch(search, 'лимит');
        return;
      }

      // Ponderhit with already sufficient depth returns almost immediately
      if (search.isPonder && search.hit && depth >= cfg.minDepth) {
        this.sendStopForSearch(search, 'ponderhit');
        return;
      }

      const line1 = search.linesMap.get(1);
      const line2 = search.linesMap.get(2);
      const gapCp =
        line1 && line2 && Math.abs(line1.depth - line2.depth) <= 1
          ? Math.abs(scoreToComparableCp(line1.score) - scoreToComparableCp(line2.score))
          : 0;

      // Fast obvious recapture / check reply: 200-400 ms
      if (
        cfg.obviousFast &&
        elapsed >= 200 &&
        depth >= cfg.minDepth &&
        ((gapCp > cfg.earlyStopGapCp && search.stableDepths >= 2) ||
          (elapsed >= 380 && search.stableDepths >= 3))
      ) {
        this.sendStopForSearch(search, 'очевидный ход');
        return;
      }

      // "Easy" move early stop: best move unchanged for 4 depths, depth >= 16, gap > 150 cp
      if (
        depth >= cfg.earlyStopMinDepth &&
        search.stableDepths >= cfg.earlyStopStableDepths &&
        gapCp > cfg.earlyStopGapCp
      ) {
        this.sendStopForSearch(search, `ранний стоп (+${Math.round(gapCp)} cp)`);
        return;
      }

      // Normal / extended movetime stop, respecting minimum depth floor
      const budget = search.extendedToCritical ? cfg.criticalMaxMs : cfg.targetMovetimeMs;
      if (elapsed >= budget && depth >= cfg.minDepth) {
        this.sendStopForSearch(
          search,
          search.extendedToCritical ? `продлён ${Math.round(budget)} мс` : `movetime ${Math.round(budget)} мс`
        );
      }
    };

    search.stopInterval = window.setInterval(check, 40);
    // Run immediately once (important for instant ponderhit completion)
    check();
  }

  private handleEngineLine(line: string) {
    const search = this.currentSearch;
    if (!search || search.epoch !== this.engineEpoch) return;

    if (line.startsWith('info ')) {
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const npsMatch = line.match(/\bnps\s+(\d+)/);
      if (depthMatch) search.lastDepth = Math.max(search.lastDepth, Number(depthMatch[1]));
      if (npsMatch) search.lastNps = Number(npsMatch[1]);

      if (line.includes(' pv ') && !line.includes('lowerbound') && !line.includes('upperbound')) {
        const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
        const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
        const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
        const pvMatch = line.match(/\bpv\s+(.+)$/);
        if (!pvMatch) return;

        const rank = multipvMatch ? Number(multipvMatch[1]) : 1;
        const depth = depthMatch ? Number(depthMatch[1]) : search.lastDepth || 1;
        const pvUci = pvMatch[1].trim().split(/\s+/).filter(Boolean);
        if (pvUci.length === 0) return;

        // Normalize strictly to WHITE's perspective
        const turn = search.fen.split(' ')[1];
        const flip = turn === 'b' ? -1 : 1;

        let score: EvalScore = { cp: 0, mate: null };
        if (mateMatch) {
          score = { cp: 0, mate: Number(mateMatch[1]) * flip };
        } else if (cpMatch) {
          score = { cp: Number(cpMatch[1]) * flip, mate: null };
        }

        const pvSan = pvUciToSan(search.fen, pvUci.slice(0, 8), search.isChess960);
        const engineLine: EngineLine = {
          rank,
          depth,
          score,
          evalText: formatEval(score),
          bestMoveUci: pvUci[0],
          bestMoveSan: pvSan[0] || pvUci[0],
          pvUci,
          pvSan,
        };

        const existing = search.linesMap.get(rank);
        if (!existing || depth >= existing.depth) {
          search.linesMap.set(rank, engineLine);
        }

        if (rank === 1 && depth > search.lastDepthTracked) {
          const curCp = scoreToComparableCp(score);
          if (search.lastBestMoveUci === engineLine.bestMoveUci) {
            search.stableDepths += 1;
          } else {
            search.stableDepths = 1;
            // Best move flipped at meaningful depth -> extend to critical budget
            if (search.lastBestMoveUci && depth >= 10) {
              search.extendedToCritical = true;
            }
          }
          // Eval jump >= 100 cp -> extend to critical budget
          if (search.lastEvalCp !== null && Math.abs(curCp - search.lastEvalCp) >= 100 && depth >= 8) {
            search.extendedToCritical = true;
          }
          search.lastDepthTracked = depth;
          search.lastBestMoveUci = engineLine.bestMoveUci;
          search.lastEvalCp = curCp;
        }

        const elapsedMs = Math.round(performance.now() - (search.hitAt ?? search.startedAt));
        const sortedLines = Array.from(search.linesMap.values()).sort((a, b) => a.rank - b.rank);
        if (search.onProgress) {
          search.onProgress({
            lines: sortedLines,
            depth: search.lastDepth,
            nps: search.lastNps,
            elapsedMs,
          });
        }
        // Don't overwrite last move's source while silently pondering in the background
        if (rank === 1 && (!search.isPonder || search.hit) && !search.cancelled) {
          this.updateDebug({
            source: search.sourceOverride ?? 'stockfish',
            depth: search.lastDepth,
            nps: search.lastNps,
            timeMs: elapsedMs,
            lastMoveUci: engineLine.bestMoveUci,
            lastEvalText: engineLine.evalText,
          });
        }
      }
      return;
    }

    if (line.startsWith('bestmove ')) {
      this.clearSearchTimers(search);
      const parts = line.split(/\s+/);
      const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      const lines = Array.from(search.linesMap.values()).sort((a, b) => a.rank - b.rank);
      const elapsedMs = Math.round(performance.now() - (search.hitAt ?? search.startedAt));
      this.currentSearch = null;
      this.releasePendingStop();

      if (search.isPonder) {
        this.updateDebug({ pondering: false });
      }

      if (!search.cancelled && (!search.isPonder || search.hit)) {
        this.updateDebug({
          source: search.sourceOverride ?? 'stockfish',
          ...(search.stopReason ? { sourceDetail: search.stopReason } : {}),
          depth: search.lastDepth,
          nps: search.lastNps,
          timeMs: elapsedMs,
          lastMoveUci: bestMoveUci || '—',
          lastEvalText: lines[0]?.evalText ?? this.debug.lastEvalText,
        });
      }

      if (bestMoveUci && !search.cancelled && (!search.isPonder || search.hit)) {
        if (!isMoveLegalInFen(search.fen, bestMoveUci)) {
          console.error('[Stockfish] Получен нелегальный/устаревший bestmove:', bestMoveUci, 'FEN:', search.fen);
          search.reject(new Error(`Нелегальный ход движка: ${bestMoveUci}`));
          return;
        }
      }

      search.resolve({
        bestMoveUci,
        lines,
        depth: search.lastDepth,
        nps: search.lastNps,
        elapsedMs,
        stopReason: search.stopReason,
      });
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const epoch = this.engineEpoch;
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        epoch,
        reject,
        run: async () => {
          if (epoch !== this.engineEpoch) {
            reject(new Error('Поиск устарел после сброса движка'));
            return;
          }
          try {
            const res = await task();
            resolve(res);
          } catch (err) {
            reject(err);
          }
        },
      });
      void this.drainQueue();
    });
  }

  private async drainQueue() {
    if (this.busy) return;
    this.busy = true;
    const runEpoch = this.engineEpoch;
    try {
      while (this.queue.length > 0 && runEpoch === this.engineEpoch) {
        const next = this.queue.shift();
        if (next) {
          await next.run();
        }
      }
    } finally {
      if (runEpoch === this.engineEpoch) {
        this.busy = false;
      }
    }
  }

  private async waitForPendingStop() {
    if (!this.pendingStopPromise) return;
    const epochBefore = this.engineEpoch;
    await Promise.race([
      this.pendingStopPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]);
    // If a cancelled ponder/search STILL hasn't sent bestmove after 450ms, terminate & restart worker
    // so a delayed stale bestmove can NEVER resolve the next position's search!
    if (epochBefore === this.engineEpoch && this.currentSearch && this.currentSearch.cancelled) {
      console.error('[Stockfish] Отменённый ponder не завершился за 450 мс — перезапуск worker');
      this.terminateAndReset('Таймаут остановки ponder');
      await this.ensureWorker();
    }
  }

  public stopCurrent() {
    if (this.worker && this.currentSearch) {
      this.sendStopForSearch(this.currentSearch, 'остановлено');
    }
  }

  /**
   * Cancels an active background ponder cleanly so subsequent searches never receive stale bestmove output.
   */
  public stopPonder() {
    const search = this.currentSearch;
    if (!search || !search.isPonder || search.hit) return;
    if (search.cancelled) return;
    search.cancelled = true;
    this.clearSearchTimers(search);
    this.updateDebug({ pondering: false });
    if (!this.pendingStopPromise) {
      this.pendingStopPromise = new Promise<void>((resolve) => {
        this.resolvePendingStop = resolve;
      });
    }
    if (this.worker) {
      search.stopSent = true;
      this.worker.postMessage('stop');
    } else {
      this.currentSearch = null;
      this.releasePendingStop();
    }
  }

  public hasPonderHit(userMoveUci: string): boolean {
    if (!userMoveUci) return false;
    const s = this.currentSearch;
    return Boolean(
      s &&
        s.isPonder &&
        !s.cancelled &&
        !s.hit &&
        !s.stopSent &&
        s.predictedMoveUci === userMoveUci
    );
  }

  public clearQueue() {
    const err = new Error('Очередь поиска очищена');
    const oldQueue = this.queue;
    this.queue = [];
    for (const item of oldQueue) {
      try {
        item.reject(err);
      } catch {
        // ignore
      }
    }
    if (this.currentSearch?.isPonder && !this.currentSearch.hit) {
      this.stopPonder();
    } else {
      this.stopCurrent();
    }
  }

  private applyChess960Option(worker: Worker, enabled: boolean) {
    if (!this.hasChess960Option) return;
    if (this.lastChess960 !== enabled) {
      worker.postMessage(`setoption name UCI_Chess960 value ${enabled ? 'true' : 'false'}`);
      this.lastChess960 = enabled;
    }
  }

  /**
   * Call strictly at the beginning of a new game so the hash table and engine state reset cleanly.
   */
  public async newGame(options?: { isChess960?: boolean }): Promise<void> {
    this.stopPonder();
    await this.enqueue(async () => {
      await this.ensureWorker();
      await this.waitForPendingStop();
      const worker = this.worker;
      if (worker) {
        this.applyChess960Option(worker, Boolean(options?.isChess960));
        worker.postMessage('ucinewgame');
        worker.postMessage('isready');
      }
      this.updateDebug({
        source: 'idle',
        sourceDetail: options?.isChess960 ? 'Новая партия (960)' : 'Новая партия',
        depth: 0,
        nps: 0,
        timeMs: 0,
        tablebaseLabel: '—',
        pondering: false,
      });
    });
  }

  private applyStrengthOptions(worker: Worker, fullStrength: boolean, level1To20: number) {
    if (fullStrength || level1To20 >= 20) {
      // Full strength: NO Skill Level downgrade, NO UCI_LimitStrength, NO random errors, NO depth cap
      if (this.lastLimitStrength !== false) {
        worker.postMessage('setoption name UCI_LimitStrength value false');
        this.lastLimitStrength = false;
      }
      this.lastElo = null;
      return;
    }

    // Weak levels (1..19): strictly UCI_Elo only
    const targetElo = levelToElo(level1To20);
    const clampedElo = Math.max(this.eloMin, Math.min(this.eloMax, targetElo));

    if (this.lastLimitStrength !== true) {
      worker.postMessage('setoption name UCI_LimitStrength value true');
      this.lastLimitStrength = true;
    }
    if (this.lastElo !== clampedElo) {
      worker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
      this.lastElo = clampedElo;
    }
  }

  /**
   * Starts pondering (`go ponder`) during the opponent's turn after bot's move.
   * `movesUci` must include the predicted opponent move as its final element.
   */
  public startPonder(opts: {
    predictedFen: string;
    predictedMoveUci: string;
    movesUci: string[];
    level1To20: number;
  }) {
    if (!this.ready || !this.worker) return;
    if (this.busy || this.currentSearch || this.queue.length > 0) return;

    try {
      const g = new Chess(opts.predictedFen);
      if (g.isGameOver()) return;
    } catch {
      return;
    }

    // Verify movesUci matches predictedFen before starting ponder so engine never receives inconsistent state
    let useMovesHistory = false;
    if (opts.movesUci.length > 0) {
      try {
        const replay = new Chess();
        for (const uci of opts.movesUci) {
          const mv = replay.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.length > 4 ? uci[4] : undefined,
          });
          if (!mv) throw new Error('invalid ponder move');
        }
        useMovesHistory = normalizeFenKey4(replay.fen()) === normalizeFenKey4(opts.predictedFen);
      } catch {
        useMovesHistory = false;
      }
    }

    const worker = this.worker;
    const level = Math.max(1, Math.min(20, Math.round(opts.level1To20)));
    const multiPV = level === 20 ? 2 : 1;

    if (this.lastMultiPV !== multiPV) {
      worker.postMessage(`setoption name MultiPV value ${multiPV}`);
      this.lastMultiPV = multiPV;
    }
    this.applyStrengthOptions(worker, level === 20, level);

    const search: PendingSearch = {
      id: this.nextSearchId++,
      epoch: this.engineEpoch,
      fen: opts.predictedFen,
      multiPV,
      startedAt: performance.now(),
      isPonder: true,
      predictedMoveUci: opts.predictedMoveUci,
      hit: false,
      cancelled: false,
      stopSent: false,
      lastDepthTracked: 0,
      lastBestMoveUci: '',
      stableDepths: 0,
      lastEvalCp: null,
      extendedToCritical: false,
      linesMap: new Map(),
      lastDepth: 0,
      lastNps: 0,
      resolve: () => {},
      reject: () => {},
    };

    this.currentSearch = search;
    this.updateDebug({ pondering: true });

    try {
      if (useMovesHistory) {
        worker.postMessage(`position startpos moves ${opts.movesUci.join(' ')}`);
      } else {
        worker.postMessage(`position fen ${opts.predictedFen}`);
      }
      worker.postMessage(this.hasPonderOption ? 'go ponder' : 'go infinite');
    } catch (e) {
      console.error('[Stockfish] Ошибка запуска ponder:', e);
      this.terminateAndReset('Ошибка запуска ponder');
    }
  }

  private consumePonderHit(
    userMoveUci: string,
    expectedFen: string,
    dynamicCfg: DynamicStopConfig
  ): Promise<SearchResult> | null {
    if (!this.hasPonderHit(userMoveUci) || !this.currentSearch || !this.worker) {
      return null;
    }

    const search = this.currentSearch;
    if (normalizeFenKey4(search.fen) !== normalizeFenKey4(expectedFen)) {
      this.stopPonder();
      return null;
    }

    search.hit = true;
    search.hitAt = performance.now();
    search.sourceOverride = 'ponderhit';

    return new Promise<SearchResult>((resolve, reject) => {
      search.resolve = resolve;
      search.reject = reject;

      // Hard watchdog on ponderhit so it can never hang forever
      this.armWatchdog(search, BOT_WATCHDOG_MS);

      this.updateDebug({
        source: 'ponderhit',
        sourceDetail: `ponderhit (глуб. ${search.lastDepth})`,
        pondering: false,
      });

      try {
        if (this.hasPonderOption) {
          this.worker!.postMessage('ponderhit');
        }
      } catch (e) {
        console.error('[Stockfish] Ошибка отправки ponderhit:', e);
        this.terminateAndReset('Ошибка отправки ponderhit');
        return;
      }

      if (search.lastDepth >= dynamicCfg.minDepth) {
        // Already reached good depth while player was thinking -> return almost immediately
        this.sendStopForSearch(search, `ponderhit (глуб. ${search.lastDepth})`);
      } else {
        this.startDynamicStopMonitor(search, dynamicCfg);
      }
    });
  }

  private runSearch(
    fen: string,
    opts: {
      startFen?: string;
      movesUci?: string[];
      depth?: number;
      movetime?: number;
      dynamicStop?: DynamicStopConfig;
      multiPV?: number;
      fullStrength?: boolean;
      level1To20?: number;
      sourceOverride?: MoveSource;
      watchdogMs?: number;
      isChess960?: boolean;
      onProgress?: PendingSearch['onProgress'];
    }
  ): Promise<SearchResult> {
    this.stopPonder();
    return this.enqueue(async () => {
      await this.ensureWorker();
      await this.waitForPendingStop();
      const worker = this.worker;
      if (!worker) throw new Error('Stockfish не инициализирован');

      const isChess960 = Boolean(opts.isChess960);

      if (isChess960) {
        const status = isChess960GameOver(fen);
        if (status.over) {
          return {
            bestMoveUci: '',
            depth: 0,
            nps: 0,
            elapsedMs: 0,
            lines: [
              {
                rank: 1,
                depth: 0,
                score: status.checkmate
                  ? { cp: status.turn === 'w' ? -1500 : 1500, mate: null }
                  : { cp: 0, mate: null },
                evalText: status.checkmate ? (status.turn === 'w' ? '0-1' : '1-0') : '0.0',
                bestMoveUci: '',
                bestMoveSan: '',
                pvUci: [],
                pvSan: [],
              },
            ],
          };
        }
      } else {
        const game = new Chess(fen);
        if (game.isGameOver()) {
          const turn = game.turn();
          return {
            bestMoveUci: '',
            depth: 0,
            nps: 0,
            elapsedMs: 0,
            lines: [
              {
                rank: 1,
                depth: 0,
                score: game.isCheckmate()
                  ? { cp: turn === 'w' ? -1500 : 1500, mate: null }
                  : { cp: 0, mate: null },
                evalText: game.isCheckmate() ? (turn === 'w' ? '0-1' : '1-0') : '0.0',
                bestMoveUci: '',
                bestMoveSan: '',
                pvUci: [],
                pvSan: [],
              },
            ],
          };
        }
      }

      this.applyChess960Option(worker, isChess960);

      const multiPV = Math.max(1, Math.min(4, opts.multiPV ?? 1));
      if (this.lastMultiPV !== multiPV) {
        worker.postMessage(`setoption name MultiPV value ${multiPV}`);
        this.lastMultiPV = multiPV;
      }

      this.applyStrengthOptions(worker, Boolean(opts.fullStrength), opts.level1To20 ?? 20);

      return new Promise<SearchResult>((resolve, reject) => {
        const searchId = this.nextSearchId++;
        const search: PendingSearch = {
          id: searchId,
          epoch: this.engineEpoch,
          fen,
          multiPV,
          startedAt: performance.now(),
          isPonder: false,
          isChess960,
          hit: false,
          cancelled: false,
          stopSent: false,
          sourceOverride: opts.sourceOverride,
          lastDepthTracked: 0,
          lastBestMoveUci: '',
          stableDepths: 0,
          lastEvalCp: null,
          extendedToCritical: false,
          onProgress: opts.onProgress,
          resolve,
          reject,
          linesMap: new Map(),
          lastDepth: 0,
          lastNps: 0,
        };
        this.currentSearch = search;

        if (opts.watchdogMs && opts.watchdogMs > 0) {
          this.armWatchdog(search, opts.watchdogMs);
        }

        try {
          // Proper UCI position command with move history when available
          if (opts.movesUci && opts.movesUci.length > 0) {
            const base =
              opts.startFen && opts.startFen !== DEFAULT_START_FEN ? `fen ${opts.startFen}` : 'startpos';
            worker.postMessage(`position ${base} moves ${opts.movesUci.join(' ')}`);
          } else {
            worker.postMessage(`position fen ${fen}`);
          }

          if (opts.dynamicStop) {
            worker.postMessage('go infinite');
            this.startDynamicStopMonitor(search, opts.dynamicStop);
          } else if (opts.depth && !opts.movetime) {
            worker.postMessage(`go depth ${opts.depth}`);
          } else if (opts.movetime) {
            worker.postMessage(`go movetime ${opts.movetime}`);
          } else {
            worker.postMessage(`go depth ${opts.depth ?? 18}`);
          }
        } catch (e) {
          console.error('[Stockfish] Ошибка запуска поиска:', e);
          this.terminateAndReset('Ошибка запуска поиска Stockfish');
        }
      });
    });
  }

  public async preload(): Promise<void> {
    await this.ensureWorker();
  }

  public async analyzePosition(
    fen: string,
    opts?: {
      depth?: number;
      movetime?: number;
      multiPV?: number;
      onProgress?: PendingSearch['onProgress'];
    }
  ): Promise<EngineLine[]> {
    const pieces = countPieces(fen);
    const phase: GamePhase = pieces < 14 ? 'endgame' : pieces >= 26 ? 'opening' : 'middlegame';
    this.updateDebug({ phase, pieces });

    const res = await this.runSearch(fen, {
      depth: opts?.depth,
      movetime: opts?.movetime,
      multiPV: opts?.multiPV ?? 1,
      fullStrength: true,
      level1To20: 20,
      onProgress: opts?.onProgress,
    });
    return res.lines;
  }

  /**
   * Computes a bot move strictly via:
   * 1. Forced single legal move
   * 2. Syzygy Tablebase (<= 7 pieces)
   * 3. Opening Book (first 12 plies; strongest by statistics at level 20)
   * 4. Lichess Cloud Eval (400 ms timeout, depth > 30)
   * 5. Ponderhit (if player played predicted move)
   * 6. Stockfish NNUE with dynamic budget, early stop & depth >= 14 floor
   */
  public async getBotMove(
    fen: string,
    level1To20: number,
    context?: {
      startFen?: string;
      movesUci?: string[];
      lastMoveWasCapture?: boolean;
      evalDeltaCp?: number;
      remainingMs?: number;
      incrementMs?: number;
      lastUserMoveUci?: string;
      skipExternal?: boolean;
      skipPonder?: boolean;
      forceMovetime?: boolean;
      watchdogMs?: number;
      isChess960?: boolean;
      disableBotBook?: boolean;
      botBehavior?: BotBehaviorConfig;
    }
  ): Promise<{
    uci: string;
    source: MoveSource;
    pvUci?: string[];
    tablebaseLabel?: string;
    bookLabel?: string;
  }> {
    const level = Math.max(1, Math.min(20, Math.round(level1To20)));
    const botBehavior = context?.botBehavior;
    const hasStyleProfile = Boolean(botBehavior?.styleProfile);
    const isWeakCharacterBot = Boolean(botBehavior && botBehavior.rating < 1100);
    const isChess960 = Boolean(context?.isChess960);
    const disableBotBook = Boolean(context?.disableBotBook || isChess960);
    const skipExternal = Boolean(
      context?.skipExternal || isChess960 || isWeakCharacterBot || hasStyleProfile
    );
    const skipPonder = Boolean(
      context?.skipPonder || isChess960 || isWeakCharacterBot || hasStyleProfile
    );
    const plyCount = context?.movesUci?.length ?? 0;
    const pieces = countPieces(fen);
    const mobile = isMobileDevice();
    const watchdogMs = context?.watchdogMs ?? BOT_WATCHDOG_MS;

    // 1. Forced single legal move: play immediately with zero search
    try {
      if (isChess960) {
        const legalUcis = getChess960LegalMovesUci(fen);
        if (legalUcis.length === 1) {
          this.stopPonder();
          const uci = legalUcis[0];
          this.updateDebug({
            source: 'forced',
            sourceDetail: 'Единственный легальный ход',
            phase: pieces < 14 ? 'endgame' : plyCount <= 12 ? 'opening' : 'middlegame',
            pieces,
            depth: 0,
            nps: 0,
            timeMs: 0,
            lastMoveUci: uci,
            tablebaseLabel: '—',
          });
          return { uci, source: 'forced' };
        }
        if (legalUcis.length === 0) {
          this.stopPonder();
          return { uci: '', source: 'forced' };
        }
      } else {
        const checkGame = new Chess(fen);
        const legalMoves = checkGame.moves({ verbose: true });
        if (legalMoves.length === 1) {
          this.stopPonder();
          const m = legalMoves[0];
          const uci = `${m.from}${m.to}${m.promotion || ''}`;
          this.updateDebug({
            source: 'forced',
            sourceDetail: 'Единственный легальный ход',
            phase: pieces < 14 ? 'endgame' : plyCount <= 12 ? 'opening' : 'middlegame',
            pieces,
            depth: 0,
            nps: 0,
            timeMs: 0,
            lastMoveUci: uci,
            tablebaseLabel: '—',
          });
          return { uci, source: 'forced' };
        }
        if (legalMoves.length === 0) {
          this.stopPonder();
          return { uci: '', source: 'forced' };
        }
      }
    } catch {
      // fall through to normal flow
    }

    // 1b. Weak character bots occasionally play a spontaneous or styled random legal move
    if (
      botBehavior &&
      botBehavior.randomMoveChance > 0 &&
      Math.random() < botBehavior.randomMoveChance
    ) {
      const randomUci = isChess960
        ? pickRandomChess960LegalMoveUci(fen)
        : pickStyledRandomMoveUci(fen, botBehavior.style, plyCount);
      if (randomUci && isMoveLegalForVariant(fen, randomUci, isChess960)) {
        this.stopPonder();
        await new Promise((r) => window.setTimeout(r, 220 + Math.floor(Math.random() * 200)));
        this.updateDebug({
          source: 'stockfish',
          sourceDetail: `Случайный ход (${botBehavior.rating})`,
          phase: pieces < 14 ? 'endgame' : plyCount <= 12 ? 'opening' : 'middlegame',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: 260,
          lastMoveUci: randomUci,
          tablebaseLabel: '—',
        });
        return { uci: randomUci, source: 'stockfish' };
      }
    }

    // Check if player hit an active ponder move right away
    const timing = computeDynamicMovetime({
      fen,
      plyCount,
      lastMoveWasCapture: context?.lastMoveWasCapture,
      evalDeltaCp: context?.evalDeltaCp,
      remainingMs: context?.remainingMs,
      incrementMs: context?.incrementMs,
      isMobile: mobile,
    });

    const obviousFast = isObviousRecaptureOrCheckReply(fen, context?.lastMoveWasCapture);
    const dynamicCfg: DynamicStopConfig = {
      targetMovetimeMs: timing.movetime,
      criticalMaxMs: timing.criticalMaxMs,
      minDepth: 14,
      obviousFast,
      earlyStopGapCp: 150,
      earlyStopMinDepth: 16,
      earlyStopStableDepths: 4,
    };

    // 2. Syzygy Tablebase (<= 7 pieces, strict 400ms timeout)
    if (!skipExternal && pieces <= 7) {
      const t0 = performance.now();
      const tb = await queryLichessTablebase(fen, { timeoutMs: 400 });
      if (
        tb &&
        isMoveLegalInFen(fen, tb.uci) &&
        (tb.category === 'win' ||
          tb.category === 'maybe-win' ||
          tb.category === 'cursed-win' ||
          tb.category === 'draw' ||
          tb.category === 'blessed-loss' ||
          level >= 15)
      ) {
        this.stopPonder();
        this.updateDebug({
          source: 'tablebase',
          sourceDetail: `Syzygy (${tb.category})`,
          phase: 'endgame',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: tb.uci,
          lastEvalText: tb.labelRu,
          tablebaseLabel: tb.labelRu,
        });
        return { uci: tb.uci, source: 'tablebase', tablebaseLabel: tb.labelRu };
      }
    }

    // 2b. Dedicated Great Players opening book (disabled in Chess960 & custom positions)
    if (!disableBotBook && botBehavior?.openingBookId && plyCount <= 22) {
      const bookHit = getBotOpeningBookMove(botBehavior.openingBookId, fen);
      if (bookHit && isMoveLegalInFen(fen, bookHit.uci)) {
        this.stopPonder();
        const delayMs = botBehavior.fastMoves
          ? 140 + Math.floor(Math.random() * 120)
          : 260 + Math.floor(Math.random() * 200);
        await new Promise((r) => window.setTimeout(r, delayMs));
        this.updateDebug({
          source: 'book',
          sourceDetail: bookHit.name,
          phase: 'opening',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: delayMs,
          lastMoveUci: bookHit.uci,
          lastEvalText: 'Дебютная книга',
          tablebaseLabel: '—',
        });
        return { uci: bookHit.uci, source: 'book', bookLabel: bookHit.name };
      }
    }

    // 3. Opening book (first 12 plies, 400ms timeout): Lichess Masters Explorer -> local ECO database
    if (!skipExternal && plyCount <= 12) {
      const t0 = performance.now();
      const lichessBook = await queryLichessOpeningBook(fen, { pickBest: level === 20, timeoutMs: 400 });
      if (lichessBook && isMoveLegalInFen(fen, lichessBook.uci)) {
        this.stopPonder();
        this.updateDebug({
          source: 'book',
          sourceDetail: lichessBook.label || 'Lichess Masters',
          phase: 'opening',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: lichessBook.uci,
          lastEvalText: 'Теория',
          tablebaseLabel: '—',
        });
        return { uci: lichessBook.uci, source: 'book', bookLabel: lichessBook.label };
      }

      const ecoMove = getEcoBookMove(fen);
      if (ecoMove && isMoveLegalInFen(fen, ecoMove.uci)) {
        this.stopPonder();
        this.updateDebug({
          source: 'book',
          sourceDetail: `${ecoMove.eco}: ${ecoMove.name}`,
          phase: 'opening',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: ecoMove.uci,
          lastEvalText: 'Теория',
          tablebaseLabel: '—',
        });
        return { uci: ecoMove.uci, source: 'book', bookLabel: `${ecoMove.eco}: ${ecoMove.name}` };
      }
    }

    // 4. Active ponder hit (skip cloud latency when we already have deep engine analysis)
    if (!skipPonder) {
      const userMoveUci = context?.lastUserMoveUci ?? '';
      const ponderPromise = userMoveUci ? this.consumePonderHit(userMoveUci, fen, dynamicCfg) : null;
      if (ponderPromise) {
        this.updateDebug({ phase: timing.phase, pieces: timing.pieces, tablebaseLabel: '—' });
        try {
          const res = await ponderPromise;
          if (res.bestMoveUci && isMoveLegalInFen(fen, res.bestMoveUci)) {
            return {
              uci: res.bestMoveUci,
              source: 'ponderhit',
              pvUci: res.lines[0]?.pvUci,
            };
          }
        } catch (err) {
          console.error('[Stockfish] Ошибка ponderhit — переход к обычному поиску:', err);
        }
      }
    }

    // 5. Lichess Cloud Eval (400 ms timeout; use immediately if depth > 30)
    if (!skipExternal && level >= 16) {
      const t0 = performance.now();
      const cloud = await queryLichessCloudEval(fen);
      if (cloud && cloud.depth > 30 && isMoveLegalInFen(fen, cloud.uci)) {
        this.stopPonder();
        this.updateDebug({
          source: 'cloud',
          sourceDetail: `Lichess Cloud (глуб. ${cloud.depth})`,
          phase: timing.phase,
          pieces: timing.pieces,
          depth: cloud.depth,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: cloud.uci,
          lastEvalText: cloud.evalText,
          tablebaseLabel: '—',
        });
        return {
          uci: cloud.uci,
          source: 'cloud',
          pvUci: cloud.pvUci,
        };
      }
    }

    // 6. Stockfish NNUE with dynamic budget (or explicit movetime on retry)
    this.updateDebug({
      source: 'stockfish',
      sourceDetail: timing.sharpBonus
        ? `movetime ${timing.movetime} мс (острая)`
        : `movetime ${timing.movetime} мс`,
      phase: timing.phase,
      pieces: timing.pieces,
      tablebaseLabel: '—',
    });

    const isFullStrength = level === 20;
    const useDynamic = isFullStrength && !context?.forceMovetime && !hasStyleProfile;
    const wantStyledMultiPv =
      !useDynamic &&
      Boolean(
        botBehavior &&
          (hasStyleProfile || botBehavior.blunderChance > 0 || botBehavior.style !== 'balanced')
      );
    const searchMultiPv = useDynamic ? 2 : wantStyledMultiPv ? 4 : 1;
    const movetimeBudget = botBehavior?.fastMoves
      ? Math.min(timing.movetime, 700)
      : hasStyleProfile
        ? Math.min(timing.movetime, 2400)
        : botBehavior && botBehavior.rating < 1100
          ? Math.min(timing.movetime, 750)
          : Math.min(timing.movetime, 4500);

    const res = await this.runSearch(fen, {
      startFen: context?.startFen,
      movesUci: context?.movesUci,
      movetime: useDynamic ? undefined : movetimeBudget,
      dynamicStop: useDynamic ? dynamicCfg : undefined,
      multiPV: searchMultiPv,
      fullStrength: isFullStrength,
      level1To20: level,
      sourceOverride: 'stockfish',
      watchdogMs,
      isChess960,
    });

    if (botBehavior && wantStyledMultiPv && res.lines.length > 0) {
      const styled = selectMultiPvMoveWithPersonality(
        fen,
        res.lines,
        botBehavior,
        plyCount,
        isChess960
      );
      if (styled) {
        return {
          uci: styled.uci,
          source: 'stockfish',
          pvUci: styled.pvUci,
        };
      }
    }

    if (res.bestMoveUci && isMoveLegalForVariant(fen, res.bestMoveUci, isChess960)) {
      return {
        uci: res.bestMoveUci,
        source: 'stockfish',
        pvUci: res.lines[0]?.pvUci,
      };
    }

    throw new Error('Stockfish не вернул легальный ход');
  }

  /**
   * Emergency fallback move: tries a fast low-depth search; if that fails too, picks a random legal move.
   */
  public async getFallbackMove(
    fen: string,
    level1To20: number,
    options?: { isChess960?: boolean }
  ): Promise<{ uci: string; kind: 'low_depth' | 'random' }> {
    const isChess960 = Boolean(options?.isChess960);
    try {
      const res = await this.runSearch(fen, {
        depth: FALLBACK_DEPTH,
        multiPV: 1,
        fullStrength: level1To20 >= 20,
        level1To20,
        sourceOverride: 'stockfish',
        watchdogMs: 4000,
        isChess960,
      });
      if (res.bestMoveUci && isMoveLegalForVariant(fen, res.bestMoveUci, isChess960)) {
        return { uci: res.bestMoveUci, kind: 'low_depth' };
      }
    } catch (err) {
      console.error('[Stockfish] Резервный поиск на малой глубине не удался:', err);
    }

    const randomUci = isChess960
      ? pickRandomChess960LegalMoveUci(fen)
      : pickRandomLegalMoveUci(fen);
    return { uci: randomUci, kind: 'random' };
  }
}

export const stockfishEngine = new StockfishEngine();
