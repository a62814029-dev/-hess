export type BotCategoryId =
  | 'holiday'
  | 'streamers'
  | 'chess_stars'
  | 'celebrities'
  | 'athletes'
  | 'musicians';

export type BotStyleId =
  | 'aggressive'
  | 'defensive'
  | 'knight_lover'
  | 'early_queen'
  | 'tactical'
  | 'balanced';

export interface BotSpeechSet {
  start: string;
  capture: string[];
  check: string[];
  playerMistake: string[];
  win: string;
  loss: string;
  draw: string;
}

export type HolidayAvatarVariant =
  | 'snowman'
  | 'yeti'
  | 'surfing_santa'
  | 'tree'
  | 'elf'
  | 'gingerbread';

export type HumanHairStyle =
  | 'spiky'
  | 'bob'
  | 'long'
  | 'curly'
  | 'pompadour'
  | 'bun'
  | 'bald'
  | 'parted'
  | 'braids'
  | 'fluffy';

export type FacialHairStyle = 'none' | 'beard' | 'mustache' | 'goatee' | 'stubble';

export type GlassesStyle = 'none' | 'round' | 'square' | 'sunglasses' | 'visor';

export type HeadwearStyle =
  | 'none'
  | 'cap'
  | 'cap_back'
  | 'beanie'
  | 'headphones'
  | 'crown'
  | 'fedora'
  | 'turban'
  | 'headband';

export type OutfitStyle =
  | 'hoodie'
  | 'suit'
  | 'jersey'
  | 'jacket'
  | 'turtleneck'
  | 'sweater';

export type AvatarEmotion = 'smile' | 'grin' | 'smirk' | 'focused' | 'wink' | 'excited';

export type BotAvatarConfig =
  | {
      kind: 'holiday';
      variant: HolidayAvatarVariant;
      bgFrom: string;
      bgTo: string;
    }
  | {
      kind: 'character';
      bgFrom: string;
      bgTo: string;
      skinColor: string;
      hairStyle: HumanHairStyle;
      hairColor: string;
      facialHair?: FacialHairStyle;
      glasses?: GlassesStyle;
      headwear?: HeadwearStyle;
      headwearColor?: string;
      outfit: OutfitStyle;
      outfitColor: string;
      outfitAccent?: string;
      emotion: AvatarEmotion;
      freckles?: boolean;
      earring?: boolean;
    };

export interface BotBehaviorConfig {
  rating: number;
  style: BotStyleId;
  /** Probability [0..1] of playing a random/semi-random legal move instead of top Stockfish move */
  randomMoveChance: number;
  /** Probability [0..1] of choosing a noticeably weaker MultiPV candidate move */
  blunderChance: number;
}

export interface BotProfile {
  id: string;
  name: string;
  category: BotCategoryId;
  rating: number;
  stockfishLevel: number;
  style: BotStyleId;
  description: string;
  behavior: BotBehaviorConfig;
  speeches: BotSpeechSet;
  avatar: BotAvatarConfig;
  /** Bot ID in the same category that must be defeated to unlock this bot */
  unlockAfterBotId?: string;
}

export interface BotCategoryMeta {
  id: BotCategoryId;
  label: string;
}

export const BOT_CATEGORIES: BotCategoryMeta[] = [
  { id: 'holiday', label: 'Праздничные' },
  { id: 'streamers', label: 'Стримеры' },
  { id: 'chess_stars', label: 'Звёзды шахмат' },
  { id: 'celebrities', label: 'Знаменитости' },
  { id: 'athletes', label: 'Спортсмены' },
  { id: 'musicians', label: 'Музыканты' },
];

export const BOT_STYLE_LABELS: Record<BotStyleId, string> = {
  aggressive: 'Атакующий',
  defensive: 'Защитный',
  knight_lover: 'Любит коней',
  early_queen: 'Рано выводит ферзя',
  tactical: 'Тактик',
  balanced: 'Универсальный',
};

export const BOTS: BotProfile[] = [
  // =========================================================================
  // 1. ПРАЗДНИЧНЫЕ (6)
  // =========================================================================
  {
    id: 'holiday-snowman',
    name: 'Снеговик',
    category: 'holiday',
    rating: 300,
    stockfishLevel: 1,
    style: 'early_queen',
    description: 'Весёлый зимний добряк. Любит сразу выводить ферзя погулять на мороз.',
    behavior: {
      rating: 300,
      style: 'early_queen',
      randomMoveChance: 0.42,
      blunderChance: 0.34,
    },
    speeches: {
      start: 'Брр, какая свежая позиция! Пойду греться ферзём вперёд!',
      capture: [
        'Ой, я случайно слепил твою фигуру в снежок!',
        'Хрум! Морковка сегодня смотрит прямо на добычу!',
      ],
      check: [
        'Осторожно, летит ледяной шах!',
        'Метель дошла до твоего короля — шах!',
      ],
      playerMistake: [
        'Ого, кажется, эта фигура немного подтаяла…',
        'Ой-ой! Я хоть и из снега, но такой подарок заметил!',
      ],
      win: 'Ура! Снежный ком принёс победу!',
      loss: 'Ох, я растаял от твоей атаки… Отличная партия!',
      draw: 'Ничья — настоящая зимняя сказка!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'snowman',
      bgFrom: '#1D3C4E',
      bgTo: '#132733',
    },
  },
  {
    id: 'holiday-yeti',
    name: 'Йети',
    category: 'holiday',
    rating: 650,
    stockfishLevel: 3,
    style: 'aggressive',
    description: 'Снежный великан из далёких гор. Предпочитает мощные набеги без лишних раздумий.',
    behavior: {
      rating: 650,
      style: 'aggressive',
      randomMoveChance: 0.25,
      blunderChance: 0.26,
    },
    speeches: {
      start: 'Р-р-р! Гигант в деле — держи свой центр покрепче!',
      capture: [
        'Бах! Одним взмахом лапы стало на фигуру меньше!',
        'Ррр! Морозный трофей отправляется в пещеру!',
      ],
      check: [
        'Громкий шах с вершины ледника!',
        'Прячь короля в сугроб — это шах!',
      ],
      playerMistake: [
        'Ха! Мохнатый великан не упустит такой зевок!',
        'Хмм… даже сквозь пургу видно, что ход был лишним!',
      ],
      win: 'Мощный рев победы раздался над горами!',
      loss: 'Ух, крепкий орешек! Признаю, ты сильнее бури.',
      draw: 'Никто не отступил — боевая ничья в снегах!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'yeti',
      bgFrom: '#213B4D',
      bgTo: '#152735',
    },
  },
  {
    id: 'holiday-surfing-santa',
    name: 'Дед Мороз на сёрфе',
    category: 'holiday',
    rating: 1050,
    stockfishLevel: 5,
    style: 'balanced',
    description: 'Поймал летнюю волну после праздников. Играет раскованно и с отличным настроением.',
    behavior: {
      rating: 1050,
      style: 'balanced',
      randomMoveChance: 0.08,
      blunderChance: 0.16,
    },
    speeches: {
      start: 'Хо-хо-хо! Ловим идеальную шахматную волну!',
      capture: [
        'Вот это волна — забираем фигуру с брызгами!',
        'Подарочек в мешок, а доска качается!',
      ],
      check: [
        'Солнечный шах прямиком с гребня волны!',
        'Хо-хо! Прибой добрался до твоего короля!',
      ],
      playerMistake: [
        'Осторожнее на доске, можно и с волны упасть!',
        'Тёмные очки не мешают мне видеть такие промахи!',
      ],
      win: 'Победа на полном прибое! Хо-хо-хо!',
      loss: 'Вот это техника! Заслужил главный подарок!',
      draw: 'Идеальный баланс на доске — заслуженная ничья!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'surfing_santa',
      bgFrom: '#164652',
      bgTo: '#0F2E38',
    },
  },
  {
    id: 'holiday-tree',
    name: 'Ёлка',
    category: 'holiday',
    rating: 1400,
    stockfishLevel: 8,
    style: 'defensive',
    description: 'Колючая и невозмутимая. Выстраивает прочную оборону, о которую легко уколоться.',
    unlockAfterBotId: 'holiday-surfing-santa',
    behavior: {
      rating: 1400,
      style: 'defensive',
      randomMoveChance: 0.02,
      blunderChance: 0.08,
    },
    speeches: {
      start: 'Ветки расправлены, гирлянды горят. Попробуй пробить эту хвою!',
      capture: [
        'Упс, зацепился за ветку — фигура остаётся на ёлке!',
        'Ещё одна игрушка украсит мою коллекцию!',
      ],
      check: [
        'Звезда на макушке зажглась — тебе шах!',
        'Осторожно, иголки колючие — шах королю!',
      ],
      playerMistake: [
        'Неудачный ход — одна гирлянда только что погасла.',
        'Ветви не дремлют: я сразу нашла слабое поле.',
      ],
      win: 'Хвойная крепость выстояла и победила!',
      loss: 'Твоя атака прошла сквозь все иголки. Браво!',
      draw: 'Мир и спокойствие под зелёными ветвями — ничья!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'tree',
      bgFrom: '#193827',
      bgTo: '#102419',
    },
  },
  {
    id: 'holiday-elf',
    name: 'Эльф',
    category: 'holiday',
    rating: 1800,
    stockfishLevel: 12,
    style: 'knight_lover',
    description: 'Шустрый мастер из мастерской игрушек. Обожает хитрые прыжки и вилки конями.',
    unlockAfterBotId: 'holiday-tree',
    behavior: {
      rating: 1800,
      style: 'knight_lover',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Колокольчики звенят, а мои кони уже готовы скакать!',
      capture: [
        'Щёлк! Аккуратная работа — забираю без лишнего шума!',
        'Быстро и чисто! Как в лучшей мастерской!',
      ],
      check: [
        'Динь-дон! Звонкий шах прямо в цель!',
        'Ушки на макушке — твой король под боем!',
      ],
      playerMistake: [
        'Хе-хе! Маленькая ошибка — большой подарок для меня!',
        'Поспешишь — коня на вилку посадишь!',
      ],
      win: 'Мастерская празднует победу! Сыграем ещё?',
      loss: 'Ничего себе точность! Ты превзошёл самого эльфа!',
      draw: 'Тонкая ничья — достойный спарринг!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'elf',
      bgFrom: '#233F26',
      bgTo: '#162918',
    },
  },
  {
    id: 'holiday-gingerbread',
    name: 'Пряник',
    category: 'holiday',
    rating: 2250,
    stockfishLevel: 15,
    style: 'tactical',
    description: 'Сладкий на вид, но расчётливый как стальной капкан. Ошибок почти не прощает.',
    unlockAfterBotId: 'holiday-elf',
    behavior: {
      rating: 2250,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Меня не так просто раскусить! Проверим твою тактику.',
      capture: [
        'Рецепт прост: немного тактики — и фигура исчезает!',
        'Не сладковато? А вот и точный размен в мою пользу!',
      ],
      check: [
        'Горячий шах прямо из печи!',
        'Королю пора искать укрытие — шах!',
      ],
      playerMistake: [
        'Трещина в глазури! Этот ход дорого обойдётся.',
        'На вкус как серьёзная неточность — я перехватываю инициативу.',
      ],
      win: 'Идеально пропечённая партия! Победа за мной!',
      loss: 'Снимаю глазурную бабочку — ты играл блестяще!',
      draw: 'Сладкая и честная ничья!',
    },
    avatar: {
      kind: 'holiday',
      variant: 'gingerbread',
      bgFrom: '#4A2E20',
      bgTo: '#2E1B12',
    },
  },

  // =========================================================================
  // 2. СТРИМЕРЫ (6)
  // =========================================================================
  {
    id: 'streamer-senya',
    name: 'Сеня Плей',
    category: 'streamers',
    rating: 400,
    stockfishLevel: 1,
    style: 'early_queen',
    description: 'Начинающий стример в светлом худи. Играет на кураже и выводит ферзя в начале партии.',
    behavior: {
      rating: 400,
      style: 'early_queen',
      randomMoveChance: 0.36,
      blunderChance: 0.30,
    },
    speeches: {
      start: 'Всем привет в чате! Сейчас покажу секретный выход ферзя!',
      capture: [
        'Чат, вы видели?! Забрали фигуру на ровном месте!',
        'Опа, залетает в копилку!',
      ],
      check: [
        'ШАХ! Подписчики, жмём лайк за дерзость!',
        'Прямой атакой в короля — шах!',
      ],
      playerMistake: [
        'Подожди-подожди… кажется, там что-то висело!',
        'Чат подсказывает, что этот ход был очень смелым!',
      ],
      win: 'Есть первая победа на стриме! ГГ!',
      loss: 'Ай-ай, переиграли по всем фронтам! Респект и ГГ!',
      draw: 'Боевая ничья — зрители довольны!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#2B3A42',
      bgTo: '#1A2429',
      skinColor: '#F4C7A5',
      hairStyle: 'parted',
      hairColor: '#D6B16A',
      headwear: 'cap_back',
      headwearColor: '#E5E7EB',
      outfit: 'hoodie',
      outfitColor: '#D8DDE3',
      outfitAccent: '#81B64C',
      emotion: 'grin',
    },
  },
  {
    id: 'streamer-lera',
    name: 'Лера Блитц',
    category: 'streamers',
    rating: 750,
    stockfishLevel: 4,
    style: 'aggressive',
    description: 'Любительница скоростных эфиров. Обожает острые позиции и фланговые штурмы.',
    behavior: {
      rating: 750,
      style: 'aggressive',
      randomMoveChance: 0.20,
      blunderChance: 0.22,
    },
    speeches: {
      start: 'Темп, только темп! Не давай времени чату скучать!',
      capture: [
        'Бац! Минус фигура — идём дальше!',
        'Обожаю такие размены, всё по красоте!',
      ],
      check: [
        'Шах в прямом эфире! Двигайся!',
        'Молниеносный выпад — шах!',
      ],
      playerMistake: [
        'Упс! Попался на мою быструю ловушку!',
        'Ой, а кто защищать это поле будет?',
      ],
      win: 'Стрим закрыт красивой победой! Спасибо за игру!',
      loss: 'Ого, ты меня обставил на скорости! Классная партия!',
      draw: 'Фух, сердце стучит — достойная ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3B283E',
      bgTo: '#241726',
      skinColor: '#F7D2BA',
      hairStyle: 'long',
      hairColor: '#6D3D2B',
      glasses: 'none',
      headwear: 'headphones',
      headwearColor: '#EC4899',
      outfit: 'hoodie',
      outfitColor: '#BE4B7B',
      outfitAccent: '#F9A8D4',
      emotion: 'excited',
    },
  },
  {
    id: 'streamer-toha',
    name: 'Тоха Пиксель',
    category: 'streamers',
    rating: 1150,
    stockfishLevel: 6,
    style: 'knight_lover',
    description: 'Обозреватель ретро-игр и шахматных задач. Верит, что конь сильнее слона.',
    behavior: {
      rating: 1150,
      style: 'knight_lover',
      randomMoveChance: 0.05,
      blunderChance: 0.14,
    },
    speeches: {
      start: 'Пиксели на месте, кони накормлены. Поехали!',
      capture: [
        'Конь прыгнул буквой Г и всё забрал!',
        'Плюс один очко в мою аркаду!',
      ],
      check: [
        'Восьмибитный шах прямо в центр экрана!',
        'Осторожнее — вилка уже близко, шах!',
      ],
      playerMistake: [
        'Хех, пропустил скрытую геометрию доски!',
        'Классический мисклик или подарок? Я забираю!',
      ],
      win: 'Уровень пройден! Победа за Тохой Пикселем!',
      loss: 'Гейм овер для меня! Ты знаешь чит-коды?',
      draw: 'Половина очка каждому — честный раунд!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#233B36',
      bgTo: '#162622',
      skinColor: '#E9B996',
      hairStyle: 'spiky',
      hairColor: '#2B2420',
      glasses: 'square',
      facialHair: 'stubble',
      headwear: 'cap',
      headwearColor: '#3B82F6',
      outfit: 'hoodie',
      outfitColor: '#2D3748',
      outfitAccent: '#60A5FA',
      emotion: 'smile',
    },
  },
  {
    id: 'streamer-dina',
    name: 'Дина Вайб',
    category: 'streamers',
    rating: 1500,
    stockfishLevel: 9,
    style: 'tactical',
    description: 'Ведёт разборы партий и находит неожиданные тактические удары в каждом миттельшпиле.',
    unlockAfterBotId: 'streamer-toha',
    behavior: {
      rating: 1500,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0.06,
    },
    speeches: {
      start: 'Спокойный вайб, но тактику держу наготове. Удачи!',
      capture: [
        'Вот та самая связка, о которой я говорила!',
        'Точный расчёт — фигура моя!',
      ],
      check: [
        'Красивый промежуточный шах!',
        'Нарушаю твою координацию — шах!',
      ],
      playerMistake: [
        'Ой, сейчас на доске зажгётся красная стрелка…',
        'Я видела этот ресурс на ход раньше!',
      ],
      win: 'Разбор не понадобится — комбинация прошла чисто!',
      loss: 'Ты переиграл меня в тактике! Обязательно покажу на стриме!',
      draw: 'Чистая, красивая ничья. Приятно было сыграть!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#2F2C4A',
      bgTo: '#1C1A2E',
      skinColor: '#F0C09E',
      hairStyle: 'bun',
      hairColor: '#1E1B24',
      glasses: 'round',
      outfit: 'sweater',
      outfitColor: '#6D28D9',
      outfitAccent: '#C4B5FD',
      emotion: 'smirk',
      earring: true,
    },
  },
  {
    id: 'streamer-kirill',
    name: 'Кирилл Хайп',
    category: 'streamers',
    rating: 1950,
    stockfishLevel: 13,
    style: 'aggressive',
    description: 'Бесстрашный тактик в красной гарнитуре. Давит без пауз с десятого хода.',
    unlockAfterBotId: 'streamer-dina',
    behavior: {
      rating: 1950,
      style: 'aggressive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Гарнитура на максимум, атака на максимум! Начинаем!',
      capture: [
        'Вот это удар! Линии открываются!',
        'Беру без сомнений — темп решает всё!',
      ],
      check: [
        'Штурм продолжается — шах!',
        'У твоего короля не остаётся кислорода — шах!',
      ],
      playerMistake: [
        'Ага! Малейшая неточность — и я врываюсь!',
        'Нельзя так пассивно защищаться против моего фланга!',
      ],
      win: 'Вот это шоу! Победа в атакующем стиле!',
      loss: 'Мощнейшая защита и контратака! Респект тебе!',
      draw: 'Огненная партия закончилась ничьей!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#452225',
      bgTo: '#291315',
      skinColor: '#D69B72',
      hairStyle: 'spiky',
      hairColor: '#18181B',
      facialHair: 'beard',
      glasses: 'sunglasses',
      headwear: 'headphones',
      headwearColor: '#EF4444',
      outfit: 'jacket',
      outfitColor: '#B91C1C',
      outfitAccent: '#111827',
      emotion: 'grin',
    },
  },
  {
    id: 'streamer-vlad',
    name: 'Влад Ультра',
    category: 'streamers',
    rating: 2400,
    stockfishLevel: 17,
    style: 'tactical',
    description: 'Легенда ночных турниров. Комбинирует холодную технику и молниеносный расчёт.',
    unlockAfterBotId: 'streamer-kirill',
    behavior: {
      rating: 2400,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Режим Ультра включён. Посмотрим, что ты подготовил.',
      capture: [
        'Всё просчитано до мелочей — материал взят.',
        'Чистый перевод в выигранную позицию!',
      ],
      check: [
        'Холодный шах. Пора считать точные ответы.',
        'Именно этот шах я готовил три хода назад!',
      ],
      playerMistake: [
        'На уровне 2400 такие оплошности уже не проходят.',
        'Позиция дрогнула — теперь я заберу инициативу.',
      ],
      win: 'Безупречная реализация. Хорошая попытка!',
      loss: 'Фантастическая точность с твоей стороны! Снимаю шляпу!',
      draw: 'Устоять против режима Ультра — уже серьёзное достижение!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#1C2E2B',
      bgTo: '#111D1B',
      skinColor: '#EBC2A4',
      hairStyle: 'parted',
      hairColor: '#1F2937',
      facialHair: 'goatee',
      glasses: 'square',
      outfit: 'turtleneck',
      outfitColor: '#111827',
      outfitAccent: '#81B64C',
      emotion: 'focused',
    },
  },

  // =========================================================================
  // 3. ЗВЁЗДЫ ШАХМАТ (6)
  // =========================================================================
  {
    id: 'chess-luka',
    name: 'Лука Юный',
    category: 'chess_stars',
    rating: 500,
    stockfishLevel: 2,
    style: 'balanced',
    description: 'Первоклассник из шахматного кружка. Старается ставить пешки в центр и выводить слонов.',
    behavior: {
      rating: 500,
      style: 'balanced',
      randomMoveChance: 0.30,
      blunderChance: 0.28,
    },
    speeches: {
      start: 'Тренер сказал сначала выводить коней и слонов. Попробуем!',
      capture: [
        'Ой, я выиграл фигуру! Как на занятии вчера!',
        'Ура, этот ход точно удался!',
      ],
      check: [
        'Смотри, я объявил шах!',
        'А теперь моему ферзю или слону нравится твой король — шах!',
      ],
      playerMistake: [
        'Кажется, ты забыл защитить фигуру…',
        'О! Я знаю, как это побить!',
      ],
      win: 'Ура! Я расскажу тренеру про эту победу!',
      loss: 'Ты очень здорово играешь! Научишь меня этому приёму?',
      draw: 'Пат или ничья — всё равно крутая партия!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#293927',
      bgTo: '#192418',
      skinColor: '#F6CFB4',
      hairStyle: 'fluffy',
      hairColor: '#7C4A26',
      outfit: 'sweater',
      outfitColor: '#2563EB',
      outfitAccent: '#F8FAFC',
      emotion: 'smile',
      freckles: true,
    },
  },
  {
    id: 'chess-klara',
    name: 'Клара Гамбит',
    category: 'chess_stars',
    rating: 950,
    stockfishLevel: 5,
    style: 'aggressive',
    description: 'Обожает старинные гамбиты и открытые вертикали для ладей.',
    behavior: {
      rating: 950,
      style: 'aggressive',
      randomMoveChance: 0.12,
      blunderChance: 0.18,
    },
    speeches: {
      start: 'Жизнь слишком коротка для скучных позиций — вперёд в гамбит!',
      capture: [
        'Пешка — ничто, инициатива — всё! Берём!',
        'Открываем линии для тяжёлых фигур!',
      ],
      check: [
        'Классический шах на связке темпов!',
        'Твой король застрял в центре — шах!',
      ],
      playerMistake: [
        'Нельзя так отставать в развитии против гамбита!',
        'Темп потерян — расплата будет быстрой!',
      ],
      win: 'Романтический стиль снова торжествует!',
      loss: 'Ты спокойно отбил весь штурм. Очень хладнокровно!',
      draw: 'Бурный гамбит завершился вечным миром!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#332C28',
      bgTo: '#1F1A18',
      skinColor: '#F1C6A8',
      hairStyle: 'bob',
      hairColor: '#B45309',
      outfit: 'jacket',
      outfitColor: '#7C2D12',
      outfitAccent: '#FBBF24',
      emotion: 'smirk',
    },
  },
  {
    id: 'chess-arthur',
    name: 'Артур Классик',
    category: 'chess_stars',
    rating: 1350,
    stockfishLevel: 8,
    style: 'defensive',
    description: 'Верный последователь позиционной школы. Строит прочную пешечную цепь.',
    behavior: {
      rating: 1350,
      style: 'defensive',
      randomMoveChance: 0.03,
      blunderChance: 0.10,
    },
    speeches: {
      start: 'Порядок, развитие и контроль центра. Желаю достойной партии.',
      capture: [
        'Выгодное упрощение позиции в мою пользу.',
        'Материал возвращается с процентами.',
      ],
      check: [
        'Точный профилактический шах.',
        'Король вынужден потерять рокировку или темп — шах.',
      ],
      playerMistake: [
        'Поспешный ход ослабил твои поля.',
        'Нарушение позиционных принципов редко проходит бесследно.',
      ],
      win: 'Гармоничная структура фигур принесла закономерный успех.',
      loss: 'Блестяще разыграно! Даже классическая защита не выдержала.',
      draw: 'Техничная и справедливая ничья.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#23313D',
      bgTo: '#151E26',
      skinColor: '#EAD0B9',
      hairStyle: 'parted',
      hairColor: '#334155',
      glasses: 'square',
      outfit: 'suit',
      outfitColor: '#334155',
      outfitAccent: '#38BDF8',
      emotion: 'focused',
    },
  },
  {
    id: 'chess-mira',
    name: 'Мира Эндшпиль',
    category: 'chess_stars',
    rating: 1750,
    stockfishLevel: 11,
    style: 'defensive',
    description: 'Прекрасно разыгрывает ладейные и пешечные окончания, превращая микроперевес в победу.',
    unlockAfterBotId: 'chess-arthur',
    behavior: {
      rating: 1750,
      style: 'defensive',
      randomMoveChance: 0,
      blunderChance: 0.03,
    },
    speeches: {
      start: 'Посмотрим, кто лучше считает окончания. Начинаем!',
      capture: [
        'Упрощаю доску — это играет на мою руку.',
        'Каждая снятая фигура приближает мой любимый эндшпиль.',
      ],
      check: [
        'Вынуждаю короля отойти от ключевых полей — шах.',
        'Активный шах, и линия остаётся за мной.',
      ],
      playerMistake: [
        'Такое ослабление пешек скажется через десять ходов.',
        'Осторожнее с разменами — этот эндшпиль уже хуже для тебя.',
      ],
      win: 'Проходная пешка дошла до цели. Победа!',
      loss: 'Ты переиграл меня именно в технике. Мои поздравления!',
      draw: 'Точная защита с обеих сторон — законная ничья.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#2D342E',
      bgTo: '#1B201C',
      skinColor: '#F3D2BD',
      hairStyle: 'long',
      hairColor: '#1E293B',
      glasses: 'round',
      outfit: 'turtleneck',
      outfitColor: '#475569',
      outfitAccent: '#81B64C',
      emotion: 'smile',
      earring: true,
    },
  },
  {
    id: 'chess-otto',
    name: 'Маэстро Отто',
    category: 'chess_stars',
    rating: 2300,
    stockfishLevel: 16,
    style: 'knight_lover',
    description: 'Опытный гроссмейстер. Превращает свои фигуры в единый слаженный механизм.',
    unlockAfterBotId: 'chess-mira',
    behavior: {
      rating: 2300,
      style: 'knight_lover',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Я сыграл тысячи партий, но каждая новая до сих пор интригует.',
      capture: [
        'Тонкий манёвр конём — и пешка или фигура падает.',
        'Забираю ключевого защитника твоего фланга.',
      ],
      check: [
        'Старая школа всегда находит уязвимость — шах.',
        'Королю тесно даже на закрытой доске — шах.',
      ],
      playerMistake: [
        'Любопытный выбор, но объективно это уступка позиции.',
        'Мой опытный глаз сразу зацепился за эту слабость.',
      ],
      win: 'Опыт и терпение вновь взяли верх.',
      loss: 'Изумительно! Настоящая гроссмейстерская игра с твоей стороны!',
      draw: 'Почтенная ничья, достойная турнирной таблицы.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#2F2E2A',
      bgTo: '#1C1B18',
      skinColor: '#E5BEA3',
      hairStyle: 'parted',
      hairColor: '#CBD5E1',
      facialHair: 'mustache',
      glasses: 'round',
      outfit: 'suit',
      outfitColor: '#1E293B',
      outfitAccent: '#A855F7',
      emotion: 'focused',
    },
  },
  {
    id: 'chess-zenith',
    name: 'Магистр Зенит',
    category: 'chess_stars',
    rating: 2800,
    stockfishLevel: 20,
    style: 'tactical',
    description: 'Абсолютный предел силы. Видит глубокие варианты, тактику и эндшпиль до мата.',
    unlockAfterBotId: 'chess-otto',
    behavior: {
      rating: 2800,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Вершина перед тобой. Покажи всё, на что способен.',
      capture: [
        'Точность сто процентов. Фигура взята без компенсации.',
        'Неотвратимое материальное преимущество.',
      ],
      check: [
        'Каждый ход — к неизбежной развязке. Шах.',
        'Линии просчитаны до конца — шах.',
      ],
      playerMistake: [
        'С этого мгновения позиция объективно проиграна.',
        'Небольшая неточность — этого достаточно.',
      ],
      win: 'Математическая точность. Партия завершена.',
      loss: 'Невероятно… Ты покорил рейтинг 2800! Абсолютный триумф!',
      draw: 'Выстоять против Магистра Зенита на равных — легендарный результат!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#173322',
      bgTo: '#0D1E13',
      skinColor: '#EAD0BA',
      hairStyle: 'spiky',
      hairColor: '#0F172A',
      headwear: 'crown',
      headwearColor: '#FBBF24',
      outfit: 'suit',
      outfitColor: '#0F172A',
      outfitAccent: '#81B64C',
      emotion: 'focused',
    },
  },

  // =========================================================================
  // 4. ЗНАМЕНИТОСТИ (6)
  // =========================================================================
  {
    id: 'celeb-bobby',
    name: 'Бобби Смех',
    category: 'celebrities',
    rating: 450,
    stockfishLevel: 2,
    style: 'early_queen',
    description: 'Стендап-комик в яркой рубашке. Шутит чаще, чем смотрит на висящие фигуры.',
    behavior: {
      rating: 450,
      style: 'early_queen',
      randomMoveChance: 0.34,
      blunderChance: 0.30,
    },
    speeches: {
      start: 'Готов посмеяться? Мой ферзь уже заказал столик в центре!',
      capture: [
        'Ха! Вот это шутка — фигура просто исчезла!',
        'Забираю как аплодисменты зала!',
      ],
      check: [
        'Тук-тук! Кто там? Это шах!',
        'Сюрприз для твоего короля!',
      ],
      playerMistake: [
        'Ой, надеюсь, это была домашняя заготовка… а не зевок!',
        'Публика ахнула! Можно я это заберу?',
      ],
      win: 'Занавес! Всем спасибо, все свободны!',
      loss: 'Ладно, смеяться буду позже — ты победил по делу!',
      draw: 'Ничья — лучший финал комедии!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3B2F23',
      bgTo: '#241B14',
      skinColor: '#F0C09E',
      hairStyle: 'curly',
      hairColor: '#5C3A21',
      facialHair: 'goatee',
      outfit: 'jacket',
      outfitColor: '#0D9488',
      outfitAccent: '#FDE68A',
      emotion: 'grin',
    },
  },
  {
    id: 'celeb-emma',
    name: 'Эмма Софит',
    category: 'celebrities',
    rating: 850,
    stockfishLevel: 4,
    style: 'balanced',
    description: 'Звезда большого экрана. Играет в перерывах между съёмками стильно и уверенно.',
    behavior: {
      rating: 850,
      style: 'balanced',
      randomMoveChance: 0.14,
      blunderChance: 0.20,
    },
    speeches: {
      start: 'Камера, мотор, е2-е4! Сыграем красивую сцену!',
      capture: [
        'Удачный дубль! Фигура выходит из кадра!',
        'Блистательно! Следующая реплика за тобой.',
      ],
      check: [
        'Весь свет софитов на твоего короля — шах!',
        'Драматичный поворот сюжета: шах!',
      ],
      playerMistake: [
        'Ой, кажется, здесь актёр забыл сценарий…',
        'Такой промах даже монтаж не скроет!',
      ],
      win: 'Финальные титры в мою пользу! Отличный фильм!',
      loss: 'Овации тебе! Главная роль в этой партии точно твоя!',
      draw: 'Открытый финал — идеальная ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3D2736',
      bgTo: '#241620',
      skinColor: '#F6D3BC',
      hairStyle: 'bob',
      hairColor: '#FDE047',
      glasses: 'none',
      outfit: 'turtleneck',
      outfitColor: '#BE185D',
      outfitAccent: '#FBCFE8',
      emotion: 'wink',
      earring: true,
    },
  },
  {
    id: 'celeb-ray',
    name: 'Агент Рэй',
    category: 'celebrities',
    rating: 1250,
    stockfishLevel: 7,
    style: 'defensive',
    description: 'Звезда шпионских фильмов в строгих очках. Никогда не раскрывает замысел раньше срока.',
    behavior: {
      rating: 1250,
      style: 'defensive',
      randomMoveChance: 0.04,
      blunderChance: 0.12,
    },
    speeches: {
      start: 'Миссия начинается. Мои планы под грифом секретно.',
      capture: [
        'Цель устранена тихо и без следов.',
        'Маленькая потеря в рядах противника.',
      ],
      check: [
        'Твоё прикрытие раскрыто — шах.',
        'Тёмные очки не мешают видеть короля — шах.',
      ],
      playerMistake: [
        'Разведка докладывает: в твоей обороне брешь.',
        'Классическая ошибка под давлением.',
      ],
      win: 'Миссия выполнена безупречно.',
      loss: 'Ты перехитрил даже секретного агента. Впечатляет.',
      draw: 'Перемирие без победителя — до следующего задания.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#222B36',
      bgTo: '#141920',
      skinColor: '#9D6B4F',
      hairStyle: 'bald',
      hairColor: '#1E1E1E',
      glasses: 'sunglasses',
      facialHair: 'stubble',
      outfit: 'suit',
      outfitColor: '#1E293B',
      outfitAccent: '#94A3B8',
      emotion: 'smirk',
    },
  },
  {
    id: 'celeb-loran',
    name: 'Шеф Лоран',
    category: 'celebrities',
    rating: 1650,
    stockfishLevel: 10,
    style: 'tactical',
    description: 'Ведущий кулинарных шоу. Смешивает неожиданные жертвы как редкие специи.',
    unlockAfterBotId: 'celeb-ray',
    behavior: {
      rating: 1650,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0.04,
    },
    speeches: {
      start: 'Сегодня в меню: острая атака на королевский фланг!',
      capture: [
        'Ммм, великолепный ингредиент для победы!',
        'Острый выпад — и блюдо подано!',
      ],
      check: [
        'Осторожно, сковородка раскалена — шах!',
        'Финальный штрих шефа — шах!',
      ],
      playerMistake: [
        'Пересолил позицию! Я вижу тактический просчёт.',
        'Слишком сырой ход, нужно было подумать ещё минуту.',
      ],
      win: 'Пять звёзд за эту партию! Бон аппети!',
      loss: 'Браво! Ты переготовил самого шеф-повара!',
      draw: 'Идеальный баланс вкусов — ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3B2D26',
      bgTo: '#241A16',
      skinColor: '#EDC0A0',
      hairStyle: 'pompadour',
      hairColor: '#4B5563',
      facialHair: 'mustache',
      glasses: 'round',
      outfit: 'sweater',
      outfitColor: '#F3F4F6',
      outfitAccent: '#DC2626',
      emotion: 'smile',
    },
  },
  {
    id: 'celeb-aurora',
    name: 'Леди Аврора',
    category: 'celebrities',
    rating: 2050,
    stockfishLevel: 14,
    style: 'aggressive',
    description: 'Звезда подиумов и глянца. Любит эффектные, смелые комбинации без компромиссов.',
    unlockAfterBotId: 'celeb-loran',
    behavior: {
      rating: 2050,
      style: 'aggressive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Стиль в каждом ходе. Готовься к стремительной атаке!',
      capture: [
        'Безупречный жест — и фигура исчезает с доски.',
        'В этом сезоне модно забирать материал!',
      ],
      check: [
        'Ослепительный шах по главной диагонали!',
        'Королю пора менять позицию — шах!',
      ],
      playerMistake: [
        'Совсем не элегантный ход… Я сразу это накажу.',
        'Такая ошибка портит всю композицию!',
      ],
      win: 'Великолепный триумф! Просто идеально.',
      loss: 'У тебя безупречный вкус к победам. Снимаю шляпу!',
      draw: 'Грациозная ничья достойных соперников.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3D2235',
      bgTo: '#251420',
      skinColor: '#8D583B',
      hairStyle: 'braids',
      hairColor: '#18181B',
      glasses: 'none',
      outfit: 'jacket',
      outfitColor: '#DB2777',
      outfitAccent: '#FDE047',
      emotion: 'smirk',
      earring: true,
    },
  },
  {
    id: 'celeb-kasim',
    name: 'Визирь Касим',
    category: 'celebrities',
    rating: 2500,
    stockfishLevel: 18,
    style: 'defensive',
    description: 'Легендарный иллюзионист и телеведущий в тюрбане. Расставляет незаметные капканы.',
    unlockAfterBotId: 'celeb-aurora',
    behavior: {
      rating: 2500,
      style: 'defensive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Следи за руками и за доской — иллюзия только начинается.',
      capture: [
        'Раз, два… и твоей фигуры больше нет на месте!',
        'Магия позиционного расчёта.',
      ],
      check: [
        'Из глубины тёмных полей появляется шах.',
        'Капкан захлопнулся — шах твоему королю!',
      ],
      playerMistake: [
        'Ты попал ровно туда, куда я вёл тебя пять ходов.',
        'Маленькая трещина в защите — остальное дело техники.',
      ],
      win: 'Секрет фокуса прост: нужно видеть глубже соперника.',
      loss: 'Истинное мастерство! Мои иллюзии перед тобой бессильны!',
      draw: 'Два мастера разошлись миром.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#452822',
      bgTo: '#291713',
      skinColor: '#B57B56',
      hairStyle: 'parted',
      hairColor: '#1E1B18',
      facialHair: 'mustache',
      headwear: 'turban',
      headwearColor: '#F8FAFC',
      outfit: 'suit',
      outfitColor: '#7F1D1D',
      outfitAccent: '#FBBF24',
      emotion: 'focused',
    },
  },

  // =========================================================================
  // 5. СПОРТСМЕНЫ (6)
  // =========================================================================
  {
    id: 'athlete-kevin',
    name: 'Кевин Форвард',
    category: 'athletes',
    rating: 550,
    stockfishLevel: 3,
    style: 'aggressive',
    description: 'Нападающий в салатовой форме. Всегда играет в высокий прессинг и идёт в атаку.',
    behavior: {
      rating: 550,
      style: 'aggressive',
      randomMoveChance: 0.28,
      blunderChance: 0.26,
    },
    speeches: {
      start: 'Свисток дан — бежим вперёд забивать голы!',
      capture: [
        'ГОЛ! Отличный перехват в центре поля!',
        'Отобрал мяч и фигуру в придачу!',
      ],
      check: [
        'Удар в створ ворот — шах!',
        'Прямой выход к твоему королю — шах!',
      ],
      playerMistake: [
        'Офсайд! Защита провалилась, я бегу вперёд!',
        'Свободная зона на фланге — забираю!',
      ],
      win: 'Победа по счёту! Команда ликует!',
      loss: 'Мощный камбэк с твоей стороны! Достойный матч!',
      draw: 'Ничья 1:1 — ждём реванша!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#1D3E31',
      bgTo: '#12261E',
      skinColor: '#E5B492',
      hairStyle: 'spiky',
      hairColor: '#4B3621',
      outfit: 'jersey',
      outfitColor: '#10B981',
      outfitAccent: '#ECFDF5',
      emotion: 'focused',
    },
  },
  {
    id: 'athlete-maya',
    name: 'Майя Корт',
    category: 'athletes',
    rating: 900,
    stockfishLevel: 5,
    style: 'balanced',
    description: 'Чемпионка корта. Возвращает каждый выпад точным ответом по диагонали.',
    behavior: {
      rating: 900,
      style: 'balanced',
      randomMoveChance: 0.12,
      blunderChance: 0.18,
    },
    speeches: {
      start: 'Моя подача! Готовься к длинному розыгрышу.',
      capture: [
        'Точный удар навылет — фигура взята!',
        'Эйс! Невозможно отбить такой ход!',
      ],
      check: [
        'Мяч летит в угол — шах!',
        'Брейк-пойнт прямо на твоего короля!',
      ],
      playerMistake: [
        'Аут! Попала в линию, а ты ошибся с ответом!',
        'Открытый корт — самое время атаковать!',
      ],
      win: 'Гейм, сет и матч за Майей!',
      loss: 'Твоя подача оказалась неберущейся. Поздравляю!',
      draw: 'Тай-брейк завершился равным счётом!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#233A42',
      bgTo: '#152429',
      skinColor: '#8B593E',
      hairStyle: 'braids',
      hairColor: '#2B1F1A',
      headwear: 'headband',
      headwearColor: '#F8FAFC',
      outfit: 'jersey',
      outfitColor: '#0EA5E9',
      outfitAccent: '#F8FAFC',
      emotion: 'grin',
    },
  },
  {
    id: 'athlete-tyrone',
    name: 'Тайрон Данк',
    category: 'athletes',
    rating: 1300,
    stockfishLevel: 8,
    style: 'knight_lover',
    description: 'Высоко прыгающий баскетболист. Знает, как перепрыгнуть любой заслон конём.',
    behavior: {
      rating: 1300,
      style: 'knight_lover',
      randomMoveChance: 0.04,
      blunderChance: 0.10,
    },
    speeches: {
      start: 'Время выходить на паркет! Смотри, как высоко прыгают мои кони!',
      capture: [
        'Слэм-данк прямо сверху! Фигура моя!',
        'Блок-шот и быстрый отрыв!',
      ],
      check: [
        'Трёхочковый под сирену — шах!',
        'Прыжок коня через защиту — шах!',
      ],
      playerMistake: [
        'Фол в нападении! Получаю свободное пространство!',
        'Оставил кольцо пустым — я забиваю!',
      ],
      win: 'Сирена звучит — победа нашей команды!',
      loss: 'Крутой дриблинг! Ты прошёл всю мою защиту!',
      draw: 'Без овертайма — честная ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#262C47',
      bgTo: '#171B2C',
      skinColor: '#693E27',
      hairStyle: 'bald',
      hairColor: '#111827',
      facialHair: 'beard',
      outfit: 'jersey',
      outfitColor: '#1D4ED8',
      outfitAccent: '#EF4444',
      emotion: 'grin',
    },
  },
  {
    id: 'athlete-niko',
    name: 'Нико Ринг',
    category: 'athletes',
    rating: 1700,
    stockfishLevel: 11,
    style: 'aggressive',
    description: 'Мастер ринга. Держит крепкий блок, но постоянно ищет нокаутирующий контрудар.',
    unlockAfterBotId: 'athlete-tyrone',
    behavior: {
      rating: 1700,
      style: 'aggressive',
      randomMoveChance: 0,
      blunderChance: 0.03,
    },
    speeches: {
      start: 'Гонг прозвучал. Держи перчатки высоко — я атакующий боец.',
      capture: [
        'Точный хук! Минус одна фигура в твоём углу!',
        'Пробил блок! Идём дальше!',
      ],
      check: [
        'Прямой удар по центру — шах!',
        'Твой король у канатов — шах!',
      ],
      playerMistake: [
        'Опустил защиту на секунду — я тут как тут!',
        'В ринге за такую ошибку сразу расплачиваются.',
      ],
      win: 'Судья останавливает бой — чистая победа!',
      loss: 'Крепкий удар! Ты честно выиграл этот поединок!',
      draw: 'Двенадцать раундов позади — боевая ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#452424',
      bgTo: '#291515',
      skinColor: '#DCAA86',
      hairStyle: 'pompadour',
      hairColor: '#27201C',
      facialHair: 'goatee',
      outfit: 'jersey',
      outfitColor: '#DC2626',
      outfitAccent: '#F8FAFC',
      emotion: 'focused',
    },
  },
  {
    id: 'athlete-sven',
    name: 'Свен Лёд',
    category: 'athletes',
    rating: 2100,
    stockfishLevel: 14,
    style: 'defensive',
    description: 'Капитан северной команды. Обороняет королевский фланг как ворота в финале.',
    unlockAfterBotId: 'athlete-niko',
    behavior: {
      rating: 2100,
      style: 'defensive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Лёд залит, защита построена. Попробуй забросить!',
      capture: [
        'Надёжный отбор у синей линии.',
        'Чистая контратака — бросок в пустые ворота!',
      ],
      check: [
        'Щелчок с дальней дистанции — шах!',
        'Мощный проход к воротам — шах!',
      ],
      playerMistake: [
        'Удаление за нарушение — играю в большинстве.',
        'Моя защита такую ошибку не пропустит.',
      ],
      win: 'Матч на ноль! Кубок остаётся на льду!',
      loss: 'Настоящий мастер! Прошёл самую плотную оборону.',
      draw: 'Серия буллитов не выявила победителя — ничья.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#22333D',
      bgTo: '#141F26',
      skinColor: '#F3CDB3',
      hairStyle: 'parted',
      hairColor: '#E2BA6A',
      facialHair: 'beard',
      outfit: 'jacket',
      outfitColor: '#0369A1',
      outfitAccent: '#E0F2FE',
      emotion: 'smile',
    },
  },
  {
    id: 'athlete-eliot',
    name: 'Элиот Спринт',
    category: 'athletes',
    rating: 2550,
    stockfishLevel: 18,
    style: 'tactical',
    description: 'Рекордсмен трека. Считает форсированные варианты быстрее фотофиниша.',
    unlockAfterBotId: 'athlete-sven',
    behavior: {
      rating: 2550,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'На старт, внимание… Посмотрим, выдержишь ли ты этот темп.',
      capture: [
        'Рывок на последнем вираже — материал взят.',
        'Точность до тысячной доли секунды!',
      ],
      check: [
        'Финишная прямая уже близко — шах!',
        'Рекордный рывок по открытой линии — шах.',
      ],
      playerMistake: [
        'Фальстарт позиции! Отставание уже критическое.',
        'Сбавил темп — теперь догнать будет непросто.',
      ],
      win: 'Золотая медаль и новый рекорд доски!',
      loss: 'Ты обогнал даже олимпийского спринтера! Невероятно!',
      draw: 'Фотофиниш! Абсолютно равный результат.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#263829',
      bgTo: '#162218',
      skinColor: '#7B4A31',
      hairStyle: 'fluffy',
      hairColor: '#111827',
      glasses: 'visor',
      outfit: 'jersey',
      outfitColor: '#15803D',
      outfitAccent: '#FACC15',
      emotion: 'focused',
    },
  },

  // =========================================================================
  // 6. МУЗЫКАНТЫ (6)
  // =========================================================================
  {
    id: 'musician-teo',
    name: 'Тео Акустик',
    category: 'musicians',
    rating: 600,
    stockfishLevel: 3,
    style: 'balanced',
    description: 'Душевный гитарист в тёплой шапке. Настраивает игру на спокойный, мелодичный лад.',
    behavior: {
      rating: 600,
      style: 'balanced',
      randomMoveChance: 0.25,
      blunderChance: 0.25,
    },
    speeches: {
      start: 'Струны настроены! Сыграем уютную партию под тихий аккорд.',
      capture: [
        'Красивая нота — фигура переходит в мой аккорд!',
        'Мягко и по ритму — забираю!',
      ],
      check: [
        'Звонкий аккорд по твоему королю — шах!',
        'Небольшая пауза в песне: держи шах!',
      ],
      playerMistake: [
        'Ой, струна немного фальшивит на этом ходу…',
        'Кажется, выпал из такта! Я воспользуюсь этим.',
      ],
      win: 'Песня допета на мажорной ноте! Спасибо за дуэт!',
      loss: 'Вот это соло! Твоя мелодия сегодня звучала сильнее!',
      draw: 'Гармоничный дуэт — красивая ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#3A3124',
      bgTo: '#231D15',
      skinColor: '#EBC2A4',
      hairStyle: 'long',
      hairColor: '#6B4226',
      facialHair: 'stubble',
      headwear: 'beanie',
      headwearColor: '#D97706',
      outfit: 'sweater',
      outfitColor: '#374151',
      outfitAccent: '#F59E0B',
      emotion: 'smile',
    },
  },
  {
    id: 'musician-nora',
    name: 'Нора Винил',
    category: 'musicians',
    rating: 1000,
    stockfishLevel: 6,
    style: 'early_queen',
    description: 'Инди-исполнительница в круглых очках. Выводит ферзя рано и задаёт смелый мотив.',
    behavior: {
      rating: 1000,
      style: 'early_queen',
      randomMoveChance: 0.08,
      blunderChance: 0.16,
    },
    speeches: {
      start: 'Пластинка закрутилась! Мой ферзь открывает первый трек.',
      capture: [
        'Прямо в припев! Забираю фигуру в такт!',
        'Редкий сэмпл в коллекцию!',
      ],
      check: [
        'Громкий бэк-вокал королю — шах!',
        'Игла попала на острую дорожку — шах!',
      ],
      playerMistake: [
        'Хмм, этот ход звучит как опечатка на обложке!',
        'Заметила сбой ритма! Посмотрим, как выйдешь.',
      ],
      win: 'Альбом стал платиновым! Победа!',
      loss: 'Вау, настоящая импровизация! Браво тебе!',
      draw: 'Сторона А и сторона Б равны — ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#2C2A3E',
      bgTo: '#1B1926',
      skinColor: '#F6D7C2',
      hairStyle: 'long',
      hairColor: '#1E1B24',
      glasses: 'round',
      outfit: 'turtleneck',
      outfitColor: '#312E81',
      outfitAccent: '#A5B4FC',
      emotion: 'smirk',
    },
  },
  {
    id: 'musician-beat',
    name: 'Ди-джей Бит',
    category: 'musicians',
    rating: 1450,
    stockfishLevel: 9,
    style: 'knight_lover',
    description: 'Электронный продюсер в кепке и наушниках. Делает неожиданные переходы конями.',
    behavior: {
      rating: 1450,
      style: 'knight_lover',
      randomMoveChance: 0,
      blunderChance: 0.07,
    },
    speeches: {
      start: 'Дроп уже близко! Настраиваю коней на нужную частоту!',
      capture: [
        'БУМ! Вот и бас ударил по твоей фигуре!',
        'Смиксовал комбинацию — забираю!',
      ],
      check: [
        'Резкий скрэтч по диагонали — шах!',
        'Бит попал прямо в короля!',
      ],
      playerMistake: [
        'Слишком ранний брейк — ты открыл защиту!',
        'На пульте загорелся сигнал ошибки!',
      ],
      win: 'Весь зал танцует — чистый сет и победа!',
      loss: 'Крутой ремикс моей стратегии! Снимаю наушники!',
      draw: 'Треки свелись идеально ровно — ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#242A36',
      bgTo: '#151921',
      skinColor: '#EBC2A4',
      hairStyle: 'parted',
      hairColor: '#27272A',
      glasses: 'round',
      headwear: 'headphones',
      headwearColor: '#111827',
      outfit: 'hoodie',
      outfitColor: '#111827',
      outfitAccent: '#81B64C',
      emotion: 'focused',
    },
  },
  {
    id: 'musician-rocco',
    name: 'Рокко Драм',
    category: 'musicians',
    rating: 1850,
    stockfishLevel: 12,
    style: 'aggressive',
    description: 'Барабанщик рок-бэнда. Бьёт по центру так мощно, что доска дрожит от темпа.',
    unlockAfterBotId: 'musician-beat',
    behavior: {
      rating: 1850,
      style: 'aggressive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Раз, два, три, четыре — погнали в тяжёлую атаку!',
      capture: [
        'ТА-ДАМ! Тарелки гремят — фигура повержена!',
        'Сбиваю ритм защиты и забираю материал!',
      ],
      check: [
        'Дробь по королевскому флангу — шах!',
        'Соло на ударных прямо у твоего короля!',
      ],
      playerMistake: [
        'Пропустил долю! Я ускоряю атаку!',
        'В живом концерте такие промахи сразу слышны!',
      ],
      win: 'Би-ис! Бурные овации и победа!',
      loss: 'Мощный драйв! Переиграл даже мой ритм!',
      draw: 'Финал на одном дыхании — ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#342525',
      bgTo: '#201616',
      skinColor: '#E1B18F',
      hairStyle: 'long',
      hairColor: '#2C1E18',
      facialHair: 'goatee',
      outfit: 'jacket',
      outfitColor: '#1E3A8A',
      outfitAccent: '#93C5FD',
      emotion: 'smirk',
    },
  },
  {
    id: 'musician-alice',
    name: 'Сопрано Элис',
    category: 'musicians',
    rating: 2200,
    stockfishLevel: 15,
    style: 'defensive',
    description: 'Оперная солистка. Ведёт партию как идеальную арию без слабых полей.',
    unlockAfterBotId: 'musician-rocco',
    behavior: {
      rating: 2200,
      style: 'defensive',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Гармония прежде всего. Посмотрим, прозвучит ли твоя атака.',
      capture: [
        'Безупречная нота — лишняя фигура уходит со сцены.',
        'Чистая техника и ничего лишнего.',
      ],
      check: [
        'Высокое до по открытой линии — шах!',
        'Кульминация арии — шах королю.',
      ],
      playerMistake: [
        'Лёгкая диссонансная нота в твоём плане.',
        'Такое ослабление разрушит симметрию позиции.',
      ],
      win: 'Аплодисменты зала! Партия исполнена безукоризненно.',
      loss: 'Восхитительно! Настоящий шедевр с твоей стороны!',
      draw: 'Симметричный дуэт завершился ничьей.',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#32253E',
      bgTo: '#1E1626',
      skinColor: '#F3D1BD',
      hairStyle: 'bun',
      hairColor: '#7C2D12',
      outfit: 'turtleneck',
      outfitColor: '#581C87',
      outfitAccent: '#FDE047',
      emotion: 'smile',
      earring: true,
    },
  },
  {
    id: 'musician-maestro',
    name: 'Маэстро Квартет',
    category: 'musicians',
    rating: 2650,
    stockfishLevel: 19,
    style: 'tactical',
    description: 'Дирижёр большого оркестра. Каждая ладья, слон и конь звучат у него в унисон.',
    unlockAfterBotId: 'musician-alice',
    behavior: {
      rating: 2650,
      style: 'tactical',
      randomMoveChance: 0,
      blunderChance: 0,
    },
    speeches: {
      start: 'Палочка поднята. Оркестр фигур готов к сложнейшей симфонии.',
      capture: [
        'Скрипки и валторны сходятся в точке — фигура взята.',
        'Оркестровая атака не оставляет выбора.',
      ],
      check: [
        'Фортиссимо! Шах по центральной вертикали.',
        'Финальная часть концерта: шах.',
      ],
      playerMistake: [
        'Партитура нарушена — дальше музыка за мной.',
        'Маэстро замечает фальшь даже за три хода до последствий.',
      ],
      win: 'Симфония завершена грандиозным финалом.',
      loss: 'Потрясающая партитура! Ты дирижировал лучше меня!',
      draw: 'Высшее искусство с обеих сторон — ничья!',
    },
    avatar: {
      kind: 'character',
      bgFrom: '#233329',
      bgTo: '#141F18',
      skinColor: '#EAD0B9',
      hairStyle: 'fluffy',
      hairColor: '#E2E8F0',
      facialHair: 'mustache',
      glasses: 'square',
      outfit: 'suit',
      outfitColor: '#18181B',
      outfitAccent: '#F8FAFC',
      emotion: 'focused',
    },
  },
];

export const DEFAULT_BOT_ID = 'holiday-snowman';

const DEFEATED_BOTS_KEY = 'knightly_defeated_bots_v1';
const SELECTED_BOT_KEY = 'knightly_selected_bot_v1';

export function getBotById(id: string | null | undefined): BotProfile {
  if (!id) return BOTS[0];
  return BOTS.find((b) => b.id === id) ?? BOTS[0];
}

export function getBotsByCategory(category: BotCategoryId): BotProfile[] {
  return BOTS.filter((b) => b.category === category);
}

export function getRecommendedBotForRating(playerRating: number): BotProfile {
  let best = BOTS[0];
  let bestDiff = Infinity;
  for (const bot of BOTS) {
    const diff = Math.abs(bot.rating - (playerRating + 40));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = bot;
    }
  }
  return best;
}

export function loadSelectedBotId(): string {
  try {
    const raw = localStorage.getItem(SELECTED_BOT_KEY);
    if (raw && BOTS.some((b) => b.id === raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BOT_ID;
}

export function saveSelectedBotId(botId: string): void {
  try {
    localStorage.setItem(SELECTED_BOT_KEY, botId);
  } catch {
    // ignore storage errors
  }
}

export function loadDefeatedBotIds(): string[] {
  try {
    const raw = localStorage.getItem(DEFEATED_BOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function isBotUnlocked(bot: BotProfile, defeatedBotIds: readonly string[]): boolean {
  if (!bot.unlockAfterBotId) return true;
  return defeatedBotIds.includes(bot.unlockAfterBotId);
}

export function markBotDefeated(botId: string): {
  defeatedIds: string[];
  newlyUnlockedBot: BotProfile | null;
} {
  const prev = loadDefeatedBotIds();
  const already = prev.includes(botId);
  const next = already ? prev : [...prev, botId];
  if (!already) {
    try {
      localStorage.setItem(DEFEATED_BOTS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  const newlyUnlockedBot = already
    ? null
    : BOTS.find((b) => b.unlockAfterBotId === botId) ?? null;
  return { defeatedIds: next, newlyUnlockedBot };
}

export function getUnlockRequirementText(bot: BotProfile): string | null {
  if (!bot.unlockAfterBotId) return null;
  const req = BOTS.find((b) => b.id === bot.unlockAfterBotId);
  return req ? `Победите бота «${req.name}», чтобы открыть` : 'Победите предыдущего бота';
}

export function pickBotSpeechLine(
  bot: BotProfile,
  trigger: 'start' | 'capture' | 'check' | 'playerMistake' | 'win' | 'loss' | 'draw'
): string {
  const s = bot.speeches;
  if (trigger === 'start') return s.start;
  if (trigger === 'win') return s.win;
  if (trigger === 'loss') return s.loss;
  if (trigger === 'draw') return s.draw;
  const pool = s[trigger];
  if (!Array.isArray(pool) || pool.length === 0) return s.start;
  return pool[Math.floor(Math.random() * pool.length)];
}
