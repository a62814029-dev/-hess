import { Chess } from 'chess.js';

export type GreatPlayerBookId =
  | 'morphy'
  | 'anderssen'
  | 'steinitz'
  | 'lasker'
  | 'capablanca'
  | 'alekhine'
  | 'tal'
  | 'bob_fisher'
  | 'endgame_mage'
  | 'blitz_ninja';

interface BookLine {
  name: string;
  /** Space-separated SAN moves (8–10 full moves = 16–20 plies) */
  moves: string;
  weight?: number;
}

interface BookCandidate {
  uci: string;
  name: string;
  weight: number;
}

/**
 * Curated opening repertoires (8–10 full moves deep) for each Great Player bot.
 * Every single line is validated through chess.js at runtime when building the
 * normalized FEN lookup table, guaranteeing zero illegal moves.
 */
export const BOT_OPENING_LINES: Record<
  GreatPlayerBookId,
  { white: BookLine[]; black: BookLine[] }
> = {
  // 1. Пол Морфи — 1.e4, открытые позиции, быстрое развитие, жертвы
  morphy: {
    white: [
      {
        name: 'Гамбит Эванса (Морфи)',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d6 cxd4 Bb6 Nc3 Bg4 Bb5 Kf8 Be3',
        weight: 3,
      },
      {
        name: 'Шотландский гамбит (Морфи)',
        moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bc5 O-O d6 c3 dxc3 Qb3 Qd7 Qxc3 Nf6 e5',
        weight: 3,
      },
      {
        name: 'Итальянская партия — быстрый центр',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1 Ne7 Rxe4',
        weight: 2,
      },
      {
        name: 'Защита Филидора (атака Морфи)',
        moves: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Bf4 O-O Qd2 Nc6 O-O-O Nxd4 Qxd4 Be6 f3',
        weight: 2,
      },
      {
        name: 'Испанская партия (открытая)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Be7 Re1',
        weight: 2,
      },
      {
        name: 'Русская партия (открытый стиль)',
        moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O Nc6 c4 Nf6 Nc3 O-O cxd5 Nxd5 Re1',
        weight: 1,
      },
      {
        name: 'Открытая сицилианская (быстрое развитие)',
        moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e6 Nc3 Qc7 Be3 a6 Bd3 Nf6 O-O Bd6 f4 Nxd4 Bxd4',
        weight: 2,
      },
      {
        name: 'Французская (разменная с быстрой активностью)',
        moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 Nc3 c6 h3 Bh5 g4 Bg6',
        weight: 2,
      },
      {
        name: 'Каро-Канн (открытый вариант)',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 h4 h6 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Испанская — защита Морфи',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7',
        weight: 3,
      },
      {
        name: 'Защита двух коней (контратака)',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6',
        weight: 3,
      },
      {
        name: 'Итальянская — активные фигуры',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3 bxc3 d5 cxb4 dxc4',
        weight: 2,
      },
      {
        name: 'Шотландская — быстрая игра',
        moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 O-O O-O Bb6 f4 d6',
        weight: 2,
      },
      {
        name: 'Принятый королевский гамбит (Морфи)',
        moves: 'e4 e5 f4 exf4 Nf3 g5 Bc4 Bg7 O-O d6 d4 h6 c3 Nc6 g3 g4 Nh4 f3',
        weight: 2,
      },
      {
        name: 'Классический ферзевый гамбит',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bg5 O-O e3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7',
        weight: 2,
      },
      {
        name: 'Английское начало — симметрия e5',
        moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 a3 O-O b4 Be6 d3',
        weight: 1,
      },
    ],
  },

  // 2. Адольф Андерсен — гамбиты, комбинации, атака на короля
  anderssen: {
    white: [
      {
        name: 'Королевский гамбит (Кизерицкий)',
        moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6 O-O Bxe5 Re1 Qe7 c3 f3',
        weight: 4,
      },
      {
        name: 'Королевский гамбит слона',
        moves: 'e4 e5 f4 exf4 Bc4 Nf6 Nc3 c6 d4 d5 exd5 cxd5 Bb5+ Nc6 Bxf4 Bd6 Nge2 O-O O-O',
        weight: 3,
      },
      {
        name: 'Гамбит Эванса — классическая атака',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d6 cxd4 Bb6 Nc3 Na5 Bd3 Ne7',
        weight: 3,
      },
      {
        name: 'Северный гамбит',
        moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 Bxd5 Nf6 Bxf7+ Kxf7 Qxd8 Bb4+ Qd2 Bxd2+',
        weight: 2,
      },
      {
        name: 'Итальянская — атака на f7',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Bd3 Nd5 Nf3 Bd6 O-O O-O Re1',
        weight: 2,
      },
      {
        name: 'Сицилианская — атака с f4',
        moves: 'e4 c5 Nc3 Nc6 f4 e6 Nf3 d5 Bb5 Nf6 Bxc6+ bxc6 d3 Be7 O-O O-O Qe1 Ba6 b3',
        weight: 2,
      },
      {
        name: 'Французская — атака на короля',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5 dxc5 Nc6 Bd3',
        weight: 2,
      },
      {
        name: 'Каро-Канн — гамбит Хиллбилли/атака',
        moves: 'e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 Bg6 Nge2 c5 h4 h5 Nf4 Bh7 Nxh5 Nc6',
        weight: 2,
      },
      {
        name: 'Ферзевый — острый гамбит против d5',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Bd3 dxc4 Bxc4 c5 O-O a6 a4',
        weight: 1,
      },
    ],
    black: [
      {
        name: 'Контргамбит Фалькбеера',
        moves: 'e4 e5 f4 d5 exd5 e4 d3 Nf6 dxe4 Nxe4 Nf3 Bc5 Qe2 Bf2+ Kd1 Qxd5+ Nbd2 f5',
        weight: 3,
      },
      {
        name: 'Сицилианская — вариант Дракона',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8',
        weight: 3,
      },
      {
        name: 'Гамбит Эванса — острая защита',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3 Qf6 e5 Qg6 Nxc3 Nge7',
        weight: 2,
      },
      {
        name: 'Защита двух коней — контратака',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5 Nxe4 Be6',
        weight: 2,
      },
      {
        name: 'Испанская — открытый контратакующий вариант',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Bc5 Nbd2 O-O',
        weight: 2,
      },
      {
        name: 'Альбин-контргамбит против 1.d4',
        moves: 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Nge7 Bg2 Ng6 O-O Ngxe5 Nxe5 Nxe5 b3',
        weight: 2,
      },
      {
        name: 'Английское — острый ответ e5',
        moves: 'c4 e5 Nc3 Nc6 g3 f5 Bg2 Nf6 d3 Bc5 e3 d6 Nge2 O-O O-O Qe8 d4 Bb6',
        weight: 1,
      },
    ],
  },

  // 3. Вильгельм Стейниц — позиционная игра, крепкая защита, берёт пешки и отбивается
  steinitz: {
    white: [
      {
        name: 'Испанская партия (система Стейница)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 d3 d6 c3 O-O Nbd2 Bd7 Re1 Re8 Nf1',
        weight: 3,
      },
      {
        name: 'Ферзевый гамбит (позиционное давление)',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bg5 O-O e3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O',
        weight: 3,
      },
      {
        name: 'Французская — система Стейница',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 Qb6 Na4 Qa5+ c3 cxd4 b4 Qc7',
        weight: 3,
      },
      {
        name: 'Венская партия (укрепление центра)',
        moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 f5 exf6 Nxf6 O-O',
        weight: 2,
      },
      {
        name: 'Итальянская — крепкая Giuoco Pianissimo',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2 h6 Nf1',
        weight: 2,
      },
      {
        name: 'Сицилианская — крепкий план с Be2',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6 f3',
        weight: 2,
      },
      {
        name: 'Каро-Канн — закрытая система',
        moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7 O-O Nbc6 f4',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Испанская — защита Стейница',
        moves: 'e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 Nf6 Bxc6 Bxc6 Qd3 exd4 Nxd4 Bd7 Bg5 Be7 O-O-O O-O',
        weight: 4,
      },
      {
        name: 'Ферзевый гамбит — крепкая ортодоксальная',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Qc2 Re8 Bd3 dxc4 Bxc4 Nd5',
        weight: 3,
      },
      {
        name: 'Французская — плотный центр',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 a6 Qd2 b5 dxc5 Bxc5',
        weight: 3,
      },
      {
        name: 'Защита Стейница против итальянской',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5',
        weight: 2,
      },
      {
        name: 'Славянская — прочный бастион',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O Nbd7 Qe2 O-O',
        weight: 2,
      },
      {
        name: 'Принятый королевский гамбит (удержание пешки)',
        moves: 'e4 e5 f4 exf4 Nf3 g5 Bc4 Bg7 h4 h6 d4 d6 c3 Nc6 Qb3 Qe7',
        weight: 2,
      },
      {
        name: 'Английское — крепкий ответ e6/d5',
        moves: 'c4 e6 Nc3 d5 d4 Nf6 Nf3 Be7 Bf4 O-O e3 Nbd7 c5 c6 h3 b6 b4 a5',
        weight: 1,
      },
    ],
  },

  // 4. Эмануил Ласкер — упорная защита, практичные ходы, осложняет плохие позиции
  lasker: {
    white: [
      {
        name: 'Испанская — разменный вариант Ласкера',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4 Bd7 Nc3 O-O-O Be3 Ne7 O-O-O',
        weight: 4,
      },
      {
        name: 'Ферзевый гамбит — классическая система',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3',
        weight: 3,
      },
      {
        name: 'Шотландская — практичная борьба',
        moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 b3 g6 f4',
        weight: 2,
      },
      {
        name: 'Сицилианская — практичный Раузер',
        moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bg5 e6 Qd2 Be7 O-O-O O-O f4 Nxd4 Qxd4',
        weight: 2,
      },
      {
        name: 'Французская — гибкая система Nc3',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 dxe4 Nxe4 Be7 Bxf6 Bxf6 Nf3 Nd7 Bd3 O-O Qe2 c5',
        weight: 2,
      },
      {
        name: 'Каро-Канн — надёжный центр',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Ферзевый гамбит — защита Ласкера',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 Ne4 Bxe7 Qxe7 cxd5 Nxc3 bxc3 exd5 Qb3 Rd8',
        weight: 4,
      },
      {
        name: 'Испанская — упорная защита с a6/d6',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2',
        weight: 3,
      },
      {
        name: 'Защита Каро-Канн — прочный практичный выбор',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 h4 h6 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Qa5+ Bd2 Bb4',
        weight: 2,
      },
      {
        name: 'Итальянская — крепкая позиция',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Bb3 a6 Nbd2 Ba7 h3 h6 Re1 Re8',
        weight: 2,
      },
      {
        name: 'Защита Грюнфельда/Славянская практичная',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6 hxg6 Bd3 Nbd7 O-O Bd6',
        weight: 2,
      },
      {
        name: 'Английское начало — упорная оборона',
        moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 Bg2 O-O O-O e4 Ng5 Bxc3 bxc3 Re8 f3 exf3 Nxf3 d5',
        weight: 2,
      },
    ],
  },

  // 5. Хосе Рауль Капабланка — простая игра, размены, сильный эндшпиль
  capablanca: {
    white: [
      {
        name: 'Ферзевый гамбит — классика Капабланки',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5',
        weight: 4,
      },
      {
        name: 'Испанская — чистая позиционная игра',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 cxd4 cxd4',
        weight: 3,
      },
      {
        name: 'Дебют четырёх коней — простая симметрия',
        moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3 bxc3 Qe7 Re1 Nd8 d4',
        weight: 3,
      },
      {
        name: 'Разменная славянская — чистый эндшпиль',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 cxd5 cxd5 Nc3 Nc6 Bf4 Bf5 e3 e6 Qb3 Bb4 Bb5 O-O O-O',
        weight: 2,
      },
      {
        name: 'Сицилианская — система Алапина (простая)',
        moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7 Nxd7 Qxd7',
        weight: 2,
      },
      {
        name: 'Французская — разменный вариант (к эндшпилю)',
        moves: 'e4 e6 d4 d5 exd5 exd5 Bd3 Bd6 Nf3 Ne7 O-O O-O c3 Bf5 Bxf5 Nxf5 Qd3 Qd7 Re1',
        weight: 2,
      },
      {
        name: 'Каро-Канн — разменный вариант',
        moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6 Ngf3',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Ферзевый гамбит — освобождающий манёвр Капабланки',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 Nbd7 Nf3 O-O Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5',
        weight: 4,
      },
      {
        name: 'Берлинская защита (путь в эндшпиль)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8',
        weight: 3,
      },
      {
        name: 'Русская партия — спокойные размены',
        moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O O-O c4 Nc6 cxd5 Qxd5 Re1 Nf6 Nc3 Qd8',
        weight: 3,
      },
      {
        name: 'Итальянская — гармония и размены',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O a5 Re1 O-O Nbd2 h6 h3 Ba7 Nf1 Be6 Bxe6 fxe6',
        weight: 2,
      },
      {
        name: 'Защита Каро-Канн — надёжный эндшпиль',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Ngf6 O-O-O',
        weight: 2,
      },
      {
        name: 'Английское — чистая симметрия',
        moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O Be3 Be6 Rc1 f6',
        weight: 2,
      },
    ],
  },

  // 6. Александр Алехин — динамичная атака, длинные комбинации, защита Алехина против 1.e4
  alekhine: {
    white: [
      {
        name: 'Ферзевый гамбит — атака Алехина',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Qc2 Re8 Rd1 dxc4 Bxc4 Nd5 h4',
        weight: 3,
      },
      {
        name: 'Испанская — динамичный вариант',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 Nc6',
        weight: 3,
      },
      {
        name: 'Французская — атака Шатард-Алехин',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 h4 Bxg5 hxg5 Qxg5 Nh3 Qe7 Nf4 a6 Qg4',
        weight: 3,
      },
      {
        name: 'Сицилианская — острый нажим',
        moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bg5 e6 Qd2 a6 O-O-O Bd7 f4 b5 Nxc6 Bxc6 Qe1',
        weight: 2,
      },
      {
        name: 'Каро-Канн — динамичный прорыв',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6 c3 Bd6 Bd3 O-O Qc2 Re8+ Ne2 h5 Be3 Nd7 O-O-O',
        weight: 2,
      },
      {
        name: 'Славянская — острое давление',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O Qe2 Nbd7 e4 Bg6 Bd3',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Защита Алехина — современный вариант',
        moves: 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6 exd6 cxd6 Nc3 O-O b3 Nc6 Be3 d5',
        weight: 5,
      },
      {
        name: 'Защита Алехина — атака четырёх пешек',
        moves: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4 dxe5 fxe5 Nc6 Be3 Bf5 Nc3 e6 Nf3 Qd7 Be2 O-O-O',
        weight: 4,
      },
      {
        name: 'Защита Алехина — разменный вариант',
        moves: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 exd6 exd6 Nc3 Be7 Bd3 Nc6 Nge2 O-O O-O Bg4 f3 Bh5',
        weight: 4,
      },
      {
        name: 'Защита Алехина — быстрый подрыв с c5',
        moves: 'e4 Nf6 e5 Nd5 d4 d6 Nf3 dxe5 Nxe5 c6 Be2 Bf5 O-O Nd7 Nf3 e6 c4 N5f6 Nc3 Bd6',
        weight: 3,
      },
      {
        name: 'Славянская — динамичная контригра',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 Nbd7 Nxc4 Qc7 g3 e5 dxe5 Nxe5 Bf4 Nfd7',
        weight: 3,
      },
      {
        name: 'Защита Нимцовича — активное давление',
        moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 dxc4 Bxc4 Qc7',
        weight: 2,
      },
      {
        name: 'Английское — острый ответ Nf6/e5',
        moves: 'c4 Nf6 Nc3 e5 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 a3 O-O b4 Be6 d3 f6',
        weight: 2,
      },
    ],
  },

  // 7. Михаил Таль — белыми 1.e4, чёрными сицилианская и Бенони; смелые жертвы и атака на короля
  tal: {
    white: [
      {
        name: 'Сицилианская — атака Рихтера-Раузера',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5 e6 Qd2 Be7 O-O-O O-O f4 h6 Bh4 Bd7 Nf3',
        weight: 5,
      },
      {
        name: 'Сицилианская — острый Найдорф (6.Bg5)',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Qb6 Qd2 Qxb2 Rb1 Qa3 f5 Nc6 fxe6 fxe6 Nxc6 bxc6 e5',
        weight: 5,
      },
      {
        name: 'Сицилианская — атака Фишера-Созина',
        moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bc4 e6 Be3 Be7 Qe2 O-O O-O-O a6 Bb3 Qc7 Rhg1',
        weight: 4,
      },
      {
        name: 'Каро-Канн — вариант Таля с h4',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Ngf6 O-O-O',
        weight: 5,
      },
      {
        name: 'Французская — атака с Nc3 и Qg4',
        moves: 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7 Qxg7 Rg8 Qxh7 cxd4 Ne2 Nbc6 f4',
        weight: 4,
      },
      {
        name: 'Испанская — острая атака на короля',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 cxd4 cxd4 Nc6',
        weight: 4,
      },
      {
        name: 'Сицилианская — вариант Тайманова (острый план)',
        moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6 Qd2 Nf6 O-O-O Bb4 f3 Ne7 g4 d5 g5',
        weight: 3,
      },
    ],
    black: [
      {
        name: 'Сицилианская — защита Найдорфа',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6 Qd2 Nbd7 a4 Qc7',
        weight: 5,
      },
      {
        name: 'Сицилианская — вариант Свешникова',
        moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5 Nd5 Be7 Bxf6 Bxf6 c3 O-O Nc2',
        weight: 4,
      },
      {
        name: 'Сицилианская — вариант Тайманова',
        moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6 Bd3 Nf6 O-O Ne5 h3 Bc5 Qe2 d6 f4',
        weight: 4,
      },
      {
        name: 'Сицилианская — острый дракон',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8 Bb3 Ne5',
        weight: 4,
      },
      {
        name: 'Сицилианская — классический вариант',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4 e6 Be3 Be7 Qe2 O-O O-O-O a6 Bb3 Qc7 Rhg1 Na5 g4',
        weight: 3,
      },
      {
        name: 'Современный Бенони — главная линия',
        moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O O-O Re8 Nd2 Nbd7 a4 Ne5',
        weight: 6,
      },
      {
        name: 'Современный Бенони — с f4 и фианкетто',
        moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 f4 Bg7 Nf3 O-O Be2 Bg4 O-O Nbd7 h3 Bxf3 Bxf3 c4',
        weight: 5,
      },
      {
        name: 'Современный Бенони — классика с Re8',
        moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 Nf3 g6 g3 Bg7 Bg2 O-O O-O a6 a4 Nbd7 Nd2 Re8 Nc4 Nb6',
        weight: 5,
      },
      {
        name: 'Английское начало — переход в Бенони',
        moves: 'c4 Nf6 Nc3 c5 Nf3 e6 g3 b6 Bg2 Bb7 O-O Be7 d4 cxd4 Qxd4 d6 Rd1 a6 b3 O-O Bb2 Nbd7',
        weight: 2,
      },
    ],
  },

  // 8. Боб Рыбак (вымышленный, 2700) — 1.e4 и испанская, чёрными Найдорф и староиндийская
  bob_fisher: {
    white: [
      {
        name: 'Испанская — закрытая система (главный вариант)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 Nc6 d5',
        weight: 5,
      },
      {
        name: 'Испанская — вариант Брейера',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7 Nbd2 Bb7 Bc2 Re8',
        weight: 4,
      },
      {
        name: 'Испанская — атака против Маршалла',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6 d4 Bd6 Re1',
        weight: 3,
      },
      {
        name: 'Испанская — открытый вариант',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 Nbd2 Nc5 c3 Be7 Bc2 d4',
        weight: 3,
      },
      {
        name: 'Испанская — разменный вариант (точный нажим)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1 Bd6 Na5',
        weight: 2,
      },
      {
        name: 'Сицилианская — атака Фишера-Созина (Bc4)',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4 e6 Bb3 b5 O-O Be7 Qf3 Qc7 Qg3 O-O Bh6 Ne8',
        weight: 4,
      },
      {
        name: 'Французская — система Nc3/Nf3',
        moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 cxd4 Nxd4 Bc5 Qd2 O-O O-O-O a6',
        weight: 2,
      },
      {
        name: 'Каро-Канн — острый продвинутый вариант',
        moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7 Nd2 Nbc6 N2f3 Nxd4 Nxd4 Nc6',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Сицилианская Найдорф — главная линия (Bg5)',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Be7 Qf3 Qc7 O-O-O Nbd7 g4 b5 Bxf6 Nxf6 g5 Nd7',
        weight: 5,
      },
      {
        name: 'Сицилианская Найдорф — вариант с e5 (Be3)',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5',
        weight: 5,
      },
      {
        name: 'Сицилианская Найдорф — против Bc4',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4 e6 Bb3 b5 O-O Be7 Qf3 Qc7 Qg3 O-O Bh6 Ne8 Rad1 Bd7',
        weight: 4,
      },
      {
        name: 'Сицилианская Найдорф — против Be2',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6 Qd2 Nbd7 a4 Rc8',
        weight: 3,
      },
      {
        name: 'Староиндийская защита — классическая система',
        moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Nd3 f5 Bd2 Nf6 f3',
        weight: 5,
      },
      {
        name: 'Староиндийская защита — система Земиша',
        moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 d5 Nh5 Qd2 f5 O-O-O Nd7 exf5 gxf5',
        weight: 4,
      },
      {
        name: 'Староиндийская против английского (c4)',
        moves: 'c4 Nf6 Nc3 g6 e4 d6 d4 Bg7 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 b4 Nh5 Re1 f5',
        weight: 3,
      },
      {
        name: 'Староиндийская против Nf3',
        moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6 d4 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Be3 f5 f3',
        weight: 3,
      },
    ],
  },

  // 8. Маг Эндшпиля (вымышленный, 2850) — разные дебюты, долгое давление, отличный эндшпиль
  endgame_mage: {
    white: [
      {
        name: 'Каталонское начало (долгое давление)',
        moves: 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6 Qxc4 b5 Qc2 Bb7 Bd2 Be4 Qc1 Bb7',
        weight: 4,
      },
      {
        name: 'Английское начало — сдержанный нажим',
        moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 a3 O-O b4 Be6 d3 f6 Ne4 a5 b5',
        weight: 3,
      },
      {
        name: 'Ферзевый гамбит — разменный вариант (давление)',
        moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Bf5 Qf3 Bg6 Bxf6 Qxf6 Qxf6 gxf6 Nf3 Nd7 Nh4',
        weight: 3,
      },
      {
        name: 'Испанская — анти-Маршалл / спокойный нажим',
        moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O a4 b4 d3 d6 a5 Be6 Nbd2',
        weight: 3,
      },
      {
        name: 'Сицилианская — система Россолимо',
        moves: 'e4 c5 Nf3 Nc6 Bb5 g6 Bxc6 bxc6 O-O Bg7 Re1 Nf6 e5 Nd5 c4 Nc7 d4 cxd4 Qxd4',
        weight: 2,
      },
      {
        name: 'Каро-Канн — спокойная техника',
        moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6 Ngf3 Bxf3 Nxf3 Bd6 Bxd6 Qxd6 O-O',
        weight: 2,
      },
      {
        name: 'Французская — система Тарраша',
        moves: 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4 f6 exf6 Nxf6 O-O Bd6 Nf3',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Берлинская стена (переход в эндшпиль)',
        moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 h3 Ke8 Nc3 Be7',
        weight: 4,
      },
      {
        name: 'Новоиндийская защита — крепкая техника',
        moves: 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7 Bg2 c6 Bc3 d5 Ne5 Nfd7 Nxd7 Nxd7 Nd2 O-O O-O',
        weight: 3,
      },
      {
        name: 'Славянская — прочный позиционный вариант',
        moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O Nbd7 Qe2 O-O e4 Bg6 Bd3 Bh5',
        weight: 3,
      },
      {
        name: 'Защита Каро-Канн — чистая техника',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Ngf6 O-O-O Be7',
        weight: 3,
      },
      {
        name: 'Сицилианская — вариант Кан/Паульсен',
        moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6 O-O Qc7 Qe2 d6 c4 g6 Nc3 Bg7 Nf3 O-O',
        weight: 2,
      },
      {
        name: 'Защита Нимцовича — прочное окончание',
        moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O dxc4 Bxc4 Nbd7 Qe2 cxd4 exd4 b6',
        weight: 3,
      },
    ],
  },

  // 9. Блиц-Ниндзя (вымышленный, 2800) — необычные дебюты, острая тактика, цепкая защита
  blitz_ninja: {
    white: [
      {
        name: 'Дебют Ларсена (1.b3)',
        moves: 'b3 e5 Bb2 Nc6 e3 Nf6 Bb5 Bd6 Na3 Na5 Be2 a6 c4 O-O Nf3 Re8',
        weight: 4,
      },
      {
        name: 'Атака Тромповского (1.d4 Nf6 2.Bg5)',
        moves: 'd4 Nf6 Bg5 Ne4 Bf4 c5 f3 Qa5+ c3 Nf6 d5 Qb6 Bc1 e6 c4 exd5 cxd5',
        weight: 3,
      },
      {
        name: 'Староиндийская атака (1.Nf3)',
        moves: 'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bf5 d3 e6 Nbd2 h6 Qe1 Be7 e4 Bh7 Qe2 O-O',
        weight: 3,
      },
      {
        name: 'Венский гамбит (резкий темп)',
        moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Qf3 f5 d3 Nxc3 bxc3 d4 Qg3 Nc6 Be2 Be6',
        weight: 3,
      },
      {
        name: 'Дебют Бёрда (1.f4)',
        moves: 'f4 d5 Nf3 Nf6 e3 g6 b3 Bg7 Bb2 O-O Be2 c5 O-O Nc6 Ne5 Qc7',
        weight: 2,
      },
      {
        name: 'Сицилианская — закрытая / с b3',
        moves: 'e4 c5 Nc3 Nc6 Bb5 Nd4 Nf3 g6 Nxd4 cxd4 Ne2 Bg7 O-O Nf6 d3 O-O',
        weight: 2,
      },
      {
        name: 'Французская — атака КIA',
        moves: 'e4 e6 d3 d5 Nd2 Nf6 Ngf3 c5 g3 Nc6 Bg2 Be7 O-O O-O Re1 b5 e5 Nd7 Nf1',
        weight: 2,
      },
    ],
    black: [
      {
        name: 'Будапештский гамбит (ловушка ниндзя)',
        moves: 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 e3 Ngxe5 Nxe5 Nxe5 Be2 d6 O-O',
        weight: 4,
      },
      {
        name: 'Скандинавская защита — активная линия',
        moves: 'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 c6 Ne5 Nbd7 Nc4 Qc7 Qf3 Nb6 Bf4 Qd8',
        weight: 3,
      },
      {
        name: 'Современная защита (1...g6)',
        moves: 'e4 g6 d4 Bg7 Nc3 d6 Be3 a6 Qd2 b5 f3 Nd7 h4 h5 Nh3 Bb7 Ng5 Rc8',
        weight: 3,
      },
      {
        name: 'Защита Пирца — острая контратака',
        moves: 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5 d5 Bg4 h3 Bxf3 Qxf3',
        weight: 3,
      },
      {
        name: 'Ленинградская голландская защита',
        moves: 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8 d5 Na6 Nd4 Nc5',
        weight: 3,
      },
      {
        name: 'Модерн-Бенони (резкий контрудар)',
        moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 h3 O-O Bd3 b5',
        weight: 3,
      },
      {
        name: 'Английское — острый ответ f5',
        moves: 'c4 f5 Nc3 Nf6 g3 g6 Bg2 Bg7 d3 O-O e4 d6 Nge2 Nc6 O-O e5',
        weight: 2,
      },
    ],
  },
};

function fenKey4(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

type CompiledBookMap = Map<string, BookCandidate[]>;

const compiledCache: Partial<Record<GreatPlayerBookId, { w: CompiledBookMap; b: CompiledBookMap }>> = {};

function compileLines(lines: BookLine[]): CompiledBookMap {
  const map: CompiledBookMap = new Map();

  for (const line of lines) {
    const weight = line.weight ?? 1;
    const game = new Chess();
    const tokens = line.moves.trim().split(/\s+/).filter(Boolean);

    for (const san of tokens) {
      const beforeKey = fenKey4(game.fen());
      let moved;
      try {
        moved = game.move(san);
      } catch {
        moved = null;
      }
      if (!moved) {
        if (typeof console !== 'undefined') {
          console.warn(`[botOpeningBooks] Некорректный ход "${san}" в линии "${line.name}"`);
        }
        break;
      }
      const uci = `${moved.from}${moved.to}${moved.promotion || ''}`;
      let list = map.get(beforeKey);
      if (!list) {
        list = [];
        map.set(beforeKey, list);
      }
      const existing = list.find((item) => item.uci === uci);
      if (existing) {
        existing.weight += weight;
      } else {
        list.push({ uci, name: line.name, weight });
      }
    }
  }

  return map;
}

function getCompiledBook(bookId: GreatPlayerBookId): { w: CompiledBookMap; b: CompiledBookMap } {
  const cached = compiledCache[bookId];
  if (cached) return cached;
  const spec = BOT_OPENING_LINES[bookId];
  const built = {
    w: compileLines(spec.white),
    b: compileLines(spec.black),
  };
  compiledCache[bookId] = built;
  return built;
}

/**
 * Looks up a verified opening book move for one of the 9 Great Player bots.
 * Returns null once outside the bot's repertoire or for non-standard positions.
 */
export function getBotOpeningBookMove(
  bookId: GreatPlayerBookId,
  fen: string
): { uci: string; name: string } | null {
  const turn = fen.split(' ')[1];
  if (turn !== 'w' && turn !== 'b') return null;

  const book = getCompiledBook(bookId);
  const candidates = book[turn].get(fenKey4(fen));
  if (!candidates || candidates.length === 0) return null;

  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll <= 0) {
      return { uci: c.uci, name: c.name };
    }
  }
  const fallback = candidates[0];
  return { uci: fallback.uci, name: fallback.name };
}
