// «База»: чистая логика — без DOM. Список и причины считает сервер (picks.table), здесь поиск, отбор и порядок.

import { looked, unpackRivals } from "./rivals.js";
import { searchRows } from "./search/match.js";

const CYR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", і: "i", ї: "i", є: "e", ґ: "g" };

/** Одно имя во всех написаниях: «Мусор дроп», «musor drop», «MusorDrop», «#мусордроп». */
export function nameKey(text) {
  const plain = String(text || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "");
  // Кириллица раньше ударений: «й» и «ё» — буквы, а в «Silbón» ударение не мешает искать.
  return [...plain].map((c) => CYR[c] ?? c).join("").normalize("NFD").replace(/\p{M}/gu, "");
}

export const STATES = { взято: "Взяли", готово: "Готовы", спорно: "Решать вам", ждёт: "Проверяются", нет: "Не прошли" };

/** Строки сервера с ключом поиска: ключ считается один раз, а не на каждую букву запроса. */
export function unpack(base) {
  return (base.rows || []).map((cells) => {
    const row = Object.fromEntries(base.cols.map((c, i) => [c, cells[i]]));
    return { ...row, key: nameKey(row.name), marks: base.checks.map((id, i) => [id, row.checks[i]]), rivals: unpackRivals(base.rival_cols, row.rivals) };
  });
}

/** Совпадения: точные, с начала, внутри. Ничего нет — похожие с опечаткой, и об этом сказано в `guess`. */
export function find(rows, query) {
  const wanted = nameKey(query);
  if (!wanted) return { rows, guess: false };
  const rank = (r) => (r.key === wanted ? 0 : r.key.startsWith(wanted) ? 1 : 2);
  const hits = rows.filter((r) => r.key.includes(wanted)).sort((a, b) => rank(a) - rank(b));
  if (hits.length) return { rows: hits, guess: false, exact: hits[0].key === wanted };
  return { rows: searchRows(rows, query, { field: "name" }).map((m) => m.row), guess: true };
}

const BY = {
  near: null,         // порядок сервера: готовые, потом те, кому меньше осталось
  demand: (a, b) => (b.demand ?? -1) - (a.demand ?? -1),
  new: (a, b) => (b.first || "").localeCompare(a.first || ""),
  name: (a, b) => a.name.localeCompare(b.name, "ru"),
};
export const ORDERS = { near: "ближе к готовности", demand: "по спросу", new: "сначала новые", name: "по алфавиту" };

/** Конкуренты словами. «Пока никого» — свой магазин посмотрели, другие страны ещё нет. */
export const NICHES = {
  никого: "никого не видно", пусто: "никого нет ни в одной стране", есть: "от одного до трёх", слабый: "есть, почти не набирают",
  средний: "есть, набирают понемногу", сильный: "есть, набирают хорошо", занято: "больше трёх", "?": "не проверено",
};

function besides(r, niche) {
  const kind = r.niche || (looked(r) ? "пока" : "?");
  if (niche === "никого") return kind === "пусто" || kind === "пока";
  return kind === niche || (r.niche === "есть" && r.strength === niche);
}

const failed = (r) => r.marks.filter(([, m]) => m === "-").map(([id]) => id);

/** Отбор: всё складывается. Категория «?» — срок ещё не измерен; `single` — мешает ровно одна причина;
 * `own` — «hide» без своих игр, «only» только свои, «asked» — имена, которые добавил владелец, «liked» — которые ему понравились. */
export function pick(rows, { state = "", reason = "", shelf = "", niche = "", min = 0, own = "", single = "", order = "near" } = {}) {
  const kept = rows.filter((r) => (!state || r.state === state) && (!shelf || (r.shelf || "?") === shelf) && (!niche || besides(r, niche))
    && (!Number(min) || (r.demand || 0) >= Number(min)) && (!own || (own === "asked" || own === "liked" ? Boolean(r[own]) : Boolean(r.own) === (own === "only")))
    && (!single || failed(r).length === 1) && (!reason || failed(r).includes(reason)));
  return BY[order] ? [...kept].sort(BY[order]) : kept;
}

/** Сколько имён в каждом состоянии. */
export function counts(rows) {
  const out = Object.fromEntries(Object.keys(STATES).map((s) => [s, 0]));
  for (const r of rows) out[r.state] += 1;
  return out;
}
