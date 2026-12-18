// Тихий доход (2026-12-03): чистая логика раздела — без DOM, чтобы проверять тестами.
//
// Файл `data/quiet_top.json` — таблица (`cols` + `rows`): все тренды базы по ожидаемому темпу
// новой игры, установок в месяц за многомесячную жизнь. Порядок задаёт код (trendhunter/quiet_tail.py),
// здесь он не меняется: фильтр только прячет строки, место в общем топе остаётся видно.

export const BY_LABELS = {
  игры: "по своим старым играм",
  похожие: "игр с именем нет — по похожим",
  средняя: "данных нет — средняя оценка",
};

/** Строки-объекты с местом в общем топе (1…N). Пустой или битый файл — пустой список. */
export function quietRows(payload) {
  const cols = Array.isArray(payload?.cols) ? payload.cols : [];
  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  return rows.map((values, i) => {
    const row = { rank: i + 1 };
    cols.forEach((col, j) => {
      row[col] = values[j];
    });
    row.flags = Array.isArray(row.flags) ? row.flags : [];
    return row;
  });
}

function fold(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Пометки прав: чужая марка или имя, занятое крупной студией. Риск удаления игры из Play — решает
 * владелец (Tung Tung Sahur с «бренд/персонаж» набрал 146K), поэтому это фильтр, а не отсев. */
export const RIGHTS_FLAGS = ["бренд/персонаж", "занято гигантом", "чужая игра со стрима", "официальный порт"];

export function hasRightsFlag(row) {
  return (row.flags || []).some((f) => RIGHTS_FLAGS.some((p) => String(f).startsWith(p)));
}

/**
 * Фильтр: `query` — часть имени (регистр, пробелы, дефисы и «ё» не важны: «мусор дроп» найдёт
 * «MusorDrop» только если так написано — транслит не угадываем), `by` — «all» или ключ BY_LABELS,
 * `alive` — только живые (упоминания за последние недели), `clean` — только без пометок прав.
 */
export function filterQuiet(rows, { query = "", by = "all", alive = false, clean = false } = {}) {
  const q = fold(query);
  return rows.filter(
    (r) =>
      (!q || fold(r.name).includes(q) || fold(r.slug).includes(q)) &&
      (by === "all" || r.by === by) &&
      (!alive || Boolean(r.alive)) &&
      (!clean || !hasRightsFlag(r)),
  );
}

/** Пометки для показа: «волна закрыта» — про вход в свежую волну, к хвосту не относится. */
export function quietNotes(row) {
  const notes = row.flags.filter((f) => !String(f).startsWith("волна закрыта"));
  if (row.variant_of) notes.push(`вариант «${row.variant_of}»`);
  return [...new Set(notes)];   // вариант бывает и в пометках модели, и у оценки хвоста
}

/** «12 345» — число установок с пробелом-разделителем тысяч. */
export function installs(n) {
  return Math.round(Number(n) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
