import type { PieceColor } from '../types/chess';

export interface DailyPuzzleSpec {
  id: string;
  title: string;
  hint: string;
  fen: string;
  playerColor: PieceColor;
  /** Primary expected move (SAN), verified legal. Stockfish accepts best move or <= 50 cp loss. */
  bestMoveSan: string;
  bestMoveUci: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: 'footprints' | 'flame' | 'target' | 'puzzle' | 'chest' | 'trophy';
}

export const DAILY_GOAL_TARGET = 2;

/**
 * Curated daily puzzles (14 real tactical & endgame positions).
 * Verified legal via chess.js; player moves are checked by Stockfish (<= 50 cp tolerance).
 */
export const DAILY_PUZZLES: DailyPuzzleSpec[] = [
  {
    id: 'dp-back-rank-mate',
    title: 'Мат на последней линии',
    hint: 'Королю чёрных некуда уйти из-за своих пешек',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Rd8#',
    bestMoveUci: 'd1d8',
  },
  {
    id: 'dp-deflection-c8',
    title: 'Отвлечение и мат',
    hint: 'Сыграйте решительно по восьмой горизонтали',
    fen: '2r3k1/5ppp/8/8/8/2Q5/5PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Qxc8+',
    bestMoveUci: 'c3c8',
  },
  {
    id: 'dp-pin-d8',
    title: 'Удар по связке',
    hint: 'Используйте слабость последней линии чёрных',
    fen: '3r2k1/5ppp/8/8/8/8/1Q3PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Rxd8#',
    bestMoveUci: 'd1d8',
  },
  {
    id: 'dp-discovered-check',
    title: 'Вскрытый шах',
    hint: 'Уведите слона так, чтобы открыть линию ладье',
    fen: '4k3/4q3/8/8/8/4B3/8/4R1K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Bc5',
    bestMoveUci: 'e3c5',
  },
  {
    id: 'dp-bishop-queen-mate',
    title: 'Мат со слоном',
    hint: 'Слон уже контролирует поля бегства короля',
    fen: '6k1/5p1p/5Bp1/8/8/8/5PPP/3Q2K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Qd8#',
    bestMoveUci: 'd1d8',
  },
  {
    id: 'dp-black-mate-1',
    title: 'Слабость 1-й линии',
    hint: 'Завершите атаку чёрных одним точным ходом',
    fen: '6k1/5ppp/8/8/8/8/4qPPP/6K1 b - - 0 1',
    playerColor: 'b',
    bestMoveSan: 'Qe1#',
    bestMoveUci: 'e2e1',
  },
  {
    id: 'dp-pawn-break',
    title: 'Пешечный прорыв',
    hint: 'Пожертвуйте центральную пешку, чтобы пройти в ферзи',
    fen: '8/ppp5/8/PPP5/8/8/8/4K2k w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'b6',
    bestMoveUci: 'b5b6',
  },
  {
    id: 'dp-pawn-fork',
    title: 'Вилка пешкой',
    hint: 'Одна пешка атакует две фигуры чёрных сразу',
    fen: 'r3k3/8/8/3b1n2/8/4P3/5P2/4K3 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'e4',
    bestMoveUci: 'e3e4',
  },
  {
    id: 'dp-weak-f7',
    title: 'Слабый пункт f7',
    hint: 'Ферзь и слон целятся в самую слабую пешку',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    playerColor: 'w',
    bestMoveSan: 'Qxf7#',
    bestMoveUci: 'h5f7',
  },
  {
    id: 'dp-fried-liver',
    title: 'Жертва на f7',
    hint: 'Классический удар коня с выходом короля в центр',
    fen: 'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6',
    playerColor: 'w',
    bestMoveSan: 'Nxf7',
    bestMoveUci: 'g5f7',
  },
  {
    id: 'dp-lasker-h7',
    title: 'Штурм рокировки',
    hint: 'Классическая идея Эмануэля Ласкера на h7',
    fen: 'r4rk1/1b2bppp/ppq1p3/2ppB2n/5P2/1P1BP3/P1PPQ1PP/R4RK1 w - - 0 15',
    playerColor: 'w',
    bestMoveSan: 'Bxh7+',
    bestMoveUci: 'd3h7',
  },
  {
    id: 'dp-anastasia-mate',
    title: 'Мат Анастасии',
    hint: 'Конь отрезал короля — время вскрыть вертикаль h',
    fen: 'r2q1r1k/ppp1Nppp/2np4/4p3/4P3/2P1B2R/PP3PPP/R2Q2K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Rxh7+',
    bestMoveUci: 'h3h7',
  },
  {
    id: 'dp-exchange-f6',
    title: 'Устранение защитника',
    hint: 'Ладья может снести главного защитника пункта h7',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NB1R1Q/PPP2PPP/R1B3K1 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Rxf6',
    bestMoveUci: 'f3f6',
  },
  {
    id: 'dp-skewer-rook',
    title: 'Сквозной удар',
    hint: 'Объявите шах, чтобы выиграть ладью в углу',
    fen: 'k7/8/8/8/8/8/1r6/K2R4 w - - 0 1',
    playerColor: 'w',
    bestMoveSan: 'Rd8+',
    bestMoveUci: 'd1d8',
  },
];

/** 30 short, practical coach tips rotated daily by local date (no AI requests). */
export const COACH_TIPS: string[] = [
  'В дебюте выводите коней раньше слонов — у них меньше хороших полей на выбор.',
  'Не ходите одной и той же фигурой дважды в начале партии, если нет прямой угрозы.',
  'Рокируйтесь пораньше: король в безопасности освобождает ладьи для атаки.',
  'Прежде чем сделать ход, спросите себя: что изменилось после хода соперника?',
  'Всегда проверяйте три типа ходов: шахи, взятия и угрозы.',
  'Держите ладьи на открытых вертикалях — там они контролируют всю доску.',
  'Конь на краю доски стоит хуже, чем в центре: на краю у него вдвое меньше полей.',
  'Пара слонов особенно сильна в открытых позициях с пешками на обоих флангах.',
  'Не забывайте про «форточку» для короля, чтобы избежать мата на последней горизонтали.',
  'В эндшпиле король становится сильной боевой фигурой — ведите его в центр.',
  'Связанная фигура не защищает по-настоящему — ищите способы этим воспользоваться.',
  'Если соперник атакует на фланге, чаще всего лучший ответ — контрудар в центре.',
  'Ставьте ладью позади проходной пешки — и своей, и чужой.',
  'Меняйте фигуры, когда защищаетесь, и оставляйте их на доске, когда атакуете.',
  'Пешки назад не ходят — берегите пешечное прикрытие своего короля.',
  'Перед взятием пешки проверьте, не откроет ли это линию против вашего короля.',
  'Если не видите тактики, улучшите положение самой пассивной своей фигуры.',
  'В позициях с разноцветными слонами выше шансы на ничью, но сильнее атака.',
  'Сдваивайте ладьи на седьмой горизонтали: они парализуют лагерь соперника.',
  'Считайте хотя бы на один ход глубже, чем кажется нужным.',
  'Иногда самый сильный ход — это профилактика, мешающая плану соперника.',
  'Не торопитесь в выигранной позиции: уберите контригру соперника.',
  'Когда атакуете короля, подводите к атаке все доступные фигуры, а не одну.',
  'Контроль центра позволяет быстро перебрасывать фигуры с фланга на фланг.',
  'После каждого хода соперника ищите незащищённые фигуры и ослабленные поля.',
  'Проходная пешка опасна, даже если до превращения далеко: она отвлекает фигуры.',
  'Пат — главное оружие слабейшей стороны в безнадёжных окончаниях.',
  'Ошибайтесь на тренировках, а не в партиях: каждый разбор учит сильнее победы.',
  'Два сильных хода лучше одной рискованной ловушки.',
  'Занимайтесь понемногу, но каждый день — регулярность важнее марафонов.',
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-lesson',
    title: 'Первый шаг',
    description: 'Пройди 1 урок в миттельшпиле или эндшпиле',
    color: '#81B64C',
    icon: 'footprints',
  },
  {
    id: 'streak-3',
    title: 'Серия 3 дня',
    description: 'Занимайся 3 дня подряд',
    color: '#F59E0B',
    icon: 'flame',
  },
  {
    id: 'sharp-eye',
    title: 'Точность',
    description: 'Набери 95% или выше в любом уроке',
    color: '#26C2A3',
    icon: 'target',
  },
  {
    id: 'puzzle-solver',
    title: 'Задачник',
    description: 'Реши хотя бы 1 задачу дня',
    color: '#F7C631',
    icon: 'puzzle',
  },
  {
    id: 'chest-finder',
    title: 'Кладоискатель',
    description: 'Открой сундук-награду на дорожке',
    color: '#E58F2A',
    icon: 'chest',
  },
  {
    id: 'scholar-5',
    title: 'Знаток',
    description: 'Пройди 5 уроков в сумме',
    color: '#5C8BB0',
    icon: 'trophy',
  },
];

/** Stable integer day index from YYYY-MM-DD local key. */
export function getDayIndexFromDateKey(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.floor(utcMs / 86_400_000);
}

export function getDailyPuzzleForDate(dateKey: string): DailyPuzzleSpec {
  const idx = Math.abs(getDayIndexFromDateKey(dateKey)) % DAILY_PUZZLES.length;
  return DAILY_PUZZLES[idx];
}

export function getCoachTipForDate(dateKey: string): string {
  const idx = Math.abs(getDayIndexFromDateKey(dateKey)) % COACH_TIPS.length;
  return COACH_TIPS[idx];
}
