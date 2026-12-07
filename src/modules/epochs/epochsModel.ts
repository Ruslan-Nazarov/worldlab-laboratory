import { parse } from 'csv-parse/browser/esm/sync';
import type { EpistemicStatus, VerificationStatus } from '../../core-model/epistemic';

export type EpochTrack =
  | 'science'
  | 'technology'
  | 'law'
  | 'politics'
  | 'economy'
  | 'music'
  | 'cinema'
  | 'literature'
  | 'everyday';

export const EPOCH_TRACK_LABELS: Record<EpochTrack, { label: string; color: string }> = {
  science: { label: 'Научные открытия', color: '#2563eb' },
  technology: { label: 'Технологии', color: '#0d9488' },
  law: { label: 'Право', color: '#4f46e5' },
  politics: { label: 'Политика', color: '#b45309' },
  economy: { label: 'Экономика', color: '#d97706' },
  music: { label: 'Музыка', color: '#9333ea' },
  cinema: { label: 'Кино', color: '#dc2626' },
  literature: { label: 'Литература', color: '#059669' },
  everyday: { label: 'Повседневная жизнь', color: '#475569' },
};

export interface EpochCard {
  id: string;
  year: number;
  dateLabel: string;
  title: string;
  track: EpochTrack;
  placeName: string;
  lat: number | null; // null, если география не сводится к одной точке (без вымышленных координат)
  lon: number | null;
  description: string;
  sourceTitle: string;
  sourceUrl?: string;
  verificationStatus: VerificationStatus;
  epistemicStatus: EpistemicStatus;
  confidenceNote: string;
  linkedCardIds: string[];
  showcaseArtifact?: string;
}

export interface CausalHypothesisLink {
  id: string;
  fromCardId: string;
  toCardId: string;
  hypothesisText: string;
  status: 'user_hypothesis' | 'contested';
}

export interface PersonalImpression {
  id: string;
  year: number;
  title: string;
  note: string;
  createdAt: string;
}

export interface EpochPreset {
  id: string;
  title: string;
  mode: 'year' | 'decade' | 'compare';
  yearA: number;
  yearB: number;
  tracks: EpochTrack[];
  description: string;
}

export const EPOCH_PRESETS: EpochPreset[] = [
  {
    id: 'year_2000',
    title: '1. Что происходило в 2000 году?',
    mode: 'year',
    yearA: 2000,
    yearB: 2001,
    tracks: [],
    description: 'Комплексный срез 2000 года: наука (МКС, геном), технологии, право, музыка, кино и повседневность.',
  },
  {
    id: 'sound_recording',
    title: '2. Как менялась звукозапись?',
    mode: 'compare',
    yearA: 1900,
    yearB: 2000,
    tracks: ['technology', 'music', 'everyday'],
    description: 'От граммофонных пластинок 1900 г. и винила/магнитной ленты 1950 г. к CD (1980) и цифровому формату 2000 г.',
  },
  {
    id: 'electrification_city',
    title: '3. Электрификация и городской быт',
    mode: 'compare',
    yearA: 1900,
    yearB: 1950,
    tracks: ['technology', 'economy', 'everyday'],
    description: 'Влияние электрического освещения, транспорта и бытовой техники на городскую жизнь (для переноса в «Живой город»).',
  },
  {
    id: 'compare_1900_2000',
    title: '4. Сопоставление 1900 и 2000 годов',
    mode: 'compare',
    yearA: 1900,
    yearB: 2000,
    tracks: [],
    description: 'Сравнение границ века по 9 дорожкам с проверкой источников.',
  },
  {
    id: 'history_probability',
    title: '5. История понятия вероятности',
    mode: 'decade',
    yearA: 1900,
    yearB: 1980,
    tracks: ['science', 'technology'],
    description: 'Связь квантовой физики 1900 г., теории информации 1948–1950 гг. и вычислительного моделирования 1980 г.',
  },
  {
    id: 'science_cinema_music_2001',
    title: '6. Наука, кино и музыка одного года (2001)',
    mode: 'year',
    yearA: 2001,
    yearB: 2000,
    tracks: ['science', 'cinema', 'music', 'technology'],
    description: 'События 2001 года и сопоставление с 2000 годом.',
  },
];

export const STARTER_EPOCH_CARDS: EpochCard[] = [
  // --- 1900 ---
  {
    id: 'ep-1900-planck',
    year: 1900,
    dateLabel: '14 декабря 1900',
    title: 'Доклад Макса Планкa о квантовой гипотезе излучения',
    track: 'science',
    placeName: 'Берлин, Германия',
    lat: 52.52,
    lon: 13.405,
    description: 'На заседании Немецкого физического общества М. Планк представил закон излучения абсолютно чёрного тела с дискретными порциями энергии (E = hν).',
    sourceTitle: 'Planck M., Verhandlungen der Deutschen Physikalischen Gesellschaft, 1900, Bd. 2, S. 237–245',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Подтверждено публикацией в трудах Немецкого физического общества (1900).',
    linkedCardIds: ['ep-1950-turing'],
    showcaseArtifact: 'Постоянная Планка h ≈ 6.626×10⁻³⁴ Дж·с',
  },
  {
    id: 'ep-1900-paris-metro',
    year: 1900,
    dateLabel: '19 июля 1900',
    title: 'Открытие первой линии Парижского метрополитена и Всемирная выставка',
    track: 'technology',
    placeName: 'Париж, Франция',
    lat: 48.8566,
    lon: 2.3522,
    description: 'К Всемирной выставке 1900 г. в Париже запущена первая электрифицированная линия метро (Porte de Vincennes — Porte Maillot), ставшая витриной городской электрификации.',
    sourceTitle: 'RATP Archives / Exposition Universelle de 1900 Official Catalogue',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Документированная дата открытия линии 1 (19 июля 1900).',
    linkedCardIds: ['ep-1900-everyday-light'],
    showcaseArtifact: 'Электрический вагон метрополитена 1900 г.',
  },
  {
    id: 'ep-1900-bgb',
    year: 1900,
    dateLabel: '1 января 1900',
    title: 'Вступление в силу Германского гражданского уложения (BGB)',
    track: 'law',
    placeName: 'Германская империя',
    lat: 52.52,
    lon: 13.405,
    description: 'Введён в действие один из наиболее систематизированных кодексов гражданского права (Bürgerliches Gesetzbuch), повлиявший на кодификации многих стран.',
    sourceTitle: 'Reichsgesetzblatt 1896, S. 195 (вступление в силу 01.01.1900)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальный текст имперского вестника законов.',
    linkedCardIds: [],
  },
  {
    id: 'ep-1900-everyday-light',
    year: 1900,
    dateLabel: '1900',
    title: 'Переход городского освещения и быта от газа к электричеству и граммофону',
    track: 'everyday',
    placeName: 'Крупные города Европы и США',
    lat: null,
    lon: null,
    description: 'В 1900 г. в крупных городах сосуществовали газовые фонари, конный и электрический трамвай; для домашней звукозаписи распространялись восковые валики и плоские граммофонные пластинки (78 об/мин).',
    sourceTitle: 'Hughes T.P., Networks of Power: Electrification in Western Society, 1880–1930',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Обобщение по историко-техническому исследованию (точные доли зависят от конкретного города).',
    linkedCardIds: ['ep-1900-paris-metro', 'ep-1950-lp'],
    showcaseArtifact: 'Плоская шеллаковая пластинка (78 об/мин)',
  },
  // --- 1950 ---
  {
    id: 'ep-1950-turing',
    year: 1950,
    dateLabel: 'Октябрь 1950',
    title: 'Статья Алана Тьюринга «Вычислительные машины и разум»',
    track: 'science',
    placeName: 'Манчестер, Великобритания',
    lat: 53.4808,
    lon: -2.2426,
    description: 'А. Тьюринг сформулировал «игру в имитацию» (тест Тьюринга) и обсудил идею обучаемых программ в журнале Mind.',
    sourceTitle: 'Turing A.M., Computing Machinery and Intelligence, Mind, Vol. 59, No. 236 (Oct 1950), pp. 433–460',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Проверенный первоисточник (журнал Mind, 1950).',
    linkedCardIds: ['ep-1900-planck', 'ep-1980-ibm-pc'],
    showcaseArtifact: 'Тест Тьюринга (1950)',
  },
  {
    id: 'ep-1950-lp',
    year: 1950,
    dateLabel: '1948–1950',
    title: 'Распространение долгоиграющих виниловых пластинок (33⅓ об/мин) и магнитофонов',
    track: 'music',
    placeName: 'США / Европа',
    lat: null,
    lon: null,
    description: 'Переход от хрупкого шеллака к долгоиграющему винилу (LP) и бытовой магнитной ленте изменил длину альбомов и студийный монтаж.',
    sourceTitle: 'Morton D., Off the Record: The Technology and Culture of Sound Recording in America (2000)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Документированная смена носителей в индустрии звукозаписи.',
    linkedCardIds: ['ep-1900-everyday-light', 'ep-1980-cd'],
    showcaseArtifact: 'Виниловая пластинка 33⅓ об/мин',
  },
  {
    id: 'ep-1950-rashomon',
    year: 1950,
    dateLabel: '25 августа 1950',
    title: 'Премьера фильма «Расёмон» Акиры Куросавы',
    track: 'cinema',
    placeName: 'Токио, Япония',
    lat: 35.6762,
    lon: 139.6503,
    description: 'Фильм продемонстрировал повествование одного события с противоречащих точек зрения нескольких свидетелей — важный приём для анализа достоверности свидетельств.',
    sourceTitle: 'British Film Institute / Criterion Collection Filmography (Rashomon, 1950)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Дата премьеры подтверждена архивами проката.',
    linkedCardIds: [],
  },
  // --- 1980 ---
  {
    id: 'ep-1980-cd',
    year: 1980,
    dateLabel: 'Июнь 1980',
    title: 'Стандарт «Red Book» для компакт-дисков (Sony и Philips)',
    track: 'technology',
    placeName: 'Эйндховен / Токио',
    lat: 51.4416,
    lon: 5.4697,
    description: 'Компании Philips и Sony утвердили стандарт цифровой звукозаписи на оптическом диске (44.1 кГц, 16 бит), подготовивший массовую цифровизацию аудио.',
    sourceTitle: 'IEC 60908 / Philips–Sony Compact Disc Digital Audio System Specification (1980)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Спецификация стандарта 1980 г.',
    linkedCardIds: ['ep-1950-lp', 'ep-2000-mp3'],
    showcaseArtifact: 'Оптический диск CD-DA (44.1 кГц / 16 бит)',
  },
  {
    id: 'ep-1980-ibm-pc',
    year: 1980,
    dateLabel: '1980',
    title: 'Начало проекта IBM PC и стандартизация микропроцессоров для персональных систем',
    track: 'economy',
    placeName: 'Бока-Ратон, США',
    lat: 26.3683,
    lon: -80.1289,
    description: 'Запуск архитектуры открытой спецификации ПК (проект Chess, 1980; выпуск в 1981) ускорил распространение массовых настольных вычислений в бизнесе и науке.',
    sourceTitle: 'Ceruzzi P.E., A History of Modern Computing, MIT Press (2003)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Академическая монография по истории вычислительной техники.',
    linkedCardIds: ['ep-1950-turing', 'ep-2000-mp3'],
  },
  // --- 2000 ---
  {
    id: 'ep-2000-iss',
    year: 2000,
    dateLabel: '2 ноября 2000',
    title: 'Начало постоянного пребывания экипажа на МКС (Экспедиция-1)',
    track: 'science',
    placeName: 'Низкая околоземная орбита',
    lat: null,
    lon: null,
    description: 'Командир Уильям Шеперд, Юрий Гидзенко и Сергей Крикалёв прибыли на Международную космическую станцию, открыв непрерывное присутствие человека на орбите.',
    sourceTitle: 'NASA / Роскосмос: Expedition 1 Mission Summary (2 Nov 2000)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Подтверждено официальными космическими агентствами.',
    linkedCardIds: ['ep-2001-wikipedia'],
    showcaseArtifact: 'Экспедиция-1 МКС (ноябрь 2000)',
  },
  {
    id: 'ep-2000-genome',
    year: 2000,
    dateLabel: '26 июня 2000',
    title: 'Объявление рабочего черновика генома человека',
    track: 'science',
    placeName: 'Международный консорциум HGP',
    lat: 38.9072,
    lon: -77.0369,
    description: 'Проект «Геном человека» (Human Genome Project) и Celera Genomics объявили о завершении рабочего черновика последовательности ДНК человека.',
    sourceTitle: 'Nature / NIH NHGRI Press Archive, 26 June 2000',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Подтверждено публикациями и архивами NIH.',
    linkedCardIds: [],
  },
  {
    id: 'ep-2000-mp3',
    year: 2000,
    dateLabel: '2000',
    title: 'Массовый переход к формату MP3, P2P-обмену и цифровым плеерам',
    track: 'music',
    placeName: 'Глобальная интернет-аудитория',
    lat: null,
    lon: null,
    description: 'В 2000 году сжатие MP3 и широкое распространение домашних ПК привели к резкому росту обмена цифровой музыкой через сеть и пересмотру моделей распространения.',
    sourceTitle: 'IFPI Digital Music Reports / Sterne J., MP3: The Meaning of a Format (2012)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Документированный переход от физических оптических носителей к файлам.',
    linkedCardIds: ['ep-1980-cd', 'ep-2001-ipod'],
    showcaseArtifact: 'Сжатый аудиопоток MP3 (128–320 кбит/с)',
  },
  {
    id: 'ep-2000-dotcom',
    year: 2000,
    dateLabel: 'Март 2000',
    title: 'Пик и начало коррекции индекса NASDAQ («пузырь доткомов»)',
    track: 'economy',
    placeName: 'Нью-Йорк, США / Глобальные рынки',
    lat: 40.7128,
    lon: -74.006,
    description: '10 марта 2000 г. индекс NASDAQ Composite достиг пика (5048.62 пункта), после чего последовала затяжная переоценка технологических компаний.',
    sourceTitle: 'NASDAQ Historical Data Archive (March 2000)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальная биржевая статистика.',
    linkedCardIds: ['ep-2000-city-rf'],
  },
  {
    id: 'ep-2000-city-rf',
    year: 2000,
    dateLabel: '2000',
    title: 'Восстановительный рост после кризиса 1998 г. и высокий износ коммунальной инфраструктуры',
    track: 'everyday',
    placeName: 'Постсоветские города',
    lat: 55.7558,
    lon: 37.6173,
    description: 'В городах конца 1990-х — 2000 г. сочетались двузначная инфляция, недофинансирование ремонта теплосетей 1990-х годов и постепенное сокращение бартерных расчётов.',
    sourceTitle: 'Росстат, Российский статистический ежегодник (2001) — макроуровень; локальные цифры моделируются условно.',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Макроэкономический контекст подтверждён статистикой; точные параметры конкретного города в симуляции являются модельными.',
    linkedCardIds: ['ep-2000-dotcom'],
  },
  {
    id: 'ep-2000-cinema',
    year: 2000,
    dateLabel: '2000',
    title: 'Выход фильмов «Брат 2», «Гладиатор» и «Помни (Memento)»',
    track: 'cinema',
    placeName: 'Москва / Голливуд / Международный прокат',
    lat: 55.7558,
    lon: 37.6173,
    description: 'Культурный срез кино 2000 года: от городского постсоветского криминального эпоса до нелинейного нарратива и масштабных исторических постановок.',
    sourceTitle: 'IMDb / Государственный регистр фильмов (2000)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Даты выхода в прокат подтверждены регистрами.',
    linkedCardIds: [],
  },
  {
    id: 'ep-2000-lit',
    year: 2000,
    dateLabel: '2000',
    title: 'Распространение ранних сетевых литературных журналов и электронных библиотек',
    track: 'literature',
    placeName: 'Рунет / Международная сеть',
    lat: null,
    lon: null,
    description: 'На рубеже 2000 года интернет-библиотеки (например, Lib.ru, работавшая с 1994 г.) и сетевые литературные премии стали заметным каналом чтения.',
    sourceTitle: 'Архивы сетевой литературы / премия «Тенёта-Ринет» (1998–2002)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Подтверждено архивами конкурсов и публикаций.',
    linkedCardIds: [],
  },
  {
    id: 'ep-2000-law',
    year: 2000,
    dateLabel: '2000',
    title: 'Ратификация и обновление правовых норм электронной подписи и цифровой торговли (E-SIGN Act и др.)',
    track: 'law',
    placeName: 'США / ЕС / Международная практика',
    lat: 38.8951,
    lon: -77.0364,
    description: 'В 2000 г. принят закон США E-SIGN Act (30 июня 2000), уравнявший электронные подписи с бумажными в коммерции, а в ЕС — Директива 2000/31/EC об электронной коммерции.',
    sourceTitle: 'US Public Law 106-229 (2000); Directive 2000/31/EC of the European Parliament',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальные законодательные акты 2000 года.',
    linkedCardIds: ['ep-2000-dotcom'],
  },
  {
    id: 'ep-2000-politics',
    year: 2000,
    dateLabel: '2000',
    title: 'Саммит тысячелетия ООН и принятие Декларации тысячелетия',
    track: 'politics',
    placeName: 'Нью-Йорк, штаб-квартира ООН',
    lat: 40.7489,
    lon: -73.968,
    description: 'В сентябре 2000 г. главы государств на Саммите тысячелетия ООН приняли Декларацию тысячелетия (резолюция A/RES/55/2), определившую Цели развития тысячелетия.',
    sourceTitle: 'United Nations General Assembly Resolution A/RES/55/2 (8 September 2000)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальная резолюция Генеральной Ассамблеи ООН.',
    linkedCardIds: [],
  },
  // --- 2001 ---
  {
    id: 'ep-2001-wikipedia',
    year: 2001,
    dateLabel: '15 января 2001',
    title: 'Запуск открытой онлайн-энциклопедии Википедия',
    track: 'technology',
    placeName: 'Глобальная сеть',
    lat: null,
    lon: null,
    description: 'Джимми Уэйлс и Ларри Сэнгер запустили Wikipedia на движке wiki — новую модель коллективного редактирования справочных знаний.',
    sourceTitle: 'Wikipedia Founding History / Sanger L., The Early History of Nupedia and Wikipedia',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Документированная дата запуска (15.01.2001).',
    linkedCardIds: ['ep-2000-iss'],
    showcaseArtifact: 'Открытая wiki-модель знаний (2001)',
  },
  {
    id: 'ep-2001-ipod',
    year: 2001,
    dateLabel: '23 октября 2001',
    title: 'Представление первого плеера iPod (5 ГБ на микродиске)',
    track: 'music',
    placeName: 'Купертино, США',
    lat: 37.323,
    lon: -122.0322,
    description: 'Выпуск портативного цифрового плеера с интерфейсом FireWire закрепил переход от компакт-дисков к карманным цифровым медиатекам.',
    sourceTitle: 'Apple Press Release Archive, October 23, 2001',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальный пресс-релиз анонса.',
    linkedCardIds: ['ep-2000-mp3'],
    showcaseArtifact: 'iPod 1st Gen (5 ГБ HDD)',
  },
  {
    id: 'ep-2001-cinema',
    year: 2001,
    dateLabel: '2001',
    title: 'Премьеры «Унесённых призраками» Миядзаки и первой части «Властелина колец»',
    track: 'cinema',
    placeName: 'Токио / Веллингтон / Международный прокат',
    lat: 35.6762,
    lon: 139.6503,
    description: '2001 год отмечен прорывом в авторской анимации и массовом применении цифровой компьютерной графики и захвата движений в фэнтези-эпопее.',
    sourceTitle: 'Studio Ghibli Official Filmography; Academy Awards Archive (2001–2003)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Подтверждено прокатными архивами.',
    linkedCardIds: [],
  },
  {
    id: 'ep-2001-wto-china',
    year: 2001,
    dateLabel: '11 декабря 2001',
    title: 'Вступление Китая во Всемирную торговую организацию (ВТО)',
    track: 'economy',
    placeName: 'Доха / Пекин',
    lat: 39.9042,
    lon: 116.4074,
    description: 'Присоединение КНР к ВТО стало поворотной точкой в глобальных производственных цепочках и снижении стоимости потребительской электроники.',
    sourceTitle: 'WTO Accession Protocol WT/L/432 (11 December 2001)',
    verificationStatus: 'confirmed_by_source',
    epistemicStatus: 'HISTORICAL_FACT',
    confidenceNote: 'Официальный документ ВТО.',
    linkedCardIds: ['ep-2001-ipod'],
  },
];

export interface EpochsLabState {
  mode: 'year' | 'decade' | 'compare';
  selectedYear: number;
  compareYearB: number;
  trackFilter: EpochTrack | 'all';
  placeFilter: string;
  cards: EpochCard[];
  causalHypotheses: CausalHypothesisLink[];
  personalArchive: PersonalImpression[];
  selectedCardId: string | null;
}

export function createInitialEpochsState(): EpochsLabState {
  return {
    mode: 'year',
    selectedYear: 2000,
    compareYearB: 2001,
    trackFilter: 'all',
    placeFilter: '',
    cards: JSON.parse(JSON.stringify(STARTER_EPOCH_CARDS)) as EpochCard[],
    causalHypotheses: [
      {
        id: 'hyp-cd-mp3',
        fromCardId: 'ep-1980-cd',
        toCardId: 'ep-2000-mp3',
        hypothesisText:
          'Гипотеза причинности: цифровая PCM-кодировка компакт-дисков (1980) создала исходную базу аудиофайлов, что ускорило распространение MP3 к 2000 году.',
        status: 'user_hypothesis',
      },
      {
        id: 'hyp-mp3-ipod',
        fromCardId: 'ep-2000-mp3',
        toCardId: 'ep-2001-ipod',
        hypothesisText:
          'Гипотеза причинности: наличие готовых пользовательских MP3-библиотек в 2000 г. обеспечило быстрый спрос на портативные плееры в 2001 г.',
        status: 'user_hypothesis',
      },
    ],
    personalArchive: [
      {
        id: 'imp-1',
        year: 2000,
        title: 'Личная заметка: контраст технологий и быта 2000 г.',
        note: 'Примечательно, как в одном и том же 2000 году на орбите начала работать МКС и вышел черновик генома, а в быту городов ещё оставались высокий износ сетей 1990-х и медленный dial-up интернет.',
        createdAt: new Date().toISOString(),
      },
    ],
    selectedCardId: 'ep-2000-mp3',
  };
}

export function filterEpochCards(
  cards: EpochCard[],
  opts: {
    mode: EpochsLabState['mode'];
    yearA: number;
    yearB: number;
    track: EpochTrack | 'all';
    placeQuery: string;
  }
): EpochCard[] {
  const pq = opts.placeQuery.trim().toLowerCase();
  return cards.filter((c) => {
    const yearMatch =
      opts.mode === 'year'
        ? c.year === opts.yearA
        : opts.mode === 'decade'
        ? Math.floor(c.year / 10) === Math.floor(opts.yearA / 10)
        : c.year === opts.yearA || c.year === opts.yearB;

    const trackMatch = opts.track === 'all' || c.track === opts.track;
    const placeMatch =
      !pq ||
      c.placeName.toLowerCase().includes(pq) ||
      c.title.toLowerCase().includes(pq) ||
      c.description.toLowerCase().includes(pq);
    return yearMatch && trackMatch && placeMatch;
  });
}

export function importEpochCardsFromJson(rawJson: string): EpochCard[] {
  const parsed = JSON.parse(rawJson) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('JSON импорта карточек эпохи должен быть массивом объектов.');
  }
  return parsed.map((item, i) => {
    const o = item as Record<string, unknown>;
    const year = Number(o.year);
    if (!Number.isSafeInteger(year) || o.year === null || String(o.year).trim() === '' || typeof o.title !== 'string' || !o.title.trim()) {
      throw new Error(`Некорректная запись #${i + 1}: требуется year и title.`);
    }
    const track = (Object.keys(EPOCH_TRACK_LABELS).includes(String(o.track))
      ? String(o.track)
      : 'everyday') as EpochTrack;
    const hasSource = typeof o.sourceTitle === 'string' && o.sourceTitle.trim().length > 0;

    return {
      id: typeof o.id === 'string' ? o.id : `ep-imp-${Date.now()}-${i}`,
      year,
      dateLabel: typeof o.dateLabel === 'string' ? o.dateLabel : String(year),
      title: String(o.title),
      track,
      placeName: typeof o.placeName === 'string' ? o.placeName : 'Место не указано',
      lat: typeof o.lat === 'number' && Number.isFinite(o.lat) ? o.lat : null,
      lon: typeof o.lon === 'number' && Number.isFinite(o.lon) ? o.lon : null,
      description: typeof o.description === 'string' ? o.description : '',
      sourceTitle: hasSource ? String(o.sourceTitle) : 'Демонстрационный/непроверенный материал (источник не указан)',
      verificationStatus: 'unverified',
      epistemicStatus: 'USER_HYPOTHESIS',
      confidenceNote: hasSource ? 'Импортировано с указанием источника.' : 'Импорт без источника: требуется проверка.',
      linkedCardIds: [],
    };
  });
}

export function importEpochCardsFromCsv(csvText: string): EpochCard[] {
  const sep = csvText.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const lines = parse(csvText, { delimiter: sep, skip_empty_lines: true, trim: true, bom: true }) as string[][];
  if (lines.length < 2) throw new Error('Требуются заголовок и хотя бы одна строка.');
  const headers = lines[0].map(h => h.toLowerCase());
  const cards: EpochCard[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i];
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    const year = Number(row.year);
    if (!row.year?.trim() || !Number.isSafeInteger(year) || !row.title?.trim()) {
      throw new Error(`Строка CSV ${i + 1}: обязательны поля year и title.`);
    }
    const hasSource = Boolean(row.sourcetitle || row.source);
    const track = (Object.keys(EPOCH_TRACK_LABELS).includes(row.track)
      ? row.track
      : 'everyday') as EpochTrack;

    cards.push({
      id: `ep-csv-${Date.now()}-${i}`,
      year,
      dateLabel: row.datelabel || String(year),
      title: row.title,
      track,
      placeName: row.placename || row.place || 'Не указано',
      lat: null,
      lon: null,
      description: row.description || '',
      sourceTitle: row.sourcetitle || row.source || 'Демонстрационный/непроверенный материал',
      verificationStatus: 'unverified',
      epistemicStatus: 'USER_HYPOTHESIS',
      confidenceNote: hasSource ? 'Импортировано из CSV с указанием источника.' : 'Требуется проверка источника.',
      linkedCardIds: [],
    });
  }

  return cards;
}
