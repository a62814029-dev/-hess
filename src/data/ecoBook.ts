import { Chess } from 'chess.js';

export interface EcoEntry {
  eco: string;
  name: string;
  moves: string; // Space-separated SAN sequence
}

const RAW_ECO_ENTRIES: EcoEntry[] = [
  // First moves
  { eco: 'B00', name: 'Защита королевской пешки', moves: 'e4' },
  { eco: 'D00', name: 'Дебют ферзевой пешки', moves: 'd4' },
  { eco: 'A04', name: 'Дебют Рети', moves: 'Nf3' },
  { eco: 'A10', name: 'Английское начало', moves: 'c4' },
  { eco: 'A00', name: 'Дебют Берда', moves: 'f4' },
  { eco: 'A00', name: 'Дебют Ларсена', moves: 'b3' },

  // Italian Game (Итальянская партия) & Evans Gambit (Гамбит Эванса)
  { eco: 'C20', name: 'Открытый дебют', moves: 'e4 e5' },
  { eco: 'C40', name: 'Дебют королевского коня', moves: 'e4 e5 Nf3' },
  { eco: 'C44', name: 'Защита коня', moves: 'e4 e5 Nf3 Nc6' },
  { eco: 'C50', name: 'Итальянская партия', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C50', name: 'Итальянская партия: Тишайшая игра', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
  { eco: 'C53', name: 'Итальянская партия: Классический вариант', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  { eco: 'C54', name: 'Итальянская партия: Атака в центре', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6' },
  { eco: 'C54', name: 'Итальянская партия: Главная линия', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3' },
  { eco: 'C54', name: 'Итальянская партия: Вариант Греко', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4' },
  { eco: 'C54', name: 'Итальянская партия: Вариант Греко', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+' },
  { eco: 'C50', name: 'Итальянская партия: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3' },
  { eco: 'C50', name: 'Итальянская партия: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6' },
  { eco: 'C50', name: 'Итальянская партия: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 Nc3' },
  { eco: 'C50', name: 'Итальянская партия: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3' },
  { eco: 'C51', name: 'Гамбит Эванса', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C51', name: 'Гамбит Эванса: Принятый', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4' },
  { eco: 'C51', name: 'Гамбит Эванса: Главный вариант', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3' },
  { eco: 'C51', name: 'Гамбит Эванса: Отступление на a5', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5' },
  { eco: 'C51', name: 'Гамбит Эванса: Отступление на c5', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Bc5' },
  { eco: 'C51', name: 'Гамбит Эванса: Захват центра', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4' },
  { eco: 'C51', name: 'Гамбит Эванса: Атака', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O' },
  { eco: 'C51', name: 'Гамбит Эванса: Отклонённый', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6' },
  { eco: 'C55', name: 'Защита двух коней', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', name: 'Защита двух коней: Атака жареной печени', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5' },
  { eco: 'C57', name: 'Защита двух коней: Атака жареной печени', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5' },
  { eco: 'C58', name: 'Защита двух коней: Вариант Полерио', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5' },
  { eco: 'C56', name: 'Защита двух коней: Открытый вариант', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4' },

  // Ruy Lopez (Испанская партия)
  { eco: 'C60', name: 'Испанская партия', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Испанская партия: Берлинская защита', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C67', name: 'Испанская партия: Берлинский эндшпиль', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4' },
  { eco: 'C68', name: 'Испанская партия: Разменный вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C70', name: 'Испанская партия: Защита Морфи', moves: 'e4 e5 Nf3 Nc6 Bb5 a6' },
  { eco: 'C70', name: 'Испанская партия: Защита Морфи', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  { eco: 'C78', name: 'Испанская партия: Главная линия', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6' },
  { eco: 'C84', name: 'Испанская партия: Закрытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O' },
  { eco: 'C84', name: 'Испанская партия: Закрытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
  { eco: 'C88', name: 'Испанская партия: Закрытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1' },
  { eco: 'C88', name: 'Испанская партия: Закрытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5' },
  { eco: 'C88', name: 'Испанская партия: Закрытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3' },
  { eco: 'C89', name: 'Испанская партия: Атака Маршалла', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5' },
  { eco: 'C92', name: 'Испанская партия: Вариант Чигорина', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O' },
  { eco: 'C80', name: 'Испанская партия: Открытый вариант', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4' },

  // King's Gambit (Королевский гамбит)
  { eco: 'C30', name: 'Королевский гамбит', moves: 'e4 e5 f4' },
  { eco: 'C33', name: 'Королевский гамбит: Принятый', moves: 'e4 e5 f4 exf4' },
  { eco: 'C34', name: 'Королевский гамбит: Гамбит коня', moves: 'e4 e5 f4 exf4 Nf3' },
  { eco: 'C37', name: 'Королевский гамбит: Гамбит Муцио', moves: 'e4 e5 f4 exf4 Nf3 g5 Bc4' },
  { eco: 'C36', name: 'Королевский гамбит: Защита Беккера', moves: 'e4 e5 f4 exf4 Nf3 d5' },
  { eco: 'C34', name: 'Королевский гамбит: Защита Фишера', moves: 'e4 e5 f4 exf4 Nf3 d6' },
  { eco: 'C34', name: 'Королевский гамбит: Классический', moves: 'e4 e5 f4 exf4 Nf3 Nf6' },
  { eco: 'C33', name: 'Королевский гамбит: Гамбит слона', moves: 'e4 e5 f4 exf4 Bc4' },
  { eco: 'C30', name: 'Королевский гамбит: Отклонённый', moves: 'e4 e5 f4 Bc5' },
  { eco: 'C31', name: 'Королевский гамбит: Контргамбит Фалькбеера', moves: 'e4 e5 f4 d5' },
  { eco: 'C34', name: 'Королевский гамбит: Атака в центре', moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5' },
  { eco: 'C34', name: 'Королевский гамбит: Развитие слона', moves: 'e4 e5 f4 exf4 Nf3 Be7' },
  { eco: 'C34', name: 'Королевский гамбит: Захват центра', moves: 'e4 e5 f4 exf4 Nf3 g5 d4' },
  { eco: 'C36', name: 'Королевский гамбит: Главный вариант', moves: 'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6' },

  // Danish Gambit (Датский гамбит)
  { eco: 'C21', name: 'Центральный дебют', moves: 'e4 e5 d4' },
  { eco: 'C21', name: 'Центральный дебют: Принятый', moves: 'e4 e5 d4 exd4' },
  { eco: 'C21', name: 'Датский гамбит', moves: 'e4 e5 d4 exd4 c3' },
  { eco: 'C21', name: 'Датский гамбит: Принятый', moves: 'e4 e5 d4 exd4 c3 dxc3' },
  { eco: 'C21', name: 'Датский гамбит: Двойная жертва', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4' },
  { eco: 'C21', name: 'Датский гамбит: Двойная жертва принята', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2' },
  { eco: 'C21', name: 'Датский гамбит: Полный', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2' },
  { eco: 'C21', name: 'Датский гамбит: Защита Шлехтера', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5' },
  { eco: 'C21', name: 'Датский гамбит: Отклонённый', moves: 'e4 e5 d4 exd4 c3 d5' },

  // Other Open Games
  { eco: 'C42', name: 'Русская партия', moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C41', name: 'Защита Филидора', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C45', name: 'Шотландская партия', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C47', name: 'Дебют четырёх коней', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C25', name: 'Венская партия', moves: 'e4 e5 Nc3' },
  { eco: 'C23', name: 'Дебют слона', moves: 'e4 e5 Bc4' },

  // Sicilian Defense (Сицилианская защита) & Smith-Morra Gambit (Гамбит Смит-Морра)
  { eco: 'B20', name: 'Сицилианская защита', moves: 'e4 c5' },
  { eco: 'B21', name: 'Гамбит Смит-Морра', moves: 'e4 c5 d4' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Принятый', moves: 'e4 c5 d4 cxd4' },
  { eco: 'B21', name: 'Гамбит Смит-Морра', moves: 'e4 c5 d4 cxd4 c3' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Принятый', moves: 'e4 c5 d4 cxd4 c3 dxc3' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Главная линия', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Сибирский вариант', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Развитие', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Развитие', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Связка', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4' },
  { eco: 'B21', name: 'Гамбит Смит-Морра: Атака', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 e6 Nf3' },
  { eco: 'B22', name: 'Сицилианская защита: Вариант Алапина', moves: 'e4 c5 c3' },
  { eco: 'B23', name: 'Сицилианская защита: Закрытый вариант', moves: 'e4 c5 Nc3' },
  { eco: 'B27', name: 'Сицилианская защита: Открытая', moves: 'e4 c5 Nf3' },
  { eco: 'B30', name: 'Сицилианская защита: Вариант Россолимо', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B32', name: 'Сицилианская защита: Открытая', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4' },
  { eco: 'B40', name: 'Сицилианская защита: Вариант с e6', moves: 'e4 c5 Nf3 e6' },
  { eco: 'B50', name: 'Сицилианская защита: Вариант с d6', moves: 'e4 c5 Nf3 d6' },
  { eco: 'B54', name: 'Сицилианская защита: Открытая с d6', moves: 'e4 c5 Nf3 d6 d4' },
  { eco: 'B54', name: 'Сицилианская защита: Открытая с d6', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4' },
  { eco: 'B56', name: 'Сицилианская защита: Главная линия', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6' },
  { eco: 'B56', name: 'Сицилианская защита: Главная линия', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3' },
  { eco: 'B90', name: 'Сицилианская защита: Вариант Найдорфа', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { eco: 'B70', name: 'Сицилианская защита: Вариант Дракона', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B80', name: 'Сицилианская защита: Схевенингенский вариант', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6' },
  { eco: 'B60', name: 'Сицилианская защита: Вариант Рихтера-Раузера', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6' },
  { eco: 'B33', name: 'Сицилианская защита: Вариант Свешникова', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },

  // Caro-Kann Defense (Защита Каро-Канн)
  { eco: 'B10', name: 'Защита Каро-Канн', moves: 'e4 c6' },
  { eco: 'B12', name: 'Защита Каро-Канн', moves: 'e4 c6 d4' },
  { eco: 'B12', name: 'Защита Каро-Канн: Главная линия', moves: 'e4 c6 d4 d5' },
  { eco: 'B12', name: 'Защита Каро-Канн: Закрытый вариант', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B12', name: 'Защита Каро-Канн: Закрытый вариант', moves: 'e4 c6 d4 d5 e5 Bf5' },
  { eco: 'B12', name: 'Защита Каро-Канн: Закрытый вариант', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6' },
  { eco: 'B13', name: 'Защита Каро-Канн: Разменный вариант', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B13', name: 'Защита Каро-Канн: Атака Панова', moves: 'e4 c6 d4 d5 exd5 cxd5 c4' },
  { eco: 'B15', name: 'Защита Каро-Канн: Классический вариант', moves: 'e4 c6 d4 d5 Nc3' },
  { eco: 'B15', name: 'Защита Каро-Канн: Классический вариант', moves: 'e4 c6 d4 d5 Nc3 dxe4' },
  { eco: 'B15', name: 'Защита Каро-Канн: Классический вариант', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4' },
  { eco: 'B18', name: 'Защита Каро-Канн: Классический вариант', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'B18', name: 'Защита Каро-Канн: Классический вариант', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6' },
  { eco: 'B17', name: 'Защита Каро-Канн: Вариант Смыслова', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7' },
  { eco: 'B15', name: 'Защита Каро-Канн: Вариант Тартаковера', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6' },
  { eco: 'B14', name: 'Защита Каро-Канн: Вариант с Nc3/Nf6', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6' },

  // French & Scandinavian
  { eco: 'C00', name: 'Французская защита', moves: 'e4 e6' },
  { eco: 'C01', name: 'Французская защита: Главная линия', moves: 'e4 e6 d4 d5' },
  { eco: 'C02', name: 'Французская защита: Закрытый вариант', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C03', name: 'Французская защита: Вариант Тарраша', moves: 'e4 e6 d4 d5 Nd2' },
  { eco: 'C11', name: 'Французская защита: Классический вариант', moves: 'e4 e6 d4 d5 Nc3 Nf6' },
  { eco: 'B01', name: 'Скандинавская защита', moves: 'e4 d5' },
  { eco: 'B01', name: 'Скандинавская защита: Принятая', moves: 'e4 d5 exd5 Qxd5' },
  { eco: 'B07', name: 'Защита Пирца-Уфимцева', moves: 'e4 d6 d4 Nf6 Nc3 g6' },
  { eco: 'B02', name: 'Защита Алехина', moves: 'e4 Nf6' },

  // Queen's Gambit (Ферзевый гамбит)
  { eco: 'D00', name: 'Дебют ферзевой пешки', moves: 'd4 d5' },
  { eco: 'D06', name: 'Ферзевый гамбит', moves: 'd4 d5 c4' },
  { eco: 'D20', name: 'Ферзевый гамбит: Принятый', moves: 'd4 d5 c4 dxc4' },
  { eco: 'D24', name: 'Ферзевый гамбит: Принятый', moves: 'd4 d5 c4 dxc4 Nf3 Nf6 e3' },
  { eco: 'D30', name: 'Ферзевый гамбит: Отклонённый', moves: 'd4 d5 c4 e6' },
  { eco: 'D30', name: 'Ферзевый гамбит: Отклонённый', moves: 'd4 d5 c4 e6 Nc3' },
  { eco: 'D35', name: 'Ферзевый гамбит: Отклонённый', moves: 'd4 d5 c4 e6 Nc3 Nf6' },
  { eco: 'D35', name: 'Ферзевый гамбит: Разменный вариант', moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5' },
  { eco: 'D53', name: 'Ферзевый гамбит: Главная линия', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5' },
  { eco: 'D53', name: 'Ферзевый гамбит: Главная линия', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7' },
  { eco: 'D55', name: 'Ферзевый гамбит: Главная линия', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3' },
  { eco: 'D55', name: 'Ферзевый гамбит: Главная линия', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3' },
  { eco: 'D37', name: 'Ферзевый гамбит: Классический', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3' },
  { eco: 'D10', name: 'Славянская защита', moves: 'd4 d5 c4 c6' },
  { eco: 'D15', name: 'Славянская защита: Главная линия', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3' },
  { eco: 'D43', name: 'Полуславянская защита', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6' },

  // London System (Лондонская система)
  { eco: 'D02', name: 'Дебют ферзевой пешки', moves: 'd4 d5 Nf3' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 e6' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 c5' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 e6 Nd2' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2' },
  { eco: 'D02', name: 'Лондонская система', moves: 'd4 d5 Bf4 Nf6 Nf3 c5 e3 Nc6 c3' },
  { eco: 'D02', name: 'Лондонская система: Против Nf6', moves: 'd4 Nf6 Bf4' },
  { eco: 'D02', name: 'Лондонская система: Против Nf6', moves: 'd4 Nf6 Nf3 g6 Bf4' },
  { eco: 'D02', name: 'Лондонская система: С Nd2', moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3' },

  // Indian Defenses
  { eco: 'A45', name: 'Индийская защита', moves: 'd4 Nf6' },
  { eco: 'E60', name: 'Староиндийская защита', moves: 'd4 Nf6 c4 g6' },
  { eco: 'E61', name: 'Староиндийская защита', moves: 'd4 Nf6 c4 g6 Nc3 Bg7' },
  { eco: 'E91', name: 'Староиндийская защита: Главная линия', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O' },
  { eco: 'D80', name: 'Защита Грюнфельда', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'E20', name: 'Защита Нимцовича', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E12', name: 'Новоиндийская защита', moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'E00', name: 'Каталонское начало', moves: 'd4 Nf6 c4 e6 g3' },
  { eco: 'A80', name: 'Голландская защита', moves: 'd4 f5' },
];

function normalizeFenKey(fen: string): string {
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

let cachedFenMap: Map<string, { eco: string; name: string }> | null = null;

function getFenMap(): Map<string, { eco: string; name: string }> {
  if (cachedFenMap) return cachedFenMap;
  const map = new Map<string, { eco: string; name: string }>();

  for (const entry of RAW_ECO_ENTRIES) {
    try {
      const chess = new Chess();
      const tokens = entry.moves.split(/\s+/).filter(Boolean);
      for (const san of tokens) {
        chess.move(san);
      }
      map.set(normalizeFenKey(chess.fen()), { eco: entry.eco, name: entry.name });
    } catch {
      // Ignore invalid entry if any
    }
  }

  cachedFenMap = map;
  return map;
}

let cachedBookMoves: Map<string, Array<{ uci: string; san: string; eco: string; name: string }>> | null = null;

function getBookMovesMap(): Map<string, Array<{ uci: string; san: string; eco: string; name: string }>> {
  if (cachedBookMoves) return cachedBookMoves;
  const map = new Map<string, Array<{ uci: string; san: string; eco: string; name: string }>>();

  for (const entry of RAW_ECO_ENTRIES) {
    try {
      const chess = new Chess();
      const tokens = entry.moves.split(/\s+/).filter(Boolean);
      for (const san of tokens) {
        const keyBefore = normalizeFenKey(chess.fen());
        const moved = chess.move(san);
        if (!moved) break;
        const uci = `${moved.from}${moved.to}${moved.promotion || ''}`;
        const list = map.get(keyBefore) ?? [];
        if (!list.some((item) => item.uci === uci)) {
          list.push({ uci, san: moved.san, eco: entry.eco, name: entry.name });
          map.set(keyBefore, list);
        }
      }
    } catch {
      // Ignore invalid entry
    }
  }

  cachedBookMoves = map;
  return map;
}

export function getEcoBookMove(
  fen: string,
  opts?: { deterministic?: boolean }
): { uci: string; san: string; eco: string; name: string } | null {
  const candidates = getBookMovesMap().get(normalizeFenKey(fen));
  if (!candidates || candidates.length === 0) return null;
  if (opts?.deterministic) return candidates[0];
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function lookupOpeningByFen(fen: string): { eco: string; name: string } | null {
  return getFenMap().get(normalizeFenKey(fen)) ?? null;
}

export function getOpeningForHistory(fens: string[]): { eco: string; name: string } | null {
  const map = getFenMap();
  for (let i = fens.length - 1; i >= 0; i--) {
    const found = map.get(normalizeFenKey(fens[i]));
    if (found) return found;
  }
  return null;
}

