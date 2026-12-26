import type {
  PieceColor,
  PlayerRatingStats,
  RatingHistoryPoint,
  SavedGameRecord,
} from '../types/chess';
import { estimateBotElo } from '../engine/stockfishService';

export const INITIAL_PLAYER_ELO = 800;
export const ELO_K_FACTOR = 32;
const MAX_HISTORY_POINTS = 200;
const MAX_PROCESSED_IDS = 1000;

export function createEmptyRatingStats(): PlayerRatingStats {
  return {
    rating: INITIAL_PLAYER_ELO,
    peakRating: INITIAL_PLAYER_ELO,
    wins: 0,
    draws: 0,
    losses: 0,
    processedGameIds: [],
    history: [],
  };
}

export function getGameOutcome(
  result: string,
  playerColor: PieceColor
): 'win' | 'draw' | 'loss' {
  if (result === '1/2-1/2') return 'draw';
  if (
    (result === '1-0' && playerColor === 'w') ||
    (result === '0-1' && playerColor === 'b')
  ) {
    return 'win';
  }
  return 'loss';
}

export function isRatedBotGame(game: Pick<SavedGameRecord, 'botLevel' | 'movesCount'>): boolean {
  return (
    typeof game.botLevel === 'number' &&
    game.botLevel >= 1 &&
    game.botLevel <= 20 &&
    typeof game.movesCount === 'number' &&
    game.movesCount >= 2
  );
}

/**
 * Standard Elo formula with K = 32.
 * Returns the rounded rating change for the player.
 */
export function calculateEloDelta(
  playerRating: number,
  botRating: number,
  outcome: 'win' | 'draw' | 'loss',
  kFactor = ELO_K_FACTOR
): number {
  const score = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  const expected = 1 / (1 + Math.pow(10, (botRating - playerRating) / 400));
  return Math.round(kFactor * (score - expected));
}

export function normalizeRatingStats(
  raw: unknown,
  existingSavedGames: SavedGameRecord[]
): PlayerRatingStats {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<PlayerRatingStats>;
    const rating =
      typeof obj.rating === 'number' && Number.isFinite(obj.rating)
        ? Math.round(obj.rating)
        : INITIAL_PLAYER_ELO;
    const peakRating =
      typeof obj.peakRating === 'number' && Number.isFinite(obj.peakRating)
        ? Math.max(rating, Math.round(obj.peakRating))
        : Math.max(INITIAL_PLAYER_ELO, rating);
    const wins =
      typeof obj.wins === 'number' && Number.isFinite(obj.wins) && obj.wins >= 0
        ? Math.floor(obj.wins)
        : 0;
    const draws =
      typeof obj.draws === 'number' && Number.isFinite(obj.draws) && obj.draws >= 0
        ? Math.floor(obj.draws)
        : 0;
    const losses =
      typeof obj.losses === 'number' && Number.isFinite(obj.losses) && obj.losses >= 0
        ? Math.floor(obj.losses)
        : 0;
    const processedGameIds = Array.isArray(obj.processedGameIds)
      ? obj.processedGameIds.filter((id): id is string => typeof id === 'string').slice(-MAX_PROCESSED_IDS)
      : [];
    const history = Array.isArray(obj.history)
      ? obj.history
          .filter(
            (p): p is RatingHistoryPoint =>
              Boolean(p) &&
              typeof p === 'object' &&
              typeof (p as RatingHistoryPoint).gameId === 'string' &&
              typeof (p as RatingHistoryPoint).ratingAfter === 'number'
          )
          .slice(-MAX_HISTORY_POINTS)
      : [];

    return {
      rating,
      peakRating,
      wins,
      draws,
      losses,
      processedGameIds,
      history,
    };
  }

  // First-time migration: compute cleanly from already-saved eligible bot games (oldest -> newest)
  let stats = createEmptyRatingStats();
  if (Array.isArray(existingSavedGames) && existingSavedGames.length > 0) {
    const chronological = [...existingSavedGames].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    for (const game of chronological) {
      stats = applyRatedGameToStats(stats, game);
    }
  }
  return stats;
}

export function applyRatedGameToStats(
  prev: PlayerRatingStats,
  game: SavedGameRecord
): PlayerRatingStats {
  if (!isRatedBotGame(game)) return prev;
  if (!game.id || prev.processedGameIds.includes(game.id)) return prev;
  if (prev.history.some((h) => h.gameId === game.id)) return prev;

  const botRating = estimateBotElo(game.botLevel);
  const outcome = getGameOutcome(game.result, game.playerColor);
  const delta = calculateEloDelta(prev.rating, botRating, outcome, ELO_K_FACTOR);
  const ratingBefore = prev.rating;
  const ratingAfter = Math.max(100, ratingBefore + delta);
  const appliedDelta = ratingAfter - ratingBefore;

  const point: RatingHistoryPoint = {
    gameId: game.id,
    date: game.date,
    botLevel: game.botLevel,
    botRating,
    playerColor: game.playerColor,
    result: game.result,
    outcome,
    movesCount: game.movesCount,
    ratingBefore,
    ratingAfter,
    delta: appliedDelta,
  };

  return {
    rating: ratingAfter,
    peakRating: Math.max(prev.peakRating, ratingAfter),
    wins: prev.wins + (outcome === 'win' ? 1 : 0),
    draws: prev.draws + (outcome === 'draw' ? 1 : 0),
    losses: prev.losses + (outcome === 'loss' ? 1 : 0),
    processedGameIds: [...prev.processedGameIds, game.id].slice(-MAX_PROCESSED_IDS),
    history: [...prev.history, point].slice(-MAX_HISTORY_POINTS),
  };
}
