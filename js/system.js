// «Система» (2026-12-31): чистая логика исправности и лимитов — без DOM. Числа считает сервер
// (trendhunter/server/status.py), здесь только слова, уровни и порядок.

import { plural } from "./format.js";

const DAY = 86400000;

export const STATES = {
  down: "не работает", waiting: "ждёт лимита", first: "первый круг", ok: "работает", off: "выключен",
};
const ORDER = Object.keys(STATES);

const SERVICES = {
  "play.google.com": "Google Play", "play-sitemap": "Карта сайта Play", "suggestqueries.google.com": "Подсказки Play и YouTube", "trends.google.com": "Google Trends",
  "t.me": "Telegram", "www.googleapis.com": "YouTube", "youtube-search": "Поиск YouTube", "youtube-stats": "Просмотры YouTube", "itunes.apple.com": "App Store",
  "store.steampowered.com": "Steam", "www.myinstants.com": "MyInstants", "api.apify.com": "Apify", "games.roblox.com": "Roblox", tiktok: "TikTok",
  "knowyourmeme.com": "Know Your Meme", "twitch-live": "Эфиры Twitch", "twitch-irc": "Чаты Twitch", twitch: "Twitch", "dumps.wikimedia.org": "Википедия", "query.wikidata.org": "Wikidata",
};

export const serviceName = (id) => SERVICES[id] || id;

/** Файл сервера старше этого — сам сервер, скорее всего, стоит: он пишет каждые две минуты. */
export const STALE_MINUTES = 15;

/** «3 мин», «5 ч», «2 дн.» */
export function span(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} ч` : `${Math.round(hours / 24)} дн.`;
}

export function ago(iso, now = Date.now()) {
  const at = Date.parse(iso || "");
  if (Number.isNaN(at)) return "ещё ни разу";
  return now - at < 60000 ? "только что" : `${span(now - at)} назад`;
}

/** Срок в часах и днях: «каждые 5 мин», «раз в 3 ч», «раз в 14 дн.» */
export function every(hours) {
  if (!hours) return "";
  if (hours < 1) return `каждые ${Math.round(hours * 60)} мин`;
  if (hours === 1) return "каждый час";
  if (hours === 24) return "раз в сутки";
  return hours < 48 ? `раз в ${Math.round(hours)} ч` : `раз в ${Math.round((hours / 24) * 10) / 10} дн.`.replace(".5", ",5");
}

/** Насыщенность часа от 0 до 4. Логарифм: у одного источника 1 страница в час, у другого тысяча. */
export function level(n, max) {
  if (!n || !max) return 0;
  return Math.max(1, Math.ceil((4 * Math.log(n + 1)) / Math.log(max + 1)));
}

/** Сколько рядов первого круга уже снято, 0…1. */
export function firstDone(source) {
  return source.rows ? (source.rows - source.never) / source.rows : 0;
}

/** Источники по состоянию: сначала то, что требует внимания. Пустые группы не показываем. */
export function byState(sources) {
  return ORDER
    .map((state) => ({ state, rows: (sources || []).filter((s) => s.state === state).sort((a, b) => a.family.localeCompare(b.family, "ru") || a.title.localeCompare(b.title, "ru")) }))
    .filter((g) => g.rows.length);
}

/** Всё, что требует внимания, словами. `bad` — сломано, `wait` — скоро станет бедой или ждёт срока. */
export function troubles(status, now = Date.now()) {
  const out = [];
  const age = now - Date.parse(status.at || "");
  if (status.trouble) out.push(["bad", `Дашборд не достучался до сервера: ${status.trouble}. Ниже последнее, что известно.`]);
  if (age > STALE_MINUTES * 60000) out.push(["bad", `Последний отчёт сервера пришёл ${ago(status.at, now)}: возможно, сервер стоит.`]);
  for (const s of status.sources || []) {
    if (s.state === "down") out.push(["bad", `${s.title}: не собирается, последний раз ${ago(s.last, now)}${s.why ? `. ${s.why}` : ""}`]);
    if (s.state === "waiting") out.push(["wait", `${s.title}: ${s.why || "ждёт лимита"}`]);
  }
  for (const c of status.chores || []) if (c.error) out.push(["bad", `Дело «${c.title}» не выполнилось: ${c.error}`]);
  if (status.update?.error) out.push(["bad", `Обновление кода не прошло: ${status.update.error}`]);
  if (status.publish?.error) out.push(["bad", `Отправка данных не прошла: ${status.publish.error}`]);
  for (const s of status.services || []) {
    // Пауза из-за кредита уже названа у самого источника.
    const told = (status.sources || []).some((x) => ["waiting", "down"].includes(x.state) && s.kinds?.includes(x.id));
    if (!told && s.rests_until && Date.parse(s.rests_until) > now) out.push(["wait", `${serviceName(s.id)}: пауза, продолжим через ${span(Date.parse(s.rests_until) - now)}`]);
    if (s.load > 1) out.push(["wait", `${serviceName(s.id)}: нужно больше запросов, чем помещается в сутки, часть имён снимается реже`]);
  }
  const m = status.machine || {};
  if (m.disk_total && m.disk_used / m.disk_total > 0.8) out.push(["bad", `Диск занят на ${percent(m.disk_used / m.disk_total)}`]);
  for (const d of status.deadlines || []) {
    if (d.left <= 14) out.push([d.left <= 3 ? "bad" : "wait", `${d.title}: осталось ${d.left} ${plural(Math.abs(d.left), "день", "дня", "дней")}`]);
  }
  return out.sort((a, b) => (a[0] === b[0] ? 0 : a[0] === "bad" ? -1 : 1));
}

/** Сколько займёт остаток первого круга при нынешней скорости. */
export function firstLeft(source) {
  if (!source.never) return "";
  // Дольше двух месяцев — значит, до него почти не доходит очередь, а не «работать 3 года».
  return source.first_hours && source.first_hours < 1440 ? `ещё около ${span(source.first_hours * 3600000)}` : "ждёт своей очереди";
}

export function percent(x) {
  return `${Math.round(x * 100)}%`;
}

export function gigabytes(n) {
  if (n === null || n === undefined) return "неизвестно";
  const gb = n / 1e9;
  return gb < 1 ? `${Math.round(n / 1e6)} МБ` : `${String(Math.round(gb * 10) / 10).replace(".", ",")} ГБ`;
}

/** Когда при нынешнем темпе накопится нужное. Исход «игры» и «имени» созревает месяц после появления. */
export function readyBy(goal, now = Date.now()) {
  if (goal.have >= goal.need) return "уже хватает";
  if (!goal.per_month) return "пока не копится";
  const wait = ((goal.need - goal.have) / goal.per_month) * 30 + (goal.unit === "дней" ? 0 : 30);
  if (wait > 730) return "при нынешнем темпе — больше двух лет";
  const day = new Date(now + wait * DAY);
  return wait < 45
    ? `около ${day.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`
    : `примерно ${day.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}`;
}
