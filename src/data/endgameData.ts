import type { DifficultyLevel, PieceColor } from '../types/chess';

export interface EndgameHighlightSquare {
  square: string;
  color: 'green' | 'gold' | 'red';
}

export interface EndgameIdeaArrow {
  startSquare: string;
  endSquare: string;
  color: string;
}

export interface EndgameIdeaStep {
  title: string;
  text: string;
  fen: string;
  orientation?: PieceColor;
  arrows?: EndgameIdeaArrow[];
  highlightSquares?: EndgameHighlightSquare[];
  lastMove?: { from: string; to: string };
}

export interface EndgamePuzzleSpec {
  id: string;
  difficulty: 'easy' | 'medium' | 'hard';
  label: string;
  description: string;
  fen: string;
  playerColor: PieceColor;
  targetOutcome: 'win' | 'draw';
  hintIdea: string;
  /** When set, generates a fresh legal random K+Q/R vs K FEN every run */
  isRandomMate?: 'q' | 'r';
}

export interface EndgameLessonSpec {
  id: string;
  order: number;
  topicId: string;
  topicLabel: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  iconName:
    | 'crown'
    | 'castle'
    | 'footprints'
    | 'arrowUpRight'
    | 'shieldCheck'
    | 'swords'
    | 'sparkles'
    | 'scale'
    | 'split'
    | 'flag';
  estimatedMinutes: number;
  targetOutcome: 'win' | 'draw';
  isInteractive: boolean;
  ideaSteps: EndgameIdeaStep[];
  puzzles: EndgamePuzzleSpec[];
}

const ARROW_GREEN = 'rgba(129, 182, 76, 0.9)';
const ARROW_GOLD = 'rgba(247, 198, 49, 0.9)';
const ARROW_RED = 'rgba(202, 52, 49, 0.88)';

export const ENDGAME_LESSONS: EndgameLessonSpec[] = [
  // ───────────────── 1. МАТ ФЕРЗЁМ И КОРОЛЁМ ─────────────────
  {
    id: 'eg-1-queen-mate',
    order: 1,
    topicId: 'eg-basic-mate',
    topicLabel: 'Мат ферзём',
    title: 'Мат ферзём и королём',
    subtitle: 'Оттеснение одинокого короля на край без пата',
    difficulty: 'beginner',
    iconName: 'crown',
    estimatedMinutes: 5,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Поставьте ферзя на расстояние хода коня',
        text: 'Держите ферзя на прыжке коня от вражеского короля. Так ферзь отрезает целую стену полей и заставляет короля отступать к краю доски.',
        fen: '8/8/4k3/8/8/3Q4/8/4K3 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'd3', endSquare: 'f4', color: ARROW_GREEN },
          { startSquare: 'f4', endSquare: 'e6', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'f4', color: 'green' },
          { square: 'e6', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Сжимайте «клетку» вслед за королём',
        text: 'Каждый раз, когда король соперника отступает, повторяйте его шаг ферзём, снова ставя его на ход коня. Шахи почти не нужны — важнее отбирать линии и ряды.',
        fen: '8/3k4/8/8/5Q2/8/8/4K3 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'f4', endSquare: 'e5', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'e5', color: 'green' },
          { square: 'd7', color: 'red' },
        ],
      },
      {
        title: 'Шаг 3. Осторожно с патом в углу!',
        text: 'Когда король загнан на крайнюю линию или в угол, остановите ферзя (например, оставьте на b6 или c7), чтобы у короля осталось хотя бы два поля — иначе случится пат.',
        fen: 'k7/8/1Q6/8/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        highlightSquares: [
          { square: 'a8', color: 'red' },
          { square: 'b8', color: 'gold' },
          { square: 'a7', color: 'gold' },
          { square: 'b6', color: 'green' },
        ],
        arrows: [{ startSquare: 'e1', endSquare: 'b6', color: ARROW_GREEN }],
      },
      {
        title: 'Шаг 4. Подведите своего короля и ставьте мат',
        text: 'Ферзь сам по себе мат поставить не может: подведите короля поближе напротив короля соперника (или на поле рядом с матующей клеткой) и нанесите матовый удар.',
        fen: 'k7/8/1QK5/8/8/8/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'b6', endSquare: 'b7', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'b7', color: 'green' },
          { square: 'c6', color: 'gold' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'eg-1-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Король соперника уже на краю доски — не допустите пата и поставьте мат.',
        fen: '4k3/8/8/4K3/8/8/3Q4/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Зафиксируйте короля на крайней линии и подведите своего короля для поддержки мата, оставляя сопернику свободное поле до финального удара.',
        isRandomMate: 'q',
      },
      {
        id: 'eg-1-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Оттесните короля из предкрайней зоны на край и доведите до мата.',
        fen: '8/2k5/8/8/5K2/8/1Q6/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Используйте метод «хода коня» ферзём: постепенно сжимайте пространство и подключайте короля, когда соперник окажется у края.',
        isRandomMate: 'q',
      },
      {
        id: 'eg-1-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Король соперника в центре — выберите край для оттеснения и поставьте точный мат.',
        fen: '8/8/8/4k3/8/8/2Q5/6K1 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Сначала ограничьте короля в центре ферзём на расстоянии хода коня, затем сжимайте клетку и подводите своего короля.',
        isRandomMate: 'q',
      },
    ],
  },

  // ───────────────── 2. МАТ ЛАДЬЁЙ И КОРОЛЁМ ─────────────────
  {
    id: 'eg-2-rook-mate',
    order: 2,
    topicId: 'eg-basic-mate',
    topicLabel: 'Мат ладьёй',
    title: 'Мат ладьёй и королём',
    subtitle: 'Метод отрезания короля по линии или ряду и оппозиция',
    difficulty: 'beginner',
    iconName: 'castle',
    estimatedMinutes: 6,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Отрежьте короля ладьёй',
        text: 'Первым делом поставьте ладью так, чтобы она создала невидимый барьер по горизонтали или вертикали и отрезала вражеского короля от части доски.',
        fen: '8/8/4k3/8/8/3K4/8/2R5 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'c1', endSquare: 'c5', color: ARROW_GREEN },
          { startSquare: 'c5', endSquare: 'h5', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'c5', color: 'green' },
          { square: 'e6', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Подведите короля на помощь',
        text: 'Одинокая ладья не загонит короля. Подводите своего короля поближе к сопернику, пока ладья держит границу.',
        fen: '8/4k3/8/2R5/8/4K3/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'e3', endSquare: 'e5', color: ARROW_GREEN }],
        highlightSquares: [{ square: 'e5', color: 'green' }],
      },
      {
        title: 'Шаг 3. Поймайте оппозицию и дайте шах ладьёй',
        text: 'Когда короли встали точно друг напротив друга через одну клетку (оппозиция) и ход ваш — давайте шах ладьёй сбоку, вынуждая короля отступить на линию назад!',
        fen: '8/4k3/8/4K3/8/2R5/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'c3', endSquare: 'c7', color: ARROW_GREEN },
          { startSquare: 'e7', endSquare: 'e8', color: ARROW_RED },
        ],
        highlightSquares: [
          { square: 'e5', color: 'gold' },
          { square: 'e7', color: 'red' },
          { square: 'c7', color: 'green' },
        ],
      },
      {
        title: 'Шаг 4. Выжидательный ход ладьёй, если оппозиция не ваша',
        text: 'Если король сам прыгнул к вам в оппозицию (ход ваш, но короли уже напротив), не отступайте королём: сделайте тихий ход ладьёй на один шаг в сторону, передавая очередь хода сопернику.',
        fen: '4k3/8/4K3/8/8/2R5/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'c3', endSquare: 'h3', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'e6', color: 'gold' },
          { square: 'e8', color: 'red' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'eg-2-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Зафиксируйте короля на краю ладьёй и поставьте мат с помощью оппозиции.',
        fen: '4k3/8/8/4K3/8/8/2R5/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Отрежьте короля по предпоследней линии, подведите своего короля и используйте выжидательный ход ладьёй, чтобы поймать оппозицию.',
        isRandomMate: 'r',
      },
      {
        id: 'eg-2-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Постепенно сужайте пространство и оттесните короля к краю доски.',
        fen: '8/2k5/8/8/5K2/8/1R6/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Сначала ограничьте короля ладьёй по линии или ряду, затем двигайте короля и давайте боковой шах только при прямой оппозиции королей.',
        isRandomMate: 'r',
      },
      {
        id: 'eg-2-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Мат из центрального положения: отрезайте линии шаг за шагом без лишних шахов.',
        fen: '8/8/8/4k3/8/8/1R6/6K1 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Избегайте бессмысленных шахов. Поставьте ладью как стену, приближайте короля и отдавайте очередь хода тихим ходом ладьи.',
        isRandomMate: 'r',
      },
    ],
  },

  // ───────────────── 3. КОРОЛЬ И ПЕШКА: ОППОЗИЦИЯ И КВАДРАТ ─────────────────
  {
    id: 'eg-3-king-pawn',
    order: 3,
    topicId: 'eg-pawn',
    topicLabel: 'Король и пешка',
    title: 'Король и пешка: оппозиция и квадрат',
    subtitle: 'Ключевые поля перед пешкой, правило квадрата и обход короля',
    difficulty: 'beginner',
    iconName: 'footprints',
    estimatedMinutes: 8,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Король должен идти ВПЕРЕДИ своей пешки',
        text: 'Золотое правило: сначала ведите короля впереди пешки, захватывая ключевые поля (на два ряда перед пешкой). Если толкать пешку без короля, она упрётся в патовую стену.',
        fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1',
        orientation: 'w',
        highlightSquares: [
          { square: 'd6', color: 'green' },
          { square: 'e6', color: 'green' },
          { square: 'f6', color: 'green' },
        ],
        arrows: [{ startSquare: 'e5', endSquare: 'e6', color: ARROW_GREEN }],
      },
      {
        title: 'Шаг 2. Захват ключевых полей и оппозиция',
        text: 'Когда короли стоят друг напротив друга через одну клетку, проигрывает тот, чья очередь хода! Если ваш король попал на d6, e6 или f6 — пешка гарантированно пройдёт в ферзи.',
        fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1',
        orientation: 'w',
        highlightSquares: [
          { square: 'e6', color: 'green' },
          { square: 'e8', color: 'red' },
          { square: 'd7', color: 'gold' },
          { square: 'f7', color: 'gold' },
        ],
        arrows: [
          { startSquare: 'e8', endSquare: 'd8', color: ARROW_RED },
          { startSquare: 'e6', endSquare: 'd7', color: ARROW_GREEN },
        ],
      },
      {
        title: 'Шаг 3. Дальняя оппозиция и обход с фланга',
        text: 'Если короли разделены нечётным числом клеток (3 или 5), захватывайте дальнюю оппозицию или обходите короля соперника, чтобы прорваться к ключевым полям впереди пешки.',
        fen: '4k3/8/8/8/8/4K3/4P3/8 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'e3', endSquare: 'd4', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'd4', color: 'green' },
          { square: 'e4', color: 'gold' },
        ],
      },
      {
        title: 'Шаг 4. Правило квадрата проходной пешки',
        text: 'Мысленно отмерьте от пешки квадрат к полю превращения: сколько клеток до 8-й горизонтали — столько же вбок. Если король успевает войти в этот квадрат своим ходом — он догонит пешку.',
        fen: '8/8/8/4P3/8/8/8/1k4K1 b - - 0 1',
        orientation: 'w',
        highlightSquares: [
          { square: 'e5', color: 'gold' },
          { square: 'e8', color: 'gold' },
          { square: 'b8', color: 'gold' },
          { square: 'b5', color: 'green' },
        ],
        arrows: [{ startSquare: 'b1', endSquare: 'c2', color: ARROW_RED }],
      },
    ],
    puzzles: [
      {
        id: 'eg-3-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Захватите ключевое поле впереди пешки и проведите её в ферзи.',
        fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Не толкайте пешку раньше времени — сначала проведите короля на ключевые поля 6-й горизонтали и заберите оппозицию.',
      },
      {
        id: 'eg-3-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Пешка ещё далеко позади — выведите короля вперёд и выиграйте борьбу за оппозицию.',
        fen: '4k3/8/8/8/8/4K3/4P3/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Двигайте короля впереди пешки и обходите защитника по диагонали, чтобы занять ключевые поля впереди пешки.',
      },
      {
        id: 'eg-3-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Обойдите короля чёрных и реализуйте перевес без попадания в пат.',
        fen: '8/3k4/8/8/3PK3/8/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Вырвитесь королём впереди своей пешки (захватив ключевые поля d6/c6/e6), заставив чёрного короля уступить дорогу.',
      },
    ],
  },

  // ───────────────── 4. ПОЗИЦИЯ ЛУСЕНЫ ─────────────────
  {
    id: 'eg-4-lucena',
    order: 4,
    topicId: 'eg-rook',
    topicLabel: 'Ладейные эндшпили',
    title: 'Позиция Лусены',
    subtitle: 'Построение «мостика» ладьёй для победы с лишней пешкой',
    difficulty: 'intermediate',
    iconName: 'arrowUpRight',
    estimatedMinutes: 7,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Почему позиция пока заблокирована',
        text: 'Пешка дошла до 7-й линии, но собственный король мешает ей превратиться, а вражеская ладья готова бесконечно шаховать с тыла. Отрежьте вражеского короля на один вертикальный шаг дальше.',
        fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'e1', endSquare: 'd1', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'b8', color: 'gold' },
          { square: 'b7', color: 'green' },
          { square: 'd8', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Приём «Мостик»: ладья на 4-ю (или 5-ю) горизонталь',
        text: 'Сначала поднимите свою ладью на 4-ю горизонталь (в нашем примере на e4). Именно оттуда ладья сможет закрыть вашего короля от шахов сзади, когда он выйдет вперёд.',
        fen: '1K6/1P3k2/8/8/4R3/8/r7/8 w - - 0 1',
        orientation: 'w',
        highlightSquares: [
          { square: 'e4', color: 'green' },
          { square: 'c4', color: 'green' },
          { square: 'b4', color: 'green' },
        ],
        arrows: [
          { startSquare: 'b8', endSquare: 'a7', color: ARROW_GOLD },
          { startSquare: 'e4', endSquare: 'b4', color: ARROW_GREEN },
        ],
      },
      {
        title: 'Шаг 3. Выведите короля и прикройтесь ладьёй',
        text: 'Король выходит в сторону (к пешке по вертикали или на край), а на все шахи ладьи с тыла вы бежите к своей ладье на 4-й линии и закрываетесь ею по «мостику» — пешка становится ферзём!',
        fen: '8/1P3k2/K7/8/4R3/8/8/1r6 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'e4', endSquare: 'b4', color: ARROW_GREEN },
          { startSquare: 'b7', endSquare: 'b8', color: ARROW_GOLD },
        ],
        highlightSquares: [{ square: 'b4', color: 'green' }],
      },
    ],
    puzzles: [
      {
        id: 'eg-4-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Постройте «мостик» и превратите пешку b7 в ферзя.',
        fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Оттесните короля чёрных шахом ладьи, затем поднимите свою ладью на 4-ю линию для защиты короля от шахов с тыла.',
      },
      {
        id: 'eg-4-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Король стоит перед пешкой на g8 — выведите его и прикройте ладьёй на 4-й (или 5-й) линии.',
        fen: '6K1/4k1P1/8/8/8/8/5r2/6R1 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Король чёрных уже отрезан! Освободите поле превращения для пешки и подготовьте перекрытие от тыловых шахов.',
      },
      {
        id: 'eg-4-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Центральная пешка на d7 — аккуратно отведите короля и постройте точный мостик.',
        fen: '3K4/3P1k2/8/8/8/8/4r3/2R5 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Освободите d8 для пешки, одновременно не выпуская вражеского короля на e-вертикаль, а ладью поставьте на 4-ю/5-ю линию для перекрытия.',
      },
    ],
  },

  // ───────────────── 5. ПОЗИЦИЯ ФИЛИДОРА ─────────────────
  {
    id: 'eg-5-philidor',
    order: 5,
    topicId: 'eg-rook',
    topicLabel: 'Ладейные эндшпили',
    title: 'Позиция Филидора',
    subtitle: 'Защита по 3-й (6-й) горизонтали и вечный шах с тыла',
    difficulty: 'intermediate',
    iconName: 'shieldCheck',
    estimatedMinutes: 7,
    targetOutcome: 'draw',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Поставьте ладью на 3-ю (для чёрных — 6-ю) горизонталь',
        text: 'Пока вражеская пешка не перешла 6-ю линию, держите свою ладью на 3-й горизонтали от себя (на 6-й от белых). Это не пускает короля соперника вперёд пешки!',
        fen: '4k3/8/8/4P3/4K3/1r6/8/3R4 b - - 0 1',
        orientation: 'b',
        arrows: [
          { startSquare: 'b3', endSquare: 'h3', color: ARROW_GREEN },
        ],
        highlightSquares: [
          { square: 'b3', color: 'green' },
          { square: 'e4', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Выжидайте на этой линии, пока пешка не двинется',
        text: 'Если белые двигают ладью или короля вбок, спокойно переводите ладью по 3-й горизонтали, сохраняя заслон и не пуская короля впереди пешки.',
        fen: '4k3/8/8/4PK2/8/2r5/8/7R b - - 0 1',
        orientation: 'b',
        arrows: [{ startSquare: 'c3', endSquare: 'c2', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'e5', color: 'gold' },
          { square: 'f5', color: 'red' },
        ],
      },
      {
        title: 'Шаг 3. Как только пешка шагнула на e6 — бегите ладьёй в тыл!',
        text: 'Когда белые толкают пешку на e6, у их короля исчезает укрытие от шахов! Немедленно спускайте ладью на 1-ю линию (в тыл) и начинайте бесконечные шахи сзади.',
        fen: '4k3/8/4P3/4K3/8/2r5/8/3R4 b - - 0 1',
        orientation: 'b',
        arrows: [
          { startSquare: 'c3', endSquare: 'c1', color: ARROW_GREEN },
          { startSquare: 'c1', endSquare: 'e1', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'c1', color: 'green' },
          { square: 'e6', color: 'gold' },
        ],
      },
      {
        title: 'Шаг 4. Вечный шах с тыла гарантирует ничью',
        text: 'Когда ваша ладья спустилась в тыл на a1/c1/f1, белый король не может подойти к своей пешке из-за шахов — ничья достигается легко!',
        fen: '4k3/8/4P3/4K3/8/8/8/2rR4 w - - 0 1',
        orientation: 'b',
        arrows: [{ startSquare: 'c1', endSquare: 'e1', color: ARROW_GREEN }],
        highlightSquares: [{ square: 'e5', color: 'red' }],
      },
    ],
    puzzles: [
      {
        id: 'eg-5-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Пешка только что встала на e6 — организуйте тыловые шахи и сделайте ничью.',
        fen: '4k3/8/4P3/4K3/8/8/5r2/3R4 b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'У белого короля больше нет прикрытия сзади: убедите ладью на дальнюю тыловую линию и шахуйте короля с тыла.',
      },
      {
        id: 'eg-5-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Белые пытаются прорваться на f6 — не дайте королю укрепиться и удержите ничью.',
        fen: '4k3/8/8/4PK2/8/2r5/8/7R b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'Ваш король защищает поле превращения e8. Переведите ладью на крайнюю линию или сбоку, чтобы встретить любое продвижение шахами.',
      },
      {
        id: 'eg-5-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Полная защита Филидора с самого начала: держите заслон и переходите в тыл в нужный миг.',
        fen: '4k3/8/8/4P3/4K3/1r6/8/3R4 b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'Пока пешка на e5 — держите 6-ю (3-ю) горизонталь, не пуская короля вперёд; как только пешка шагнёт на e6, идите ладьёй на 1-ю горизонталь.',
      },
    ],
  },

  // ───────────────── 6. АКТИВНАЯ ЛАДЬЯ ПОЗАДИ ПРОХОДНОЙ ─────────────────
  {
    id: 'eg-6-active-rook',
    order: 6,
    topicId: 'eg-rook',
    topicLabel: 'Активная ладья',
    title: 'Активная ладья позади проходной',
    subtitle: 'Правило Тарраша: почему пассивная ладья проигрывает',
    difficulty: 'intermediate',
    iconName: 'swords',
    estimatedMinutes: 8,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Правило Тарраша: ладья за проходной',
        text: 'Зигберт Тарраш сформулировал правило: место ладьи — позади проходной пешки (и своей, и чужой). Здесь белая ладья на a1 толкает пешку вперёд и с каждым шагом получает всё больше простора.',
        fen: '6k1/r7/P7/3K4/8/8/8/R7 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'a1', endSquare: 'a6', color: ARROW_GREEN },
          { startSquare: 'd5', endSquare: 'c6', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'a1', color: 'green' },
          { square: 'a7', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Пассивный защитник теряет свободу',
        text: 'Чёрная ладья на a7 застряла перед пешкой a6: она не может сдвинуться с линии «a», иначе пешка пройдёт. Белый король абсолютно свободен и идёт на помощь пешке!',
        fen: '6k1/r7/P7/2K5/8/8/8/R7 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'c5', endSquare: 'b6', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'b6', color: 'green' },
          { square: 'a7', color: 'red' },
        ],
      },
      {
        title: 'Шаг 3. Освобождение короля и выигрыш пешки или темпа',
        text: 'Если пешки есть на другом фланге, ваш король просто идёт вперёд, создавая угрозу мата или решающей связки, пока вражеская ладья прикована к проходной.',
        fen: 'r7/5pk1/P7/2K5/8/8/6P1/R7 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'a6', endSquare: 'a7', color: ARROW_GREEN },
          { startSquare: 'a1', endSquare: 'a7', color: ARROW_GOLD },
        ],
        highlightSquares: [{ square: 'a7', color: 'green' }],
      },
    ],
    puzzles: [
      {
        id: 'eg-6-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Ладья чёрных зажата перед пешкой a6 — подведите короля и добейте позицию.',
        fen: '6k1/r7/P7/3K4/8/8/8/R7 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Ваша ладья на a1 уже надёжно поддерживает пешку сзади: смело ведите короля к полю b7/b6, чтобы выбить защитника.',
      },
      {
        id: 'eg-6-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'В позиции с пешкой на королевском фланге реализуйте активность короля и ладьи сзади.',
        fen: '8/r5k1/P7/2K5/8/6P1/8/R7 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Чёрная ладья привязана к пешке a6 — усиливайте положение короля на ферзевом фланге, не снимая давления с линии «a».',
      },
      {
        id: 'eg-6-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Зафиксируйте пассивную блокаду пешкой и выиграйте эндшпиль по правилу Тарраша.',
        fen: 'r7/5pk1/P7/2K5/8/8/6P1/R7 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Толкайте проходную максимально далеко под защитой своей ладьи сзади, приковывая ладью соперника к защитному полю.',
      },
    ],
  },

  // ───────────────── 7. ФЕРЗЬ ПРОТИВ ПЕШКИ НА 7-Й ЛИНИИ ─────────────────
  {
    id: 'eg-7-queen-vs-pawn',
    order: 7,
    topicId: 'eg-queen-pawn',
    topicLabel: 'Ферзь против пешки',
    title: 'Ферзь против пешки на 7-й линии',
    subtitle: 'Выигрыш против центральной/коневой пешки и ничья при слоновой/ладейной',
    difficulty: 'intermediate',
    iconName: 'sparkles',
    estimatedMinutes: 8,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Центральная или коневая пешка (b, d, e, g) — ВЫИГРЫШ',
        text: 'Шахами и связками заставьте вражеского короля встать ПЕРЕД своей пешкой (на поле превращения). Каждый такой момент даёт вам один свободный ход, чтобы приблизить своего короля!',
        fen: '8/8/8/8/2Q5/8/4p1K1/3k4 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'c4', endSquare: 'd3', color: ARROW_GREEN },
          { startSquare: 'd1', endSquare: 'e1', color: ARROW_RED },
          { startSquare: 'g2', endSquare: 'f3', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'e2', color: 'gold' },
          { square: 'e1', color: 'red' },
          { square: 'd3', color: 'green' },
        ],
      },
      {
        title: 'Шаг 2. Слоновая или ладейная пешка (a, c, f, h) — НИЧЬЯ!',
        text: 'Когда у защищающегося пешка на c2, f2, a2 или h2, ему не нужно идти вперёд пешки! На шах он просто отступает королём в угол (Ka1), создавая ловушку: забирать пешку нельзя из-за ПАТА.',
        fen: '7K/8/8/8/8/3Q4/2p5/1k6 b - - 0 1',
        orientation: 'b',
        arrows: [{ startSquare: 'b1', endSquare: 'a1', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'a1', color: 'green' },
          { square: 'c2', color: 'gold' },
        ],
      },
      {
        title: 'Шаг 3. Патовая крепость спасает партию',
        text: 'Король на a1 защищает выход на b1/a2, а белые не выигрывают темп на приближение короля, потому что ферзь вынужден либо вечно отходить, либо брать пешку с мгновенным патом.',
        fen: '7K/8/8/8/1Q6/8/2p5/k7 w - - 0 1',
        orientation: 'b',
        highlightSquares: [
          { square: 'a1', color: 'green' },
          { square: 'c2', color: 'gold' },
        ],
        arrows: [{ startSquare: 'b4', endSquare: 'c2', color: ARROW_RED }],
      },
    ],
    puzzles: [
      {
        id: 'eg-7-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Центральная пешка на e2: загоняйте короля на e1 и подводите своего короля.',
        fen: '8/8/8/8/2Q5/8/4p1K1/3k4 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Давайте точные шахи и связки по вертикали/диагонали, чтобы заставить короля закрыть пешке путь, и в этот момент двигайте своего короля.',
      },
      {
        id: 'eg-7-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Коневая пешка на b2 тоже проигрывает — найдите выигрывающий ритм шахов.',
        fen: '8/8/8/8/8/3Q4/1p4K1/2k5 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Приближайте ферзя со стороны пешки так, чтобы чёрный король был вынужден встать на b1 и отдать вам темп для хода королём.',
      },
      {
        id: 'eg-7-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Сыграйте за чёрных со слоновой пешкой c2: используйте угловой пат и спасите ничью!',
        fen: '7K/8/8/8/8/3Q4/2p5/1k6 b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'Слоновая пешка на 7-й линии позволяет укрыться королём в углу (a1) — если ферзь заберёт пешку c2, на доске сразу будет пат.',
      },
    ],
  },

  // ───────────────── 8. СЛОН ПРОТИВ КОНЯ, РАЗНОЦВЕТНЫЕ СЛОНЫ ─────────────────
  {
    id: 'eg-8-minor-pieces',
    order: 8,
    topicId: 'eg-minor',
    topicLabel: 'Лёгкие фигуры',
    title: 'Слон против коня, разноцветные слоны',
    subtitle: 'Открытые vs закрытые позиции и создание блокады в разноцвете',
    difficulty: 'advanced',
    iconName: 'scale',
    estimatedMinutes: 9,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Слон сильнее коня при игре на двух флангах',
        text: 'Когда пешки расположены на обоих флангах и есть открытые диагонали, слон атакует и защищает сразу с двух краёв доски, а конь тратит слишком много ходов на переброску.',
        fen: '8/1k4pp/2n5/p7/P3B3/6P1/5K1P/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'e4', endSquare: 'h7', color: ARROW_GREEN },
          { startSquare: 'e4', endSquare: 'c6', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'e4', color: 'green' },
          { square: 'h7', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Активность короля в эндшпиле со слоном',
        text: 'Слон ограничивает коня (отбирая у него прыжки вперёд), а ваш король вторгается по слабым полям противоположного цвета и забирает разбросанные пешки.',
        fen: '8/1k4pp/2n5/p7/P6B/6P1/5K1P/8 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'f2', endSquare: 'e3', color: ARROW_GREEN }],
        highlightSquares: [{ square: 'e3', color: 'green' }],
      },
      {
        title: 'Шаг 3. Разноцветные слоны: как защищаться даже без пешки',
        text: 'В эндшпиле с разноцветными слонами ставьте пешки на поля цвета СВОЕГО слона (чтобы вражеский слон не мог их атаковать), а королём и слоном блокируйте прорыв на полях вашего контроля.',
        fen: '8/5k2/4p3/3pP3/2bP1P2/4K3/5B2/8 b - - 0 1',
        orientation: 'b',
        arrows: [
          { startSquare: 'c4', endSquare: 'a2', color: ARROW_GREEN },
          { startSquare: 'c4', endSquare: 'e6', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'e6', color: 'green' },
          { square: 'd5', color: 'green' },
          { square: 'c4', color: 'gold' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'eg-8-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Открытая позиция на два фланга: используйте дальнобойность слона и выиграйте партию.',
        fen: '8/1k4pp/2n5/p7/P3B3/6P1/5K1P/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Зафиксируйте пешки королевского фланга слоном (например, нападением на h7), чтобы связать силы чёрных и перехватить инициативу королём.',
      },
      {
        id: 'eg-8-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Разноцветные слоны: постройте непробиваемую блокаду и удержите ничью за чёрных.',
        fen: '8/5k2/4p3/4P3/2b2P2/4K3/5B2/8 b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'Держите пешку e6 под защитой, контролируйте белые поля блокады слоном и не пускайте белого короля на d6/f5.',
      },
      {
        id: 'eg-8-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Разноцветные слоны без пешки: удержите крепость на противоположных по цвету полях.',
        fen: '8/5k2/4p3/3pP3/2bP1P2/4K3/5B2/8 b - - 0 1',
        playerColor: 'b',
        targetOutcome: 'draw',
        hintIdea: 'Все чёрные пешки стоят на светлых полях и не уязвимы для чернопольного слона белых. Просто держите диагональ и блокируйте проходы.',
      },
    ],
  },

  // ───────────────── 9. ПЕШЕЧНЫЕ ПРОРЫВЫ И ЦУГЦВАНГ ─────────────────
  {
    id: 'eg-9-breakthrough-zugzwang',
    order: 9,
    topicId: 'eg-pawn',
    topicLabel: 'Прорывы и цугцванг',
    title: 'Пешечные прорывы и цугцванг',
    subtitle: 'Скрытая жертва пешек для создания проходной и передача очереди хода',
    difficulty: 'advanced',
    iconName: 'split',
    estimatedMinutes: 9,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Классический пешечный прорыв 3 на 3',
        text: 'Когда три ваши пешки вышли на 5-ю линию против трёх пешек на 7-й, кажется, что прохода нет. Но смелый тычок центральной пешкой в центр цепи (b6!!) прорывает оборону жертвой!',
        fen: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'b5', endSquare: 'b6', color: ARROW_GREEN },
          { startSquare: 'a5', endSquare: 'a6', color: ARROW_GOLD },
        ],
        highlightSquares: [{ square: 'b6', color: 'green' }],
      },
      {
        title: 'Шаг 2. После жертвы одна из крайних пешек бежит в ферзи',
        text: 'На 1...cxb6 следует 2.a6!, а на 1...axb6 следует 2.c6! — в обоих случаях одна пешка проскакивает мимо защитников, и король не успевает её догнать.',
        fen: '6k1/p7/1pP5/P7/8/8/8/6K1 w - - 0 1',
        orientation: 'w',
        arrows: [{ startSquare: 'c6', endSquare: 'c8', color: ARROW_GREEN }],
        highlightSquares: [
          { square: 'c6', color: 'green' },
          { square: 'a5', color: 'gold' },
        ],
      },
      {
        title: 'Шаг 3. Цугцванг — обязанность ходить проигрывает',
        text: 'Цугцванг возникает, когда любой ход стороны ухудшает её позицию. Ваша цель — встать королём так, чтобы соперник был обязан отойти от защиты своей пешки или поля прорыва.',
        fen: '8/8/2k5/p7/P2K4/1P6/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'd4', endSquare: 'c4', color: ARROW_GREEN },
          { startSquare: 'c4', endSquare: 'b5', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'c4', color: 'green' },
          { square: 'c6', color: 'red' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'eg-9-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'Найдите классический пешечный прорыв 3 на 3 и проведите ферзя.',
        fen: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Пожертвуйте центральную пешку из вашей тройки вперед, чтобы на любое взятие прорваться боковой пешкой на свободу.',
      },
      {
        id: 'eg-9-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'Поставьте чёрного короля в цугцванг точным маневром короля — только один ход выигрывает!',
        fen: '8/8/2k5/p7/P2K4/1P6/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Подойдите королём так, чтобы прикрыть пункт вторжения b5 и одновременно заставить чёрного короля отступить с ключевой позиции.',
      },
      {
        id: 'eg-9-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Используйте передачу очереди хода (цугцванг и соответствие полей), чтобы прорваться королём.',
        fen: '8/8/1p6/p2k4/P2P4/1P1K4/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Откажитесь от пассивного отхода назад — выберите точное диагональное сближение королём, передавая невыгодную очередь хода чёрным.',
      },
    ],
  },

  // ───────────────── 10. ОТДАЛЁННАЯ ПРОХОДНАЯ ПЕШКА ─────────────────
  {
    id: 'eg-10-outside-passed',
    order: 10,
    topicId: 'eg-pawn',
    topicLabel: 'Отдалённая проходная',
    title: 'Отдалённая проходная пешка',
    subtitle: 'Отвлечение короля соперника и захват пешек на противоположном фланге',
    difficulty: 'advanced',
    iconName: 'flag',
    estimatedMinutes: 9,
    targetOutcome: 'win',
    isInteractive: true,
    ideaSteps: [
      {
        title: 'Шаг 1. Почему отдалённая проходная так сильна при равном материале',
        text: 'У обоих соперников равное число пешек, но проходная «a5» далеко от основной схватки на королевском фланге. Её главная задача — не обязательно дойти самой, а ОТВЛЕЧЬ чужого короля.',
        fen: '8/5pk1/6p1/P7/4K3/6P1/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'a5', endSquare: 'a6', color: ARROW_GREEN },
          { startSquare: 'g7', endSquare: 'b7', color: ARROW_RED },
        ],
        highlightSquares: [
          { square: 'a5', color: 'green' },
          { square: 'g7', color: 'red' },
        ],
      },
      {
        title: 'Шаг 2. Контратака короля на противоположном фланге',
        text: 'Как только вражеский король вынужден побежать на ферзевый фланг за пешкой «a», ваш король мгновенно прорывается на королевский фланг и забирает оставшиеся пешки.',
        fen: '8/2k2p2/P5p1/8/4K3/6P1/8/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'e4', endSquare: 'f5', color: ARROW_GREEN },
          { startSquare: 'f5', endSquare: 'g6', color: ARROW_GOLD },
        ],
        highlightSquares: [
          { square: 'g6', color: 'gold' },
          { square: 'f7', color: 'gold' },
        ],
      },
      {
        title: 'Шаг 3. Реализация перевеса без спешки',
        text: 'Забрав пешки на королевском фланге, у вас образуется новая проходная там — и её уже прикрывает ваш король. Победа обеспечена!',
        fen: '8/2k2p1p/4p1p1/P7/3K4/5PP1/7P/8 w - - 0 1',
        orientation: 'w',
        arrows: [
          { startSquare: 'd4', endSquare: 'e5', color: ARROW_GREEN },
          { startSquare: 'a5', endSquare: 'a6', color: ARROW_GOLD },
        ],
      },
    ],
    puzzles: [
      {
        id: 'eg-10-easy',
        difficulty: 'easy',
        label: 'Лёгкая',
        description: 'По 2 пешки у каждого, но у вас отдалённая проходная на a5 — отвлеките короля и победите.',
        fen: '8/5pk1/6p1/P7/4K3/6P1/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Заставьте чёрного короля выбирать: либо бежать за проходной на ферзевый фланг, либо отдать все пешки на королевском фланге.',
      },
      {
        id: 'eg-10-medium',
        difficulty: 'medium',
        label: 'Средняя',
        description: 'При равных 3 на 3 используйте отдалённую проходную как приманку и прорвитесь королём.',
        fen: '8/2k2p2/4p1p1/P7/3K4/5PP1/8/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Сочетайте давление королём в центре и толчок отдалённой проходной в момент, когда король чёрных окажется слишком далеко.',
      },
      {
        id: 'eg-10-hard',
        difficulty: 'hard',
        label: 'Сложная',
        description: 'Полный пешечный эндшпиль 4 на 4: рассчитайте момент отвлечения короля и выиграйте.',
        fen: '8/2k2p1p/4p1p1/P7/3K4/5PP1/7P/8 w - - 0 1',
        playerColor: 'w',
        targetOutcome: 'win',
        hintIdea: 'Активно продвигайте короля к слабым пешкам королевского фланга, оставляя отдалённую проходную a5 постоянной угрозой отвлечения.',
      },
    ],
  },
];
