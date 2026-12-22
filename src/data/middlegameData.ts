import type { DifficultyLevel } from '../types/chess';
import type { TrainerMode } from '../engine/trainerHelpers';

export interface ThinkingChecklistItem {
  id: string;
  question: string;
  tip: string;
}

export interface ReinforcementPositionSpec {
  id: string;
  gameId: string;
  gameLabel: string;
  ply: number;
  fen: string;
  gameMoveSan: string;
  gameMoveUci: string;
  focusPrompt: string;
}

export interface MiddlegameLessonSpec {
  id: string;
  order: number;
  topicId: string;
  topicLabel: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  iconName:
    | 'compass'
    | 'map'
    | 'zap'
    | 'flame'
    | 'layers'
    | 'repeat'
    | 'wind'
    | 'shield';
  estimatedMinutes: number;
  isInteractive: boolean;
  trainerMode?: TrainerMode;
  trainerLabel?: string;
  targetKeyPositionsPerGame?: number;
  goalSummary: string;
  gameIds: string[];
  reinforcementPositions: ReinforcementPositionSpec[];
}

export const THINKING_CHECKLIST: ThinkingChecklistItem[] = [
  {
    id: 'opponent-threat',
    question: '1. Что задумал соперник?',
    tip: 'Проверь последний ход соперника: на что он напал, какую клетку контролирует и что хочет сделать следующим ходом.',
  },
  {
    id: 'king-safety',
    question: '2. Насколько безопасны короли?',
    tip: 'Оцени пешечное прикрытие, открытые линии к королю и наличие защитников рядом с ним.',
  },
  {
    id: 'worst-piece',
    question: '3. Какая фигура работает хуже всех?',
    tip: 'Найди самую пассивную фигуру и проверь, можно ли перевести её на активную стоянку или вскрыть для неё линию.',
  },
  {
    id: 'pawn-structure',
    question: '4. Где пешечные слабости и прорывы?',
    tip: 'Ищи отсталые, сдвоенные и изолированные пешки, а также поля, которые больше нельзя защитить пешкой.',
  },
  {
    id: 'tactics-check',
    question: '5. Есть ли шахи, взятия и нападения?',
    tip: 'Перед окончательным выбором хода обязательно проверь форсированные ходы — как свои, так и ответные у соперника.',
  },
];

export const MIDDLEGAME_LESSONS: MiddlegameLessonSpec[] = [
  {
    id: 'mg-1-eval-30s',
    order: 1,
    topicId: 'mg-eval',
    topicLabel: 'Оценка позиции',
    title: 'Как оценить позицию за 30 секунд',
    subtitle: 'Материал, безопасность королей, активность фигур и слабые поля в реальных партиях',
    difficulty: 'beginner',
    iconName: 'compass',
    estimatedMinutes: 8,
    isInteractive: true,
    goalSummary:
      'Научись быстро разбирать любую позицию миттельшпиля по чек-листу и находить сильнейшее продолжение.',
    gameIds: ['FNTKKslA', 'ctr3HYrh'],
    reinforcementPositions: [
      {
        id: 'reinf-eval-1',
        gameId: 'y9Ipr2ym',
        gameLabel: 'Карлсен — Непомнящий (2020)',
        ply: 22,
        fen: 'rn2kb1r/pp2q1pp/3p4/8/4n3/8/PPP1QPPP/RNB2RK1 b kq - 3 11',
        gameMoveSan: 'Nf6',
        gameMoveUci: 'e4f6',
        focusPrompt: 'Оцени безопасность чёрного короля и найди самый надёжный ход.',
      },
      {
        id: 'reinf-eval-2',
        gameId: 'gPW2wc5K',
        gameLabel: 'Аронян — Раджабов (2012)',
        ply: 41,
        fen: 'r3r1kb/pp1b1p1p/3p1np1/2nP2B1/2p1PQP1/2N2N1P/PqB2PK1/R3R3 w - - 0 21',
        gameMoveSan: 'Bxf6',
        gameMoveUci: 'g5f6',
        focusPrompt: 'Оцени защитников чёрного короля и найди сильнейшее решение за белых.',
      },
      {
        id: 'reinf-eval-3',
        gameId: 'gPW2wc5K',
        gameLabel: 'Аронян — Раджабов (2012)',
        ply: 45,
        fen: 'r3r1kb/pp1b1p1p/3p1Bp1/3P4/2p1PQP1/2Nn1N1P/P1q1RPK1/R7 w - - 2 23',
        gameMoveSan: 'Qxd6',
        gameMoveUci: 'f4d6',
        focusPrompt: 'Оцени уязвимость чёрных полей и найди точный ход ферзём.',
      },
    ],
  },
  {
    id: 'mg-2-plan',
    order: 2,
    topicId: 'mg-plan',
    topicLabel: 'Выбор плана',
    title: 'Как выбрать план игры',
    subtitle: 'Пешечные цепи, игра на фланге или в центре, перестройка фигур под структуру',
    difficulty: 'beginner',
    iconName: 'map',
    estimatedMinutes: 10,
    isInteractive: true,
    trainerMode: 'candidates',
    trainerLabel: 'Тренажёр «Кандидаты»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Связывай положение пешек с конкретным маршрутом фигур и выбором цели.',
    gameIds: ['Cf1e6zzg', 'ZMEDlEbb', 'ld3qMxPo'],
    reinforcementPositions: [
      {
        id: 'reinf-plan-1',
        gameId: 'Cf1e6zzg',
        gameLabel: 'Каспаров — Каруана (2017)',
        ply: 66,
        fen: '5r1k/1b1n3p/p3p3/3pP1B1/3P4/2Np4/1P3Q1K/R7 b - - 0 33',
        gameMoveSan: 'Rxf2+',
        gameMoveUci: 'f8f2',
        focusPrompt: 'Реализуй план давления по линии f и реши исход партии.',
      },
      {
        id: 'reinf-plan-2',
        gameId: 'ZMEDlEbb',
        gameLabel: 'Дин Лижэнь — Карлсен (2020)',
        ply: 48,
        fen: '1q3rk1/4bppp/1n2p3/pN1B4/P1nP4/3N2P1/5P1P/2RQB1K1 b - - 0 24',
        gameMoveSan: 'exd5',
        gameMoveUci: 'e6d5',
        focusPrompt: 'Оцени пешечную структуру на ферзевом фланге и вскрой игру в свою пользу.',
      },
      {
        id: 'reinf-plan-3',
        gameId: 'ld3qMxPo',
        gameLabel: 'Карлсен — Вашье-Лаграв (2019)',
        ply: 53,
        fen: '3r2k1/6b1/pp1r3p/n2p2p1/B3P3/8/P2B1P1P/2RR2K1 w - - 0 27',
        gameMoveSan: 'Bb4',
        gameMoveUci: 'd2b4',
        focusPrompt: 'Выбери план перестройки фигур и связки ладей соперника.',
      },
    ],
  },
  {
    id: 'mg-3-tactics',
    order: 3,
    topicId: 'mg-tactics',
    topicLabel: 'Тактические мотивы',
    title: 'Тактические мотивы в миттельшпиле',
    subtitle: 'Связка, вилка, двойной удар, отвлечение, завлечение и открытый шах',
    difficulty: 'beginner',
    iconName: 'zap',
    estimatedMinutes: 11,
    isInteractive: true,
    trainerMode: 'calc3',
    trainerLabel: 'Тренажёр «Считай на 3 хода»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Замечай тактические уязвимости до того, как это сделает соперник.',
    gameIds: ['y9Ipr2ym', 'gPW2wc5K', 'Rjxlwf2h'],
    reinforcementPositions: [
      {
        id: 'reinf-tactics-1',
        gameId: 'y9Ipr2ym',
        gameLabel: 'Карлсен — Непомнящий (2020)',
        ply: 36,
        fen: '2kr1b1r/1p4pp/p1n2n2/1N1p4/P5Q1/4B3/1PP2PPP/R3R1K1 b - - 0 18',
        gameMoveSan: 'Nxg4',
        gameMoveUci: 'f6g4',
        focusPrompt: 'Найди тактический удар, используя перегрузку и связку белых фигур.',
      },
      {
        id: 'reinf-tactics-2',
        gameId: 'gPW2wc5K',
        gameLabel: 'Аронян — Раджабов (2012)',
        ply: 41,
        fen: 'r3r1kb/pp1b1p1p/3p1np1/2nP2B1/2p1PQP1/2N2N1P/PqB2PK1/R3R3 w - - 0 21',
        gameMoveSan: 'Bxf6',
        gameMoveUci: 'g5f6',
        focusPrompt: 'Устрани защитника чёрного короля точным тактическим взятием.',
      },
      {
        id: 'reinf-tactics-3',
        gameId: 'Rjxlwf2h',
        gameLabel: 'Карлсен — Дин Лижэнь (2019)',
        ply: 46,
        fen: '3r1r2/1bpkq2p/1p3pp1/p1p1p3/P3PR1Q/1P1PN3/1BP3PP/4R1K1 b - - 0 23',
        gameMoveSan: 'exf4',
        gameMoveUci: 'e5f4',
        focusPrompt: 'Оцени вскрытые линии и выиграй материал.',
      },
    ],
  },
  {
    id: 'mg-4-attack',
    order: 4,
    topicId: 'mg-attack',
    topicLabel: 'Атака и жертвы',
    title: 'Атака на короля и жертвы',
    subtitle: 'Вскрытие линий, перевес атакующих фигур, жертвы на f7/h7 и разносторонние рокировки',
    difficulty: 'intermediate',
    iconName: 'flame',
    estimatedMinutes: 12,
    isInteractive: true,
    trainerMode: 'opponent_threat',
    trainerLabel: 'Тренажёр «Что хочет соперник?»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Определяй момент, когда атака оправдывает жертву материала.',
    gameIds: ['P9EBWSwO', 'LtZuRu8Z', 'g5wg7mCl'],
    reinforcementPositions: [
      {
        id: 'reinf-attack-1',
        gameId: 'P9EBWSwO',
        gameLabel: 'Непомнящий — Дин Лижэнь (2019)',
        ply: 63,
        fen: '2r5/1p3pk1/4b1p1/p1q3Pp/3p1Pn1/1PP5/1P1QR3/K3R3 w - - 0 32',
        gameMoveSan: 'Rxe6',
        gameMoveUci: 'e2e6',
        focusPrompt: 'Пробейся к чёрному королю жертвой качества на ключевом поле.',
      },
      {
        id: 'reinf-attack-2',
        gameId: 'LtZuRu8Z',
        gameLabel: 'Раджабов — Грищук (2015)',
        ply: 35,
        fen: 'r1b1kb1r/1p3p2/p3p2p/4P1pn/3N4/1nN3B1/q1PQB1PP/4K2R w Kkq - 0 18',
        gameMoveSan: 'Nxb3',
        gameMoveUci: 'd4b3',
        focusPrompt: 'Устрани опасную фигуру соперника и сохрани перевес в атаке.',
      },
      {
        id: 'reinf-attack-3',
        gameId: 'g5wg7mCl',
        gameLabel: 'Непомнящий — Дин Лижэнь (2019)',
        ply: 23,
        fen: 'r2qkb1r/1b3pp1/p2ppn1p/1pn5/3NP2B/1BN5/PPP1QPPP/2KR3R w kq - 2 12',
        gameMoveSan: 'e5',
        gameMoveUci: 'e4e5',
        focusPrompt: 'Вскрой центр при нерокированном короле соперника.',
      },
    ],
  },
  {
    id: 'mg-5-positional',
    order: 5,
    topicId: 'mg-positional',
    topicLabel: 'Позиционная игра',
    title: 'Позиционная игра',
    subtitle: 'Слабые поля, форпосты для коней, открытые линии, плохие и хорошие слоны',
    difficulty: 'intermediate',
    iconName: 'layers',
    estimatedMinutes: 11,
    isInteractive: true,
    trainerMode: 'candidates',
    trainerLabel: 'Тренажёр «Кандидаты»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Накапливай мелкие позиционные плюсы без неоправданного риска.',
    gameIds: ['hhaSI6SI', 'PqLf5iab', 'Oy83B4PF'],
    reinforcementPositions: [
      {
        id: 'reinf-pos-1',
        gameId: 'hhaSI6SI',
        gameLabel: 'Карлсен — Каруана (2020)',
        ply: 39,
        fen: 'r5k1/pbp3pp/1n2q1r1/3n2N1/8/1B3PP1/P1Q4P/R1B3K1 w - - 0 20',
        gameMoveSan: 'Nxe6',
        gameMoveUci: 'g5e6',
        focusPrompt: 'Используй связку по диагонали a2-g8 и доминирование фигур.',
      },
      {
        id: 'reinf-pos-2',
        gameId: 'PqLf5iab',
        gameLabel: 'Карлсен — Дин Лижэнь (2019)',
        ply: 43,
        fen: '1rb1k2r/4np2/1bpp1q2/1p2p2p/1P1PP1p1/1BP1NNP1/4QPP1/R3K2R w KQk - 0 22',
        gameMoveSan: 'dxe5',
        gameMoveUci: 'd4e5',
        focusPrompt: 'Закрепи контроль над центром и слабыми полями в лагере чёрных.',
      },
      {
        id: 'reinf-pos-3',
        gameId: 'Oy83B4PF',
        gameLabel: 'Карлсен — Гири (2019)',
        ply: 59,
        fen: '2b3k1/r3bp2/2q3pp/pp3P2/4B3/P2P1R2/1P5P/6RK w - - 0 30',
        gameMoveSan: 'Bxc6',
        gameMoveUci: 'e4c6',
        focusPrompt: 'Преврати позиционное давление в решающий материальный перевес.',
      },
    ],
  },
  {
    id: 'mg-6-exchanges',
    order: 6,
    topicId: 'mg-exchanges',
    topicLabel: 'Размены',
    title: 'Размены: кого менять, кого оставлять',
    subtitle: 'Устранение ключевых защитников, переход в выгодный эндшпиль и упрощение при перевесе',
    difficulty: 'intermediate',
    iconName: 'repeat',
    estimatedMinutes: 10,
    isInteractive: true,
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Понимай, кому выгоден каждый размен в текущей позиции.',
    gameIds: ['cQrlMATG', 'B9jC6RdF', 'QG9tJX6U'],
    reinforcementPositions: [
      {
        id: 'reinf-exch-1',
        gameId: 'cQrlMATG',
        gameLabel: 'Карлсен — Аронян (2019)',
        ply: 57,
        fen: '1rr3k1/5pbn/3P2p1/pBn2q1p/P4P2/4B3/1P3QPP/3R1R1K w - - 1 29',
        gameMoveSan: 'd7',
        gameMoveUci: 'd6d7',
        focusPrompt: 'Продвинь проходную и упрости позицию на выгодных условиях.',
      },
      {
        id: 'reinf-exch-2',
        gameId: 'B9jC6RdF',
        gameLabel: 'Карлсен — Вашье-Лаграв (2019)',
        ply: 63,
        fen: '5bk1/1p3p1p/6p1/p2B2q1/3Qp3/3n3P/PP3PP1/3R2K1 w - - 1 32',
        gameMoveSan: 'Qxe4',
        gameMoveUci: 'd4e4',
        focusPrompt: 'Забери опасную пешку и зафиксируй перевес перед разменом.',
      },
      {
        id: 'reinf-exch-3',
        gameId: 'QG9tJX6U',
        gameLabel: 'Карлсен — Ананд (2019)',
        ply: 25,
        fen: 'r1b1k2r/ppp1qp2/5n1p/4p1p1/2P4B/2Q1P3/PP3PPP/R3KB1R w KQkq - 0 13',
        gameMoveSan: 'Bg3',
        gameMoveUci: 'h4g3',
        focusPrompt: 'Сохрани слона с давлением на пункт e5 вместо невыгодного размена.',
      },
    ],
  },
  {
    id: 'mg-7-initiative',
    order: 7,
    topicId: 'mg-initiative',
    topicLabel: 'Инициатива и темп',
    title: 'Инициатива и темп',
    subtitle: 'Как не терять время на лишние ходы, создавать угрозы с развитием и давить на соперника',
    difficulty: 'advanced',
    iconName: 'wind',
    estimatedMinutes: 11,
    isInteractive: true,
    trainerMode: 'read_opponent',
    trainerLabel: 'Тренажёр «Прочитай соперника»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Сохраняй темп и навязывай сопернику неудобную защиту.',
    gameIds: ['ZiXqZje1', 'l127CsHc', 'mkArCT5Z'],
    reinforcementPositions: [
      {
        id: 'reinf-init-1',
        gameId: 'ZiXqZje1',
        gameLabel: 'Гельфанд — Карлсен (2014)',
        ply: 42,
        fen: 'rn3rk1/4p2p/b2p2p1/2pP4/8/3Q1N2/1B3PPP/4R1K1 b - - 0 21',
        gameMoveSan: 'Bxd3',
        gameMoveUci: 'a6d3',
        focusPrompt: 'Используй перевес по открытой линии и темповый удар.',
      },
      {
        id: 'reinf-init-2',
        gameId: 'l127CsHc',
        gameLabel: 'Карлсен — Домингес (2019)',
        ply: 53,
        fen: '3r4/pp1b2pk/6N1/3P1ppP/2B1r3/5P2/P4KP1/2nR4 w - - 0 27',
        gameMoveSan: 'fxe4',
        gameMoveUci: 'f3e4',
        focusPrompt: 'Захвати инициативу, не позволяя чёрным фигурам раскрутиться.',
      },
      {
        id: 'reinf-init-3',
        gameId: 'mkArCT5Z',
        gameLabel: 'Карлсен — Вашье-Лаграв (2019)',
        ply: 37,
        fen: '1r2k2r/4ppb1/p2pb2p/q7/Np2PPnB/8/PPPQ2P1/1K1R1B1R w k - 0 19',
        gameMoveSan: 'b3',
        gameMoveUci: 'b2b3',
        focusPrompt: 'Отрази угрозу на ферзевом фланге с сохранением динамики атаки.',
      },
    ],
  },
  {
    id: 'mg-8-prophylaxis',
    order: 8,
    topicId: 'mg-prophylaxis',
    topicLabel: 'Профилактика',
    title: 'Профилактика и защита',
    subtitle: 'Умение вовремя предупредить план соперника и укрепить слабые пункты',
    difficulty: 'advanced',
    iconName: 'shield',
    estimatedMinutes: 12,
    isInteractive: true,
    trainerMode: 'read_opponent',
    trainerLabel: 'Тренажёр «Прочитай соперника»',
    targetKeyPositionsPerGame: 5,
    goalSummary: 'Задавай вопрос «Что хочет соперник?» на каждом важном ходу.',
    gameIds: ['oycDquDF', 'J430V7KD', 'aVAm3i83'],
    reinforcementPositions: [
      {
        id: 'reinf-proph-1',
        gameId: 'oycDquDF',
        gameLabel: 'Непомнящий — Карлсен (2021)',
        ply: 64,
        fen: '3r2k1/2p2pp1/1p1P3p/p7/P4P2/2P1Pn2/1P4K1/3RR3 b - - 0 32',
        gameMoveSan: 'Nxe1+',
        gameMoveUci: 'f3e1',
        focusPrompt: 'Нейтрализуй контригру белых форсированным шахом и взятием.',
      },
      {
        id: 'reinf-proph-2',
        gameId: 'J430V7KD',
        gameLabel: 'Непомнящий — Карлсен (2020)',
        ply: 50,
        fen: '3r1r2/3bq1kp/p2p2p1/4p1P1/1Q2PBB1/P4P2/2P5/2KR2R1 b - - 0 25',
        gameMoveSan: 'Bxg4',
        gameMoveUci: 'd7g4',
        focusPrompt: 'Сбей атакующий потенциал белых точным разменом.',
      },
      {
        id: 'reinf-proph-3',
        gameId: 'aVAm3i83',
        gameLabel: 'Карлсен — Непомнящий (2020)',
        ply: 58,
        fen: '2q1k2r/pp4p1/2r1pB2/8/8/P4QPp/1P3P1P/R4RK1 b k - 0 29',
        gameMoveSan: 'O-O',
        gameMoveUci: 'e8g8',
        focusPrompt: 'Уведи короля в безопасность и свяжи ладьи перед контратакой.',
      },
    ],
  },
];
