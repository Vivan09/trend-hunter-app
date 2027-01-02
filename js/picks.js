// «Делай сейчас» (2026-12-30): чистая логика раздела — без DOM. Список, порядок и причины считает
// сервер (trendhunter/server/picks.py), здесь только слова и ссылки.

export const STALE_HOURS = 24;

/** «165 тыс.», «1,2 млн» — объём запросов человеку, а не машине. */
export function volume(n) {
  const value = Number(n);
  if (n === null || n === undefined || !Number.isFinite(value)) return "неизвестно";
  const short = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
  if (value >= 1e6) return `${short(value / 1e6)} млн`;
  if (value >= 1e4) return `${Math.round(value / 1e3)} тыс.`;
  return value >= 1e3 ? `${short(value / 1e3)} тыс.` : String(Math.round(value));
}

/** Почему «не то». Порядок — как в trendhunter/server/owner.py: наружу уходит номер. */
export const REASONS = ["есть конкуренты", "права", "скучно", "не верю в спрос", "сложно сделать"];

/** Ссылка, которая открывает бота с командой. Имя бота неизвестно или команда не влезает в метку — ссылки нет. */
export function sayLink(bot, text) {
  return bot && /^[A-Za-z0-9_]+$/.test(bot) && /^[A-Za-z0-9_-]{1,64}$/.test(text || "") ? `https://t.me/${bot}?start=${text}` : "";
}

/** Команда «добавить имя». Пусто — добавлять нечего. */
export function addCommand(name) {
  const clean = String(name || "").trim().replace(/\s+/g, " ");
  const code = btoa(String.fromCharCode(...new TextEncoder().encode(clean))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return code && `add_${code}`;
}

/** Ссылка, которая добавляет имя: бот получает его сразу. Метка `start` вмещает 64 знака, длинное имя уходит текстом. */
export function addLink(bot, name) {
  const command = addCommand(name);
  if (!command || !bot || !/^[A-Za-z0-9_]+$/.test(bot)) return "";
  return sayLink(bot, command) || `https://t.me/${bot}?text=${encodeURIComponent(String(name).trim().replace(/\s+/g, " "))}`;
}

/** Сколько часов списку; null — времени нет. */
export function ageHours(at, now = Date.now()) {
  const then = Date.parse(at || "");
  return Number.isNaN(then) ? null : Math.max(0, (now - then) / 3600000);
}

/** Предупреждение о старом списке. Молча показывать вчерашнее как сегодняшнее нельзя. */
export function staleNote(at, now = Date.now()) {
  const hours = ageHours(at, now);
  if (hours === null) return "Сервер ещё не прислал ни одного списка: раздел оживёт после его запуска.";
  if (hours <= STALE_HOURS) return "";
  const days = Math.floor(hours / 24);
  return `Списку ${days} дн.: сервер давно не присылал новый. Перед решением проверьте имя заново.`;
}

/** Когда выйти со взятым именем: дата и сколько осталось. */
export function shipBy(ship, now = Date.now()) {
  const day = Date.parse(ship || "");
  if (Number.isNaN(day)) return "";
  const left = Math.ceil((day - now) / 86400000);
  const date = new Date(day).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  return left >= 0 ? `до ${date}, осталось ${left} дн.` : `был ${date}, просрочено на ${-left} дн.`;
}

/** Срок волны: до какого дня держится спрос. */
export function deadline(row, now = Date.now()) {
  if (row.window === null || row.window === undefined) return "";
  const end = new Date(now + row.window * 86400000);
  return `спрос держится до ${end.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" })}`;
}

/** «100,000,000+» → «100 млн+» */
function atLeast(installs) {
  const n = Number(String(installs).replace(/[^0-9]/g, ""));
  return /^[\d,.\s]+\+$/.test(installs) ? `${volume(n)}+` : installs;
}

/** Что Play показывает по этому имени: видно, занят ли запрос по смыслу, даже если названия другие. */
export function shownNow(row) {
  if (!row.shown) return "";
  return row.shown.apps.map(([title, installs]) => `«${title}»${installs ? ` ${atLeast(installs)}` : ""}`).join(", ") || "ничего";
}

/** Поиск готовой 3D-модели: сайт запрещает автосбор, поэтому только ссылка для человека. */
export function modelLink(name) {
  return `https://sketchfab.com/search?q=${encodeURIComponent(name)}&type=models`;
}

export const CHECK_NAMES = {
  name: "Имя", free: "Название свободно", near: "Запрос не забирают другие", rights: "Права",
  intent: "Ищут игру", life: "Срок спроса", meaning: "Ищут именно это", origin: "Происхождение", idea: "Понятна игра",
};

/** Те же проверки, когда имя их не прошло. */
export const FAIL_NAMES = {
  name: "Обычные слова, а не имя", free: "Игра с этим именем уже есть", near: "Запрос забирают другие игры", rights: "Чужой бренд, игра или человек",
  intent: "Игру с этим именем не ищут", life: "Спрос скоро упадёт", meaning: "Под этим словом ищут другое", origin: "Плохое происхождение", idea: "Не ясно, какую игру делать",
};

/** Причины отсева по убыванию: [«Чужой бренд…», 14864]. */
export function reasonRows(reasons) {
  return Object.entries(reasons || {})
    .map(([id, n]) => [FAIL_NAMES[id] || id, n])
    .sort((a, b) => b[1] - a[1]);
}

/** Сравнение со своей известной игрой того же возраста. */
export function versus(value) {
  if (value === null || value === undefined) return "сравнивать рано";
  if (value >= 1.1) return `в ${String(Math.round(value * 10) / 10).replace(".", ",")} раза лучше Ronaldo Siuu`;
  if (value >= 0.9) return "вровень с Ronaldo Siuu";
  return `${Math.round(value * 100)}% от Ronaldo Siuu`;
}

export function placeLabel(place) {
  return place ? `${place}-е место` : "не видно в поиске";
}

/** Что снимет каждую незакрытую проверку. */
const WHAT_NEXT = {
  name: "имя", free: "нет ли игры с этим именем в других странах", near: "кто стоит в поиске Play", rights: "чьё это имя",
  intent: "ищут ли игру", life: "сколько проживёт спрос", meaning: "то ли это ищут", origin: "откуда имя", idea: "какая это игра",
};

export function whatNext(ids) {
  return (ids || []).map((id) => WHAT_NEXT[id] || id).join(", ");
}

/** Категории: как долго имя будут искать. Решает сервер (check.shelf), здесь слова. */
export const SHELVES = {
  годами: { title: "Ищут годами", note: "Спрос ровный, и через год он почти наверняка останется. Срок считает модель, а не календарь: имя может быть и молодым." },
  держится: { title: "Пока держатся", note: "Сейчас ищут ровно, но удержится ли спрос целый год, неясно." },
  сезон: { title: "Сезонные", note: "Спрос возвращается каждый год в одни и те же месяцы. Указано, к какому дню выпустить игру." },
  волна: { title: "Волны", note: "Спрос новый и быстро уйдёт. Указано, до какого дня он держится." },
  свежее: { title: "Свежие", note: "В Play игру уже ищут, но Google спрос ещё не показывает. Риск выше." },
};

/** Вкладки в порядке сервера. Имена без измеренного срока вкладки не имеют: их видно в базе. */
export function shelfTabs(data) {
  return (data.shelves || []).filter((s) => SHELVES[s.id]).map((s) => ({ ...s, title: SHELVES[s.id].title }));
}

/** Готовые имена категории, лучшие первыми. */
export function shelfRows(data, shelf) {
  return [...(data.now || []), ...(data.more || []), ...(data.fresh || [])].filter((r) => r.shelf === shelf);
}

const IN_MONTH = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];

/** Когда выпускать игру на сезонное имя. */
export function seasonNote(row) {
  if (!row.season) return "";
  const day = new Date(row.season.release).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `к ${day}: в ${IN_MONTH[row.season.month - 1]} ищут до ${volume(row.season.peak)} в месяц`;
}

/** Слои воды одной категории: сколько имён ждёт одной проверки, двух, трёх… и ближайшие из них. Мелкие слои первыми. */
export function depths(data, shelf, show = 12) {
  return Object.entries((data.shelves || []).find((s) => s.id === shelf)?.depths || {})
    .map(([left, count]) => ({ left: Number(left), count }))
    .sort((a, b) => a.left - b.left)
    .map((d) => ({ ...d, rows: (data.closest || []).filter((r) => r.shelf === shelf && r.missing.length === d.left).slice(0, show) }));
}

/** Поиск Play для человека: посмотреть своими глазами, занято ли имя. */
export function playSearch(name) {
  return `https://play.google.com/store/search?c=apps&q=${encodeURIComponent(name)}`;
}

/** График интереса за год в Google Trends. */
export function trendsLink(name) {
  return `https://trends.google.com/trends/explore?date=today%2012-m&hl=ru&q=${encodeURIComponent(name)}`;
}
