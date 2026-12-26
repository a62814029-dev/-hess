export type AppMode = 'home' | 'study' | 'play' | 'puzzles' | 'coach' | 'review' | 'stats' | 'coords' | 'leaderboard' | 'more' | 'settings';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type HintTimeMode = 'bullet' | 'blitz' | 'rapid';

export type PieceColor = 'w' | 'b';

export type MoveClassificationId =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface MoveClassificationMeta {
  id: MoveClassificationId;
  label: string;
  symbol: string;
  color: string;
  bgColor: string;
  textColor: string;
  description: string;
}

export interface EvalScore {
  /** Centipawns from White's perspective. Undefined if mate is set. */
  cp: number;
  /** Moves to mate from White's perspective (+N = White mates in N, -N = Black mates in N). */
  mate: number | null;
}

export interface EngineLine {
  rank: number;
  depth: number;
  score: EvalScore;
  evalText: string;
  bestMoveUci: string;
  bestMoveSan: string;
  pvUci: string[];
  pvSan: string[];
}

export interface AnalyzedMove {
  ply: number; // 1-based half-move index
  moveNumber: number; // 1-based full-move index
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  classification: MoveClassificationId;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  winProbBefore: number; // from mover's perspective 0..100
  winProbAfter: number; // from mover's perspective 0..100
  winProbLoss: number; // >= 0
  bestMoveUci?: string;
  bestMoveSan?: string;
  bestLinesBefore: EngineLine[];
  openingName?: string;
  ecoCode?: string;
  explanation?: string;
  isSacrifice?: boolean;
  isEvaluating?: boolean;
}

export interface TimeControl {
  id: string;
  label: string;
  initialSeconds: number; // 0 = no clock
  incrementSeconds: number;
}

export interface GameReviewSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteCounts: Record<MoveClassificationId, number>;
  blackCounts: Record<MoveClassificationId, number>;
  moves: AnalyzedMove[];
}

export interface SavedGameRecord {
  id: string;
  date: string;
  playerColor: PieceColor;
  botLevel: number;
  result: string;
  resultReason: string;
  pgn: string;
  movesCount: number;
  openingName?: string;
  whiteAccuracy?: number;
  blackAccuracy?: number;
}

export interface LessonMoveExplanation {
  title: string;
  idea: string;
  concept: 'центр' | 'развитие' | 'безопасность' | 'тактика' | 'жертва' | 'дебют';
}

export interface LessonBranch {
  id: string;
  name: string;
  eco?: string;
  movesSan: string[];
  /** Move notes keyed by 0-based ply index (used when learning primary color or shared). */
  moveNotes: Record<number, LessonMoveExplanation>;
  /** Optional move notes specifically for Black when studying dual-color openings/gambits. */
  blackMoveNotes?: Record<number, LessonMoveExplanation>;
}

export interface LessonDefinition {
  id: string;
  category: 'opening' | 'gambit';
  eco: string;
  title: string;
  subtitle: string;
  /** Short 1-line description of the core idea shown on catalog cards. */
  shortIdea: string;
  difficulty: 'Новичок' | 'Средний' | 'Продвинутый';
  playerColor: PieceColor;
  /** Sides that can study this opening/gambit (if includes both 'w' and 'b', card shows dual buttons). */
  playableColors: PieceColor[];
  description: string;
  keyIdeas: string[];
  branches: LessonBranch[];
}

export interface SacrificeStep {
  fen: string;
  moveSan?: string;
  from?: string;
  to?: string;
  title: string;
  description: string;
  whatWeGive?: string;
  whatWeGet?: string;
  whyGood?: string;
  arrows?: Array<{ startSquare: string; endSquare: string; color: string }>;
}

export interface SacrificeLesson {
  id: string;
  categoryLabel: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  summary: string;
  playerColor: PieceColor;
  theme: 'king' | 'tempo' | 'lines' | 'positional';
  costLabel: string;
  goalType: 'king' | 'lines' | 'tempo' | 'position';
  difficulty: 'Новичок' | 'Средний' | 'Продвинутый';
  ideaArrow: { startSquare: string; endSquare: string };
  steps: SacrificeStep[];
}

export interface LessonProgress {
  completed: boolean;
  quizPassed: boolean;
  bestQuizAccuracy: number;
  lastPracticed: string;
  /** Keys formatted as `${branchId}:${color}` */
  completedBranches?: Record<string, boolean>;
}

export interface TopicStat {
  topicId: string;
  topicLabel: string;
  section: 'middlegame' | 'endgame';
  attempts: number;
  correct: number;
  bestAccuracy: number;
  lastPracticed: string;
}

export interface StudySectionLessonProgress {
  lessonId: string;
  bestAccuracy: number;
  completedGames: number;
  totalGames: number;
  unlocked: boolean;
  completed: boolean;
  lastPracticed: string;
}

export interface DailyStreakState {
  currentStreak: number;
  lastActiveDate: string; // YYYY-MM-DD local
  totalActiveDays: number;
  bestStreak?: number;
  activeDates?: string[]; // YYYY-MM-DD local, last 30 days
}

export interface UserProgressStore {
  lessons: Record<string, LessonProgress>;
  sacrificesCompleted: Record<string, boolean>;
  middlegameLessons: Record<string, StudySectionLessonProgress>;
  endgameLessons: Record<string, StudySectionLessonProgress>;
  topicStats: Record<string, TopicStat>;
  dailyStreak: DailyStreakState;
  savedGames: SavedGameRecord[];
  soundEnabled: boolean;
  highlightLastMove: boolean;
  ponderEnabled: boolean;
  premoveEnabled?: boolean;
  preferredBotLevel: number;
  preferredStudyColor: PieceColor;
  unlockAllLessons?: boolean;
  mascotEnabled?: boolean;
  studyOnboardingDone?: boolean;
  boardTheme?: BoardThemeId;
  showCoordinates?: boolean;
  playerDisplayName?: string;
  ratingStats?: PlayerRatingStats;
}

export interface RatingHistoryPoint {
  gameId: string;
  date: string;
  botLevel: number;
  botRating: number;
  playerColor: PieceColor;
  result: string;
  outcome: 'win' | 'draw' | 'loss';
  movesCount: number;
  ratingBefore: number;
  ratingAfter: number;
  delta: number;
}

export interface PlayerRatingStats {
  rating: number;
  peakRating: number;
  wins: number;
  draws: number;
  losses: number;
  processedGameIds: string[];
  history: RatingHistoryPoint[];
}

export type BoardThemeId = 'knightly' | 'walnut' | 'slate' | 'olive';


