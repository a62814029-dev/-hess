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

export type BotAvatarVariant =
  // Праздничные
  | 'santa'
  | 'snow_maiden'
  | 'snowman'
  | 'yeti'
  | 'christmas_tree'
  | 'gingerbread'
  // Стримеры
  | 'streamer_headphones'
  | 'streamer_mic'
  | 'streamer_gamer'
  | 'streamer_vlogger'
  | 'streamer_night'
  | 'streamer_pink_hair'
  // Звёзды шахмат
  | 'chess_prodigy'
  | 'chess_gm'
  | 'chess_endgame_queen'
  | 'chess_attack_master'
  | 'chess_professor'
  | 'chess_blitz_champ'
  // Знаменитости
  | 'celeb_actor'
  | 'celeb_chef'
  | 'celeb_astronaut'
  | 'celeb_scientist'
  | 'celeb_artist'
  | 'celeb_designer'
  // Спортсмены
  | 'athlete_footballer'
  | 'athlete_basketballer'
  | 'athlete_boxer'
  | 'athlete_tennis'
  | 'athlete_swimmer'
  | 'athlete_runner'
  // Музыканты
  | 'musician_rapper'
  | 'musician_guitarist'
  | 'musician_dj'
  | 'musician_pianist'
  | 'musician_drummer'
  | 'musician_singer';

export interface BotAvatarConfig {
  variant: BotAvatarVariant;
  bgFrom: string;
  bgTo: string;
  accent: string;
}

export interface BotBehaviorConfig {
  rating: number;
  style: BotStyleId;
  /** Probability [0..1] of playing a random/styled legal move instead of top Stockfish move */
  randomMoveChance: number;
  /** Probability [0..1] of choosing a noticeably weaker MultiPV candidate move */
  blunderChance: number;
}

export interface BotProfile {
  id: string;
  name: string;
  /** Clear archetype label shown prominently under the bot's name */
  role: string;
  category: BotCategoryId;
  rating: number;
  stockfishLevel: number;
  style: BotStyleId;
  /** One short sentence about playing style */
  stylePhrase: string;
  description: string;
  behavior: BotBehaviorConfig;
  speeches: BotSpeechSet;
  avatar: BotAvatarConfig;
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
  // 1. ПРАЗДНИЧНЫЕ (6): Дед Мороз, Снегурочка, Снеговик, Йети, Ёлка, Пряник
  // =========================================================================
  {
    id: 'holiday-santa',
    name: 'Мороз Иванович',
    role: 'Дед Мороз',
    category: 'holiday',
    rating: 400,
    stockfishLevel: 2,
    style: 'balanced',
    stylePhrase: 'Играет по-доброму, иногда дарит фигуры в центр.',
    description: 'Добрый зимний волшебник с красным мешком подарков и пушистой бородой.',
    behavior: { rating: 400, style: 'balanced', randomMoveChance: 0.36, blunderChance: 0.28 },
    speeches: {
      start: 'Хо-хо-хо! Загадывай желание и делай первый ход!',
      capture: [
        'Ой, попался подарочек в мой красный мешок!',
        'Хо-хо! Забираю фигуру под бой курантов!',
      ],
      check: [
        'Звенит бубенец — твоему королю шах!',
        'Держи морозный шах с самого севера!',
      ],
      playerMistake: [
        'Ой-ой, рановато такой подарок отдавать!',
        'Хо-хо, даже сквозь очки заметил ошибку!',
      ],
      win: 'Вот это праздник! Победа за Дедом Морозом!',
      loss: 'Молодец! Ты заслужил самый большой подарок!',
      draw: 'Праздничная ничья — всем по мандаринке!',
    },
    avatar: { variant: 'santa', bgFrom: '#D93838', bgTo: '#8E1D23', accent: '#FACC15' },
  },
  {
    id: 'holiday-snow-maiden',
    name: 'Вьюга',
    role: 'Снегурочка',
    category: 'holiday',
    rating: 750,
    stockfishLevel: 4,
    style: 'defensive',
    stylePhrase: 'Выстраивает спокойную и аккуратную защиту.',
    description: 'Улыбчивая Снегурочка в голубой шубке и кокошнике со снежинками.',
    behavior: { rating: 750, style: 'defensive', randomMoveChance: 0.18, blunderChance: 0.20 },
    speeches: {
      start: 'Пусть партия будет лёгкой, как первый снег!',
      capture: [
        'Тихо, как снежинка, опускается моя фигура!',
        'Ой, кажется, я красиво забрала!',
      ],
      check: [
        'Узорный морозный шах твоему королю!',
        'Слышишь звон льдинок? Это шах!',
      ],
      playerMistake: [
        'Осторожнее на льду, тут легко поскользнуться!',
        'Кажется, эта фигура осталась без прикрытия.',
      ],
      win: 'Ура! Зимняя сказка закончилась моей победой!',
      loss: 'Какая тёплая и сильная игра! Браво!',
      draw: 'Мирная зимняя ничья — красота!',
    },
    avatar: { variant: 'snow_maiden', bgFrom: '#38BDF8', bgTo: '#0369A1', accent: '#E0F2FE' },
  },
  {
    id: 'holiday-snowman',
    name: 'Снежок',
    role: 'Снеговик',
    category: 'holiday',
    rating: 300,
    stockfishLevel: 1,
    style: 'early_queen',
    stylePhrase: 'Любит сразу выводить ферзя погулять на мороз.',
    description: 'Весёлый снеговик с носом-морковкой, ведром и красным шарфом.',
    behavior: { rating: 300, style: 'early_queen', randomMoveChance: 0.44, blunderChance: 0.34 },
    speeches: {
      start: 'Брр, какая свежая позиция! Бегу ферзём вперёд!',
      capture: [
        'Ой, слепил твою фигуру в снежок!',
        'Хрум! Морковка точно указала цель!',
      ],
      check: [
        'Осторожно, летит снежный шах!',
        'Метель дошла до короля — шах!',
      ],
      playerMistake: [
        'Ого, эта фигура будто подтаяла…',
        'Я хоть и из снега, но такой подарок увидел!',
      ],
      win: 'Ура! Снежный ком принёс победу!',
      loss: 'Я растаял от твоей атаки! Классная партия!',
      draw: 'Ничья — настоящая зимняя дружба!',
    },
    avatar: { variant: 'snowman', bgFrom: '#60A5FA', bgTo: '#1E40AF', accent: '#F97316' },
  },
  {
    id: 'holiday-yeti',
    name: 'Буран',
    role: 'Йети',
    category: 'holiday',
    rating: 1050,
    stockfishLevel: 5,
    style: 'aggressive',
    stylePhrase: 'Давит силой и часто идёт в лобовую атаку.',
    description: 'Мохнатый снежный великан с весёлым оскалом и сосулькой в лапе.',
    behavior: { rating: 1050, style: 'aggressive', randomMoveChance: 0.08, blunderChance: 0.16 },
    speeches: {
      start: 'Р-р-р! Гигант в деле — держи центр крепче!',
      capture: [
        'Бах! Одним взмахом лапы стало меньше фигур!',
        'Трофей уходит в снежную пещеру!',
      ],
      check: [
        'Громкий шах с вершины ледника!',
        'Прячь короля в сугроб — шах!',
      ],
      playerMistake: [
        'Ха! Великан не пропустит такой зевок!',
        'Даже сквозь пургу видно твою ошибку!',
      ],
      win: 'Мощный рев победы над горами!',
      loss: 'Ух, крепкий соперник! Ты сильнее бури.',
      draw: 'Никто не отступил — боевая ничья!',
    },
    avatar: { variant: 'yeti', bgFrom: '#22D3EE', bgTo: '#0E7490', accent: '#FFFFFF' },
  },
  {
    id: 'holiday-tree',
    name: 'Хвоя',
    role: 'Ёлка',
    category: 'holiday',
    rating: 1400,
    stockfishLevel: 8,
    style: 'defensive',
    stylePhrase: 'Колючая оборона — пробить её не так просто.',
    description: 'Нарядная новогодняя ёлка со звездой на макушке и яркими шарами.',
    behavior: { rating: 1400, style: 'defensive', randomMoveChance: 0.02, blunderChance: 0.08 },
    speeches: {
      start: 'Гирлянды горят, ветки расправлены. Попробуй пробить!',
      capture: [
        'Ещё одна игрушка украсит мою ветку!',
        'Зацепил за иголку — фигура моя!',
      ],
      check: [
        'Звезда зажглась — тебе шах!',
        'Осторожно, иголки острые — шах королю!',
      ],
      playerMistake: [
        'Неудачный ход — одна лампочка погасла.',
        'Я сразу заметила слабое поле!',
      ],
      win: 'Хвойная крепость выстояла и победила!',
      loss: 'Твоя атака прошла сквозь все иголки. Браво!',
      draw: 'Мир и уют под зелёными ветвями!',
    },
    avatar: { variant: 'christmas_tree', bgFrom: '#22C55E', bgTo: '#14532D', accent: '#FACC15' },
  },
  {
    id: 'holiday-gingerbread',
    name: 'Имбирь',
    role: 'Пряник',
    category: 'holiday',
    rating: 1850,
    stockfishLevel: 12,
    style: 'tactical',
    stylePhrase: 'Хитрый тактик: кажется сладким, но бьёт точно.',
    description: 'Румяный пряничный человечек с глазурью, красной бабочкой и леденцом.',
    behavior: { rating: 1850, style: 'tactical', randomMoveChance: 0, blunderChance: 0.02 },
    speeches: {
      start: 'Меня не так легко раскусить! Проверим тактику.',
      capture: [
        'Рецепт прост: связка — и фигура исчезает!',
        'Сладкий размен в мою пользу!',
      ],
      check: [
        'Горячий шах прямо из печи!',
        'Королю пора искать укрытие — шах!',
      ],
      playerMistake: [
        'Трещина в глазури! Это дорого обойдётся.',
        'На вкус как ошибка — перехватываю инициативу!',
      ],
      win: 'Идеально пропечённая победа!',
      loss: 'Снимаю бабочку — блестящая партия!',
      draw: 'Тёплая и честная ничья!',
    },
    avatar: { variant: 'gingerbread', bgFrom: '#F59E0B', bgTo: '#92400E', accent: '#EF4444' },
  },

  // =========================================================================
  // 2. СТРИМЕРЫ (6): в наушниках, с микрофоном, геймер, влогер с камерой,
  //    ночной стример, девушка с розовыми волосами
  // =========================================================================
  {
    id: 'streamer-headphones',
    name: 'Макс Эфир',
    role: 'В наушниках',
    category: 'streamers',
    rating: 450,
    stockfishLevel: 2,
    style: 'early_queen',
    stylePhrase: 'Бодро атакует с первых ходов и любит риск.',
    description: 'Ведущий ярких трансляций в огромных зелёных наушниках.',
    behavior: { rating: 450, style: 'early_queen', randomMoveChance: 0.34, blunderChance: 0.28 },
    speeches: {
      start: 'Всем привет в чате! Звук на максимум — погнали!',
      capture: [
        'Чат, вы видели?! Забрали фигуру!',
        'Бац — и в копилку эфира!',
      ],
      check: [
        'Громкий шах в прямом эфире!',
        'Держи выпад прямо по центру!',
      ],
      playerMistake: [
        'Подожди… кажется, там фигура висит!',
        'Зрители уже жмут кнопку «ой»!',
      ],
      win: 'Есть победа на стриме! ГГ!',
      loss: 'Эх, переиграли! Респект и ГГ!',
      draw: 'Боевая ничья — чат доволен!',
    },
    avatar: { variant: 'streamer_headphones', bgFrom: '#10B981', bgTo: '#065F46', accent: '#A7F3D0' },
  },
  {
    id: 'streamer-mic',
    name: 'Денис Голос',
    role: 'С микрофоном',
    category: 'streamers',
    rating: 850,
    stockfishLevel: 4,
    style: 'balanced',
    stylePhrase: 'Комментирует каждый шаг и играет уверенно.',
    description: 'Подкастер и стример со студийным микрофоном на стойке.',
    behavior: { rating: 850, style: 'balanced', randomMoveChance: 0.14, blunderChance: 0.20 },
    speeches: {
      start: 'Раз-раз, проверка микрофона! Начинаем разбор.',
      capture: [
        'И это точный размен под аплодисменты!',
        'Вот так выглядит чистый захват поля.',
      ],
      check: [
        'А теперь главный вопрос выпуска: шах!',
        'Внимание в кадр — объявляю шах!',
      ],
      playerMistake: [
        'Вот это момент для нарезки…',
        'У меня есть ощущение, что ты поторопился.',
      ],
      win: 'Спасибо, что слушали эту победу!',
      loss: 'Вот это гость программы! Ты меня переиграл!',
      draw: 'Отличный выпуск — ничья!',
    },
    avatar: { variant: 'streamer_mic', bgFrom: '#3B82F6', bgTo: '#1E3A8A', accent: '#FBBF24' },
  },
  {
    id: 'streamer-gamer',
    name: 'Артём Квест',
    role: 'Геймер',
    category: 'streamers',
    rating: 1200,
    stockfishLevel: 6,
    style: 'knight_lover',
    stylePhrase: 'Обожает хитрые прыжки конями, как в аркадах.',
    description: 'Заядлый игрок с геймпадом и яркими неоновыми очками.',
    behavior: { rating: 1200, style: 'knight_lover', randomMoveChance: 0.05, blunderChance: 0.12 },
    speeches: {
      start: 'Геймпад заряжен, кони готовы прыгать! Старт!',
      capture: [
        'Комбо! Минус фигура соперника!',
        'Плюс очки в мой рекорд!',
      ],
      check: [
        'Критический удар — шах!',
        'Босс-раунд начался: держи шах!',
      ],
      playerMistake: [
        'Опа, мисклик? Забираю лут!',
        'Читерский подарок? Нет, просто тактика!',
      ],
      win: 'Уровень пройден! Новый рекорд!',
      loss: 'Гейм овер для меня! Крутая реакция!',
      draw: 'Рестарт раунда — ничья!',
    },
    avatar: { variant: 'streamer_gamer', bgFrom: '#6366F1', bgTo: '#312E81', accent: '#38BDF8' },
  },
  {
    id: 'streamer-vlogger',
    name: 'Соня Кадр',
    role: 'Влогер с камерой',
    category: 'streamers',
    rating: 1550,
    stockfishLevel: 9,
    style: 'tactical',
    stylePhrase: 'Ловит неожиданные тактические кадры в центре.',
    description: 'Путешественница и влогер с большой камерой наготове.',
    behavior: { rating: 1550, style: 'tactical', randomMoveChance: 0, blunderChance: 0.05 },
    speeches: {
      start: 'Снимаем новый влог про лучшую партию дня!',
      capture: [
        'Щёлк! Идеальный снимок взятия!',
        'Этот ход точно попадёт на обложку!',
      ],
      check: [
        'Фокус на короля — шах!',
        'Вспышка! Красивый промежуточный шах!',
      ],
      playerMistake: [
        'Ой, сейчас на монтаже будет красная стрелка…',
        'Я поймала эту ошибку в объектив!',
      ],
      win: 'Кадр дня мой — победа!',
      loss: 'Ух, ты снял отличный сюжет против меня!',
      draw: 'Прекрасный финал выпуска — ничья!',
    },
    avatar: { variant: 'streamer_vlogger', bgFrom: '#F59E0B', bgTo: '#B45309', accent: '#FEF3C7' },
  },
  {
    id: 'streamer-night',
    name: 'Фил Ночь',
    role: 'Ночной стример',
    category: 'streamers',
    rating: 1950,
    stockfishLevel: 13,
    style: 'defensive',
    stylePhrase: 'Спокойно ловит соперника на ошибках в поздней игре.',
    description: 'Загадочный стример в капюшоне на фоне неоновой луны.',
    behavior: { rating: 1950, style: 'defensive', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Полночь. Тишина. Идеальное время для шахмат.',
      capture: [
        'Спокойно и точно. Фигура уходит в тень.',
        'Ночью видно каждую незащищённую клетку.',
      ],
      check: [
        'Тихий, но опасный шах.',
        'Королю пора искать укрытие от неона — шах.',
      ],
      playerMistake: [
        'Усталость? Я дождался этой ошибки.',
        'В ночном блице так рисковать нельзя.',
      ],
      win: 'Ночная смена закрыта победой.',
      loss: 'Ты не спишь и считаешь блестяще! Браво.',
      draw: 'Равный бой до самого рассвета.',
    },
    avatar: { variant: 'streamer_night', bgFrom: '#334155', bgTo: '#0F172A', accent: '#A855F7' },
  },
  {
    id: 'streamer-pink-hair',
    name: 'Мия Неон',
    role: 'Стримерша с розовыми волосами',
    category: 'streamers',
    rating: 2350,
    stockfishLevel: 16,
    style: 'aggressive',
    stylePhrase: 'Молниеносная атака с первых секунд партии.',
    description: 'Яркая звезда эфиров с розовыми волосами и кошачьими наушниками.',
    behavior: { rating: 2350, style: 'aggressive', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Неон включён, темп бешеный — успевай защищаться!',
      capture: [
        'Хлоп! Линии вскрыты, забираю!',
        'Вот так надо играть на победу!',
      ],
      check: [
        'Яркий шах прямо по центру!',
        'Некуда прятаться — шах!',
      ],
      playerMistake: [
        'Упс! Против меня такие подарки не проходят.',
        'Темп потерян — я врываюсь в атаку!',
      ],
      win: 'Блестящая победа в неоновом стиле!',
      loss: 'Вау, ты реально выдержал весь натиск! Респект!',
      draw: 'Огненная партия и честная ничья!',
    },
    avatar: { variant: 'streamer_pink_hair', bgFrom: '#EC4899', bgTo: '#831843', accent: '#FCE7F3' },
  },

  // =========================================================================
  // 3. ЗВЁЗДЫ ШАХМАТ (6): юный вундеркинд, гроссмейстер в костюме,
  //    королева эндшпиля, мастер атаки, старый профессор, чемпионка блица
  // =========================================================================
  {
    id: 'chess-prodigy',
    name: 'Тимофей',
    role: 'Юный вундеркинд',
    category: 'chess_stars',
    rating: 650,
    stockfishLevel: 3,
    style: 'balanced',
    stylePhrase: 'Быстро развивает фигуры и ищет простые ловушки.',
    description: 'Талантливый школьник с блокнотом и деревянным конём в руке.',
    behavior: { rating: 650, style: 'balanced', randomMoveChance: 0.24, blunderChance: 0.22 },
    speeches: {
      start: 'Я вчера выучил новую ловушку! Проверим?',
      capture: [
        'Ура! Прямо как в задачнике!',
        'Я увидел, что фигура без защиты!',
      ],
      check: [
        'Шах! Это я сам посчитал!',
        'Смотри, какая классная диагональ — шах!',
      ],
      playerMistake: [
        'Кажется, ты зевнул!',
        'О! Я знаю, как тут побить!',
      ],
      win: 'Ура! Бегу записывать партию в тетрадь!',
      loss: 'Здорово сыграно! Покажешь, где я ошибся?',
      draw: 'Классная ничья! Сыграем ещё?',
    },
    avatar: { variant: 'chess_prodigy', bgFrom: '#38BDF8', bgTo: '#0284C7', accent: '#FDE047' },
  },
  {
    id: 'chess-gm',
    name: 'Виктор Строгий',
    role: 'Гроссмейстер в костюме',
    category: 'chess_stars',
    rating: 2450,
    stockfishLevel: 17,
    style: 'tactical',
    stylePhrase: 'Холодный расчёт и железная позиционная логика.',
    description: 'Серьёзный гроссмейстер в тёмном костюме с галстуком и золотой ладьёй.',
    behavior: { rating: 2450, style: 'tactical', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Сосредоточьтесь. Партия начинается.',
      capture: [
        'Преимущество становится осязаемым.',
        'Точное упрощение позиции.',
      ],
      check: [
        'Неотвратимый шах.',
        'План реализуется по графику — шах.',
      ],
      playerMistake: [
        'С этого хода защита становится крайне трудной.',
        'Неточность зафиксирована.',
      ],
      win: 'Чистая гроссмейстерская реализация.',
      loss: 'Впечатляющая точность. Мои поздравления.',
      draw: 'Достойная турнирная ничья.',
    },
    avatar: { variant: 'chess_gm', bgFrom: '#475569', bgTo: '#1E293B', accent: '#81B64C' },
  },
  {
    id: 'chess-endgame-queen',
    name: 'Ирина Ладья',
    role: 'Королева эндшпиля',
    category: 'chess_stars',
    rating: 1900,
    stockfishLevel: 12,
    style: 'defensive',
    stylePhrase: 'Стремится к разменам и идеально ведёт концовку.',
    description: 'Утончённая чемпионка в золотой короне с фигурой ферзя.',
    behavior: { rating: 1900, style: 'defensive', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Если дойдём до эндшпиля — там я королева.',
      capture: [
        'Чем меньше фигур, тем яснее путь к победе.',
        'Прекрасный переход в выгодное окончание.',
      ],
      check: [
        'Оттесняю твоего короля — шах.',
        'Король должен уступить ключ к позиции.',
      ],
      playerMistake: [
        'Это пешечное ослабление решит исход партии.',
        'В эндшпиле каждый темп на вес золота.',
      ],
      win: 'Проходная пешка сказала последнее слово.',
      loss: 'Блестящая техника! Ты обыграл королеву эндшпиля.',
      draw: 'Идеальное равновесие до самого конца.',
    },
    avatar: { variant: 'chess_endgame_queen', bgFrom: '#A855F7', bgTo: '#581C87', accent: '#FACC15' },
  },
  {
    id: 'chess-attack-master',
    name: 'Руслан Штурм',
    role: 'Мастер атаки',
    category: 'chess_stars',
    rating: 1700,
    stockfishLevel: 11,
    style: 'aggressive',
    stylePhrase: 'Жертвует пешки ради стремительной атаки на короля.',
    description: 'Азартный атакующий мастер в красном жакете на фоне пламени.',
    behavior: { rating: 1700, style: 'aggressive', randomMoveChance: 0, blunderChance: 0.03 },
    speeches: {
      start: 'Забудь про скуку — идём на штурм короля!',
      capture: [
        'Открываем линии для тяжёлой артиллерии!',
        'Инициатива горит ярче всего!',
      ],
      check: [
        'Огненный шах! Пора спасаться!',
        'Залп по открытой вертикали — шах!',
      ],
      playerMistake: [
        'Чуть-чуть замешкался — и я уже внутри крепости!',
        'Нельзя так пассивно встречать штурм!',
      ],
      win: 'Штурм прошёл на ура! Красивый финал!',
      loss: 'Железная оборона! Ты сдержал весь огонь.',
      draw: 'Жаркий поединок завершился миром.',
    },
    avatar: { variant: 'chess_attack_master', bgFrom: '#EF4444', bgTo: '#991B1B', accent: '#FDE047' },
  },
  {
    id: 'chess-professor',
    name: 'Профессор Глеб',
    role: 'Старый профессор',
    category: 'chess_stars',
    rating: 1450,
    stockfishLevel: 8,
    style: 'knight_lover',
    stylePhrase: 'Ценит классику, порядок и хитрые манёвры конями.',
    description: 'Мудрый шахматный педагог с седой бородой, в очках и с книгой.',
    behavior: { rating: 1450, style: 'knight_lover', randomMoveChance: 0.02, blunderChance: 0.07 },
    speeches: {
      start: 'Помните, коллега: конь любит уютные опорные поля.',
      capture: [
        'Классический пример тактической внимательности.',
        'Материал возвращается с научной точностью.',
      ],
      check: [
        'Обратите внимание на шаховую геометрию!',
        'Весьма поучительный шах.',
      ],
      playerMistake: [
        'Хм… этот ход стоит занести в конспект для разбора.',
        'Немного поспешили, дорогой ученик.',
      ],
      win: 'Теория вновь подтверждена практикой.',
      loss: 'Превосходно! Вы готовы сдавать экзамен досрочно!',
      draw: 'Академическая ничья — отрадно видеть.',
    },
    avatar: { variant: 'chess_professor', bgFrom: '#14B8A6', bgTo: '#115E59', accent: '#FEF3C7' },
  },
  {
    id: 'chess-blitz-champ',
    name: 'Алина Темп',
    role: 'Чемпионка блица',
    category: 'chess_stars',
    rating: 2800,
    stockfishLevel: 20,
    style: 'tactical',
    stylePhrase: 'Абсолютный темп и безупречный счёт в каждом ходе.',
    description: 'Легенда молниеносных шахмат с золотым секундомером и короной.',
    behavior: { rating: 2800, style: 'tactical', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Часы пущены. Успеешь ли за моим темпом?',
      capture: [
        'Молниеносный расчёт — фигура снята.',
        'Ни секунды сомнений.',
      ],
      check: [
        'Шах в один клик.',
        'Вариант просчитан до самого мата.',
      ],
      playerMistake: [
        'Одно мгновение — и партия решена.',
        'На уровне 2800 это уже решающая ошибка.',
      ],
      win: 'Безупречная скорость и точность.',
      loss: 'Фантастика! Ты покорил вершину 2800!',
      draw: 'Легендарная ничья на равных!',
    },
    avatar: { variant: 'chess_blitz_champ', bgFrom: '#84CC16', bgTo: '#365314', accent: '#FACC15' },
  },

  // =========================================================================
  // 4. ЗНАМЕНИТОСТИ (6): актёр, повар, космонавт, учёный, художник, модельер
  // =========================================================================
  {
    id: 'celeb-actor',
    name: 'Леон Кадр',
    role: 'Актёр',
    category: 'celebrities',
    rating: 600,
    stockfishLevel: 3,
    style: 'early_queen',
    stylePhrase: 'Любит эффектные ходы и рано выводит ферзя на сцену.',
    description: 'Харизматичный киноактёр в тёмных очках с кинохлопушкой.',
    behavior: { rating: 600, style: 'early_queen', randomMoveChance: 0.28, blunderChance: 0.24 },
    speeches: {
      start: 'Камера, мотор, ход! Сыграем красиво!',
      capture: [
        'Снято! Эффектный дубль!',
        'Фигура покидает сцену под аплодисменты!',
      ],
      check: [
        'Весь свет софитов на короля — шах!',
        'Вот он, главный поворот сюжета!',
      ],
      playerMistake: [
        'Ой, актёр забыл реплику… забираю!',
        'Кажется, это пойдёт в неудачные дубли!',
      ],
      win: 'Овации зала! Финал мой!',
      loss: 'Браво! Главная роль сегодня твоя!',
      draw: 'Открытый финал — отличная ничья!',
    },
    avatar: { variant: 'celeb_actor', bgFrom: '#F97316', bgTo: '#9A3412', accent: '#FFFFFF' },
  },
  {
    id: 'celeb-chef',
    name: 'Шеф Марко',
    role: 'Повар',
    category: 'celebrities',
    rating: 950,
    stockfishLevel: 5,
    style: 'aggressive',
    stylePhrase: 'Любит острые атаки, как горячее блюдо с перцем.',
    description: 'Весёлый шеф-повар в высоком белом колпаке с деревянной ложкой.',
    behavior: { rating: 950, style: 'aggressive', randomMoveChance: 0.12, blunderChance: 0.18 },
    speeches: {
      start: 'Сегодня в меню острая атака на короля!',
      capture: [
        'Ммм, отличный ингредиент для победы!',
        'Острый выпад — блюдо готово!',
      ],
      check: [
        'Осторожно, горячий шах!',
        'Финальный штрих шефа — шах!',
      ],
      playerMistake: [
        'Пересолил позицию! Я забираю!',
        'Слишком сырой ход, коллега!',
      ],
      win: 'Пять звёзд за эту победу!',
      loss: 'Браво! Ты переготовил самого шефа!',
      draw: 'Идеальный баланс вкусов — ничья!',
    },
    avatar: { variant: 'celeb_chef', bgFrom: '#EF4444', bgTo: '#7F1D1D', accent: '#FFFFFF' },
  },
  {
    id: 'celeb-astronaut',
    name: 'Юра Орбита',
    role: 'Космонавт',
    category: 'celebrities',
    rating: 1350,
    stockfishLevel: 8,
    style: 'balanced',
    stylePhrase: 'Играет спокойно и точно, будто в невесомости.',
    description: 'Отважный покоритель звёзд в круглом шлеме со звёздным визором.',
    behavior: { rating: 1350, style: 'balanced', randomMoveChance: 0.03, blunderChance: 0.09 },
    speeches: {
      start: 'Поехали! Выходим на шахматную орбиту.',
      capture: [
        'Стыковка прошла успешно — фигура на борту!',
        'Чистый манёвр в открытом космосе!',
      ],
      check: [
        'Внимание, сигнал с орбиты — шах!',
        'Траектория ведёт прямо к королю!',
      ],
      playerMistake: [
        'ЦУП фиксирует отклонение от курса!',
        'Похоже, ты потерял гравитацию позиции.',
      ],
      win: 'Миссия завершена триумфом!',
      loss: 'Космический уровень игры с твоей стороны!',
      draw: 'Стабильная орбита — ничья!',
    },
    avatar: { variant: 'celeb_astronaut', bgFrom: '#2563EB', bgTo: '#0F172A', accent: '#38BDF8' },
  },
  {
    id: 'celeb-scientist',
    name: 'Доктор Вольт',
    role: 'Учёный',
    category: 'celebrities',
    rating: 2100,
    stockfishLevel: 14,
    style: 'tactical',
    stylePhrase: 'Просчитывает варианты как точную формулу.',
    description: 'Эксцентричный исследователь с вихром волос, в очках и с колбой.',
    behavior: { rating: 2100, style: 'tactical', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Эксперимент начинается. Посмотрим на точность формул.',
      capture: [
        'Эврика! Расчёт полностью совпал!',
        'Реакция дала идеальный результат.',
      ],
      check: [
        'Вспышка в пробирке — шах!',
        'Гипотеза подтверждена шахом.',
      ],
      playerMistake: [
        'Любопытная аномалия в вашей позиции…',
        'Ошибка в вычислениях — я забираю инициативу.',
      ],
      win: 'Теорема доказана блестящей победой.',
      loss: 'Невероятно! Ваши вычисления превзошли мои!',
      draw: 'Уравнение сошлось к абсолютному равенству.',
    },
    avatar: { variant: 'celeb_scientist', bgFrom: '#10B981', bgTo: '#064E3B', accent: '#A3E635' },
  },
  {
    id: 'celeb-artist',
    name: 'Анри Палитра',
    role: 'Художник',
    category: 'celebrities',
    rating: 1150,
    stockfishLevel: 6,
    style: 'knight_lover',
    stylePhrase: 'Рисует красивые узоры конями по всей доске.',
    description: 'Творческий живописец в красном берете с яркой палитрой и кистью.',
    behavior: { rating: 1150, style: 'knight_lover', randomMoveChance: 0.06, blunderChance: 0.14 },
    speeches: {
      start: 'Чистый холст! Напишем яркий шедевр!',
      capture: [
        'Смелый мазок кистью — и фигура моя!',
        'Какой насыщенный контраст на доске!',
      ],
      check: [
        'Финальный штрих композиции — шах!',
        'Эта диагональ достойна выставки!',
      ],
      playerMistake: [
        'Хм, этот ход немного выбивается из палитры…',
        'Я сразу вижу пустое пространство на холсте!',
      ],
      win: 'Картина окончена — чистая победа!',
      loss: 'Шедевр! Ты нарисовал потрясающую партию!',
      draw: 'Гармоничный этюд — ничья!',
    },
    avatar: { variant: 'celeb_artist', bgFrom: '#EC4899', bgTo: '#7E22CE', accent: '#FDE047' },
  },
  {
    id: 'celeb-designer',
    name: 'Клара Стиль',
    role: 'Модельер',
    category: 'celebrities',
    rating: 1600,
    stockfishLevel: 10,
    style: 'defensive',
    stylePhrase: 'Строит аккуратную, гармоничную и прочную игру.',
    description: 'Элегантный модельер в стильных очках с шарфом и ножницами.',
    behavior: { rating: 1600, style: 'defensive', randomMoveChance: 0, blunderChance: 0.04 },
    speeches: {
      start: 'В этом сезоне в моде безупречная точность!',
      capture: [
        'Идеальный крой — лишнее убираем!',
        'Как красиво эта фигура смотрится в моей коллекции!',
      ],
      check: [
        'Ослепительный шах прямо с подиума!',
        'Тонкий штрих — и король под шахом!',
      ],
      playerMistake: [
        'Этот ход слегка портит силуэт позиции.',
        'Маленькая небрежность — и всё расползлось!',
      ],
      win: 'Коллекция победы готова к показу!',
      loss: 'Безупречный вкус и стиль с твоей стороны!',
      draw: 'Элегантная ничья — идеальный баланс!',
    },
    avatar: { variant: 'celeb_designer', bgFrom: '#F43F5E', bgTo: '#881337', accent: '#FDE68A' },
  },

  // =========================================================================
  // 5. СПОРТСМЕНЫ (6): футболист, баскетболистка, боксёр, теннисистка,
  //    пловец, бегун
  // =========================================================================
  {
    id: 'athlete-footballer',
    name: 'Матвей Гол',
    role: 'Футболист',
    category: 'athletes',
    rating: 550,
    stockfishLevel: 3,
    style: 'aggressive',
    stylePhrase: 'Всегда прессингует и идёт вперёд, как нападающий.',
    description: 'Шустрый форвард в зелёной форме с футбольным мячом.',
    behavior: { rating: 550, style: 'aggressive', randomMoveChance: 0.28, blunderChance: 0.24 },
    speeches: {
      start: 'Свисток дан — бежим вперёд за победой!',
      capture: [
        'ГОЛ! Перехватил прямо в центре!',
        'Отличный отбор и контратака!',
      ],
      check: [
        'Удар в створ ворот — шах!',
        'Прямой выход к королю — шах!',
      ],
      playerMistake: [
        'Защита провалилась — я бью!',
        'Пустая зона на фланге!',
      ],
      win: 'Победа по счёту! Стадион ликует!',
      loss: 'Мощный камбэк! Достойный матч!',
      draw: 'Ничья 1:1 — нужен реванш!',
    },
    avatar: { variant: 'athlete_footballer', bgFrom: '#16A34A', bgTo: '#064E3B', accent: '#FFFFFF' },
  },
  {
    id: 'athlete-basketballer',
    name: 'Ника Данк',
    role: 'Баскетболистка',
    category: 'athletes',
    rating: 1000,
    stockfishLevel: 5,
    style: 'knight_lover',
    stylePhrase: 'Любит высокие прыжки конями через всю оборону.',
    description: 'Энергичная баскетболистка в синей майке с оранжевым мячом.',
    behavior: { rating: 1000, style: 'knight_lover', randomMoveChance: 0.09, blunderChance: 0.16 },
    speeches: {
      start: 'Мяч в игре! Следи за моими прыжками конями!',
      capture: [
        'Слэм-данк! Чистый перехват!',
        'Точно в кольцо — фигура моя!',
      ],
      check: [
        'Трёхочковый под сирену — шах!',
        'Прыжок прямо к королю!',
      ],
      playerMistake: [
        'Оставил кольцо открытым — я забиваю!',
        'Фол в защите — получаю преимущество!',
      ],
      win: 'Финальная сирена — победа наша!',
      loss: 'Отличный дриблинг! Ты прошёл мою защиту!',
      draw: 'Без овертайма — равный счёт!',
    },
    avatar: { variant: 'athlete_basketballer', bgFrom: '#EA580C', bgTo: '#7C2D12', accent: '#38BDF8' },
  },
  {
    id: 'athlete-boxer',
    name: 'Игорь Хук',
    role: 'Боксёр',
    category: 'athletes',
    rating: 1500,
    stockfishLevel: 9,
    style: 'aggressive',
    stylePhrase: 'Ждёт момент и наносит резкий нокаутирующий удар.',
    description: 'Крепкий боец со шлемом и яркой красной боксёрской перчаткой.',
    behavior: { rating: 1500, style: 'aggressive', randomMoveChance: 0, blunderChance: 0.06 },
    speeches: {
      start: 'Гонг прозвучал! Держи защиту высоко!',
      capture: [
        'Точный хук — минус фигура!',
        'Пробил блок с первого раза!',
      ],
      check: [
        'Прямой удар по центру — шах!',
        'Король прижат к канатам — шах!',
      ],
      playerMistake: [
        'Опустил перчатки на секунду — я поймал!',
        'В ринге такое не прощают!',
      ],
      win: 'Чистая победа нокаутом!',
      loss: 'Крепкий соперник! Ты честно выиграл бой.',
      draw: 'Двенадцать раундов — боевая ничья!',
    },
    avatar: { variant: 'athlete_boxer', bgFrom: '#DC2626', bgTo: '#450A0A', accent: '#FBBF24' },
  },
  {
    id: 'athlete-tennis',
    name: 'Кира Сет',
    role: 'Теннисистка',
    category: 'athletes',
    rating: 1750,
    stockfishLevel: 11,
    style: 'balanced',
    stylePhrase: 'Точно отбивает атаки и бьёт по диагоналям.',
    description: 'Чемпионка корта в козырьке с теннисной ракеткой и мячиком.',
    behavior: { rating: 1750, style: 'balanced', randomMoveChance: 0, blunderChance: 0.02 },
    speeches: {
      start: 'Моя подача! Готовься к длинному розыгрышу.',
      capture: [
        'Эйс! Невозможно отбить такой удар!',
        'Точный удар по линии!',
      ],
      check: [
        'Брейк-пойнт прямо на короля — шах!',
        'Мяч летит точно в угол!',
      ],
      playerMistake: [
        'Аут! Поймала тебя на контратаке!',
        'Корт открыт — самое время побеждать.',
      ],
      win: 'Гейм, сет и матч!',
      loss: 'Неберущаяся подача с твоей стороны!',
      draw: 'Тай-брейк завершился ничьей!',
    },
    avatar: { variant: 'athlete_tennis', bgFrom: '#0EA5E9', bgTo: '#0C4A6E', accent: '#BEF264' },
  },
  {
    id: 'athlete-swimmer',
    name: 'Глеб Волна',
    role: 'Пловец',
    category: 'athletes',
    rating: 1250,
    stockfishLevel: 7,
    style: 'defensive',
    stylePhrase: 'Спокойно обходит препятствия и держит ровный темп.',
    description: 'Рекордсмен бассейна в плавательной шапочке и ярких очках.',
    behavior: { rating: 1250, style: 'defensive', randomMoveChance: 0.04, blunderChance: 0.11 },
    speeches: {
      start: 'Прыжок с тумбы — держим гладкий темп!',
      capture: [
        'Мощный гребок — и фигура взята!',
        'Отличный поворот у бортика!',
      ],
      check: [
        'Накрываю волной — шах!',
        'Финишный рывок к королю!',
      ],
      playerMistake: [
        'Кажется, ты сбился с дыхания!',
        'Свободная дорожка впереди!',
      ],
      win: 'Касание бортика первым — победа!',
      loss: 'Потрясающая скорость! Ты проплыл сильнее!',
      draw: 'Финишировали одновременно!',
    },
    avatar: { variant: 'athlete_swimmer', bgFrom: '#06B6D4', bgTo: '#155E75', accent: '#FDE047' },
  },
  {
    id: 'athlete-runner',
    name: 'Лев Спринт',
    role: 'Бегун',
    category: 'athletes',
    rating: 2200,
    stockfishLevel: 15,
    style: 'tactical',
    stylePhrase: 'Моментально наказывает за малейшую потерю темпа.',
    description: 'Золотой медалист с повязкой на лбу и секундомером.',
    behavior: { rating: 2200, style: 'tactical', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'На старт, внимание… держи высокий темп!',
      capture: [
        'Ускорение на вираже — фигура взята.',
        'Чистый отрыв от соперника!',
      ],
      check: [
        'Финишная прямая — шах!',
        'Рекордный рывок по открытой линии.',
      ],
      playerMistake: [
        'Фальстарт! Отставание уже критическое.',
        'Потеря темпа — догнать будет непросто.',
      ],
      win: 'Золотая медаль и новый рекорд!',
      loss: 'Невероятно — ты обогнал спринтера!',
      draw: 'Фотофиниш! Абсолютная ничья.',
    },
    avatar: { variant: 'athlete_runner', bgFrom: '#EAB308', bgTo: '#854D0E', accent: '#1E293B' },
  },

  // =========================================================================
  // 6. МУЗЫКАНТЫ (6): рэпер, рок-гитарист, диджей, пианистка, барабанщик, певица
  // =========================================================================
  {
    id: 'musician-rapper',
    name: 'Дэн Бит',
    role: 'Рэпер',
    category: 'musicians',
    rating: 700,
    stockfishLevel: 3,
    style: 'early_queen',
    stylePhrase: 'Импровизирует на ходу и смело бросается вперёд.',
    description: 'Стильный рэпер в кепке, с золотой цепью и микрофоном.',
    behavior: { rating: 700, style: 'early_queen', randomMoveChance: 0.22, blunderChance: 0.22 },
    speeches: {
      start: 'Йо! Лови мой ритм — начинаем фристайл!',
      capture: [
        'БАМ! Вот это панчлайн по твоей фигуре!',
        'Прямо в бит забираю материал!',
      ],
      check: [
        'Держи острый куплет — шах!',
        'Микрофон горит — шах королю!',
      ],
      playerMistake: [
        'Йо, кажется, ты сбился с рифмы!',
        'Лёгкий ход — я забираю!',
      ],
      win: 'Трек в топе, победа за мной!',
      loss: 'Крутой флоу! Ты переиграл меня по делу!',
      draw: 'Идеальный фит — ничья!',
    },
    avatar: { variant: 'musician_rapper', bgFrom: '#F59E0B', bgTo: '#78350F', accent: '#18181B' },
  },
  {
    id: 'musician-guitarist',
    name: 'Рокко Рифф',
    role: 'Рок-гитарист',
    category: 'musicians',
    rating: 1300,
    stockfishLevel: 7,
    style: 'aggressive',
    stylePhrase: 'Играет громко, дерзко и без лишней осторожности.',
    description: 'Харизматичный рокер с красной электрогитарой за плечом.',
    behavior: { rating: 1300, style: 'aggressive', randomMoveChance: 0.03, blunderChance: 0.10 },
    speeches: {
      start: 'Громче звук! Врываемся в соло!',
      capture: [
        'Драйвовый аккорд — минус фигура!',
        'Мощный рифф прямо по центру!',
      ],
      check: [
        'Соло на всю арену — шах!',
        'Держи громкий перегруз — шах!',
      ],
      playerMistake: [
        'Ой, струна звякнула мимо ноты!',
        'Сейчас будет громкая контратака!',
      ],
      win: 'Толпа ревёт — победный концерт!',
      loss: 'Вот это драйв! Ты сыграл круче!',
      draw: 'Легендарный джем закончился ничьей!',
    },
    avatar: { variant: 'musician_guitarist', bgFrom: '#DC2626', bgTo: '#3B0764', accent: '#FACC15' },
  },
  {
    id: 'musician-dj',
    name: 'Диджей Пульт',
    role: 'Диджей',
    category: 'musicians',
    rating: 1650,
    stockfishLevel: 10,
    style: 'knight_lover',
    stylePhrase: 'Миксует неожиданные ходы конями, меняя ритм игры.',
    description: 'Электронный музыкант в наушниках с виниловой пластинкой.',
    behavior: { rating: 1650, style: 'knight_lover', randomMoveChance: 0, blunderChance: 0.04 },
    speeches: {
      start: 'Вертушки крутятся — поехали на полной громкости!',
      capture: [
        'БУМ! Вот и бас накрыл твою фигуру!',
        'Чистый переход без пауз!',
      ],
      check: [
        'Резкий скрэтч по диагонали — шах!',
        'Дроп прямо на твоего короля!',
      ],
      playerMistake: [
        'Сбой ритма! Включаю атаку на максимум.',
        'На пульте загорелся сигнал ошибки!',
      ],
      win: 'Весь танцпол празднует победу!',
      loss: 'Крутой ремикс моей партии! Снимаю наушники.',
      draw: 'Треки сведены идеально ровно!',
    },
    avatar: { variant: 'musician_dj', bgFrom: '#8B5CF6', bgTo: '#1E1B4B', accent: '#22D3EE' },
  },
  {
    id: 'musician-pianist',
    name: 'Елена Клавиша',
    role: 'Пианистка',
    category: 'musicians',
    rating: 2050,
    stockfishLevel: 14,
    style: 'defensive',
    stylePhrase: 'Ведёт партию стройно, чисто и без единого срыва.',
    description: 'Утончённая пианистка в вечернем образе на фоне клавиш рояля.',
    behavior: { rating: 2050, style: 'defensive', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Чистое звучание и гармония в каждом ходе.',
      capture: [
        'Точный аккорд — материал взят.',
        'Фигура уходит с безупречной паузой.',
      ],
      check: [
        'Яркий пассаж прямо к королю — шах.',
        'Кульминация сонаты: шах.',
      ],
      playerMistake: [
        'Лёгкий диссонанс нарушил вашу гармонию.',
        'Эта неточность будет звучать до конца.',
      ],
      win: 'Концерт завершён овациями.',
      loss: 'Виртуозное исполнение с вашей стороны!',
      draw: 'Прекрасный дуэт в равной тональности.',
    },
    avatar: { variant: 'musician_pianist', bgFrom: '#64748B', bgTo: '#0F172A', accent: '#F8FAFC' },
  },
  {
    id: 'musician-drummer',
    name: 'Тим Ритм',
    role: 'Барабанщик',
    category: 'musicians',
    rating: 1400,
    stockfishLevel: 8,
    style: 'aggressive',
    stylePhrase: 'Задаёт жёсткий темп и постоянно давит на центр.',
    description: 'Энергичный барабанщик в бандане с палочками в руках.',
    behavior: { rating: 1400, style: 'aggressive', randomMoveChance: 0.02, blunderChance: 0.08 },
    speeches: {
      start: 'Раз, два, три, четыре — держи мой ритм!',
      capture: [
        'ТА-ДАМ! Тарелки гремят — фигура моя!',
        'Чёткий удар прямо в цель!',
      ],
      check: [
        'Дробь по королевскому флангу — шах!',
        'Соло на ударных у твоего короля!',
      ],
      playerMistake: [
        'Выпал из такта — ускоряю атаку!',
        'Слышу ошибку даже сквозь бас-бочку!',
      ],
      win: 'Бурные аплодисменты! Битва за мной!',
      loss: 'Отличное чувство ритма — ты победил!',
      draw: 'Сыграли в один такт — ничья!',
    },
    avatar: { variant: 'musician_drummer', bgFrom: '#F97316', bgTo: '#7C2D12', accent: '#FEF08A' },
  },
  {
    id: 'musician-singer',
    name: 'Ария',
    role: 'Певица',
    category: 'musicians',
    rating: 2500,
    stockfishLevel: 18,
    style: 'tactical',
    stylePhrase: 'Покоряет сцену точнейшей тактикой и сильным финалом.',
    description: 'Яркая звезда сцены с блестящим микрофоном и нотами вокруг.',
    behavior: { rating: 2500, style: 'tactical', randomMoveChance: 0, blunderChance: 0 },
    speeches: {
      start: 'Сцена освещена! Посмотрим, как зазвучит эта партия.',
      capture: [
        'Безупречная нота — фигура взята.',
        'Чистая техника и сильный припев!',
      ],
      check: [
        'Высокая нота по главной диагонали — шах!',
        'Финальная кульминация — шах.',
      ],
      playerMistake: [
        'Я сразу слышу, когда партия теряет темп.',
        'Теперь главная мелодия за мной.',
      ],
      win: 'Зал стоя аплодирует победе!',
      loss: 'Потрясающий талант! Ты спел эту партию идеально!',
      draw: 'Великолепный дуэт равных голосов!',
    },
    avatar: { variant: 'musician_singer', bgFrom: '#D946EF', bgTo: '#701A75', accent: '#FDE047' },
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

/** All bots are open immediately — kept as helper for compatibility. */
export function isBotUnlocked(_bot: BotProfile, _defeatedBotIds: readonly string[]): boolean {
  return true;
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
  return { defeatedIds: next, newlyUnlockedBot: null };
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
