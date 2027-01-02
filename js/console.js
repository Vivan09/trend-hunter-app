// Play Console: чистая логика — без DOM. Сводку считает trendhunter/outputs/console.py, здесь отрезок, корзины и слова.

export const RANGES = [["30", "30 дней"], ["90", "3 месяца"], ["365", "год"], ["0", "всё время"]];
const BARS = 100;      // больше столбиков на экране не различить: складываем дни в недели и месяцы

/** Дни за последние `range` дней, сложенные по `step` дней, чтобы столбиков было не больше ста.
 * Установки и удаления складываются, «стоит на устройствах» — последнее значение корзины. */
export function buckets(days, range) {
  const part = Number(range) ? days.slice(-Number(range)) : days;
  const step = [1, 7, 30].find((s) => part.length / s <= BARS) || 90;
  const out = [];
  // Корзины считаем от конца: последняя всегда полная и сравнима с остальными.
  for (let end = part.length; end > 0; end -= step) {
    const cut = part.slice(Math.max(0, end - step), end);
    const sum = (i) => cut.reduce((n, r) => n + (r[i] || 0), 0);
    out.unshift({ from: cut[0][0], to: cut.at(-1)[0], installs: sum(1), removed: sum(2), active: cut.map((r) => r[3]).filter((v) => v !== null && v !== undefined).at(-1) ?? null, days: cut.length });
  }
  return { step, points: out };
}

export const STEP = { 1: "в день", 7: "за неделю", 30: "за 30 дней", 90: "за 90 дней" };

/** Как изменился месяц к прошлому: «на 40% больше», «втрое меньше» не пишем — только проценты. */
export function change(now, before) {
  if (before === null || before === undefined) return "";
  if (!before) return now ? "месяцем раньше не было ни одной" : "";
  const part = Math.round(((now - before) / before) * 100);
  return part ? `на ${Math.abs(part)}% ${part > 0 ? "больше" : "меньше"}, чем месяцем раньше` : "столько же, сколько месяцем раньше";
}

const REGION = typeof Intl !== "undefined" && Intl.DisplayNames ? new Intl.DisplayNames(["ru"], { type: "region" }) : null;

/** «EG» → «Египет». */
export function country(code) {
  try {
    return (/^[A-Z]{2}$/.test(code) && REGION?.of(code)) || code;
  } catch {
    return code;
  }
}

const SOURCES = { "Google Play search": "поиск Play", "Google Play explore": "рекомендации Play", "Third-party referrals": "ссылки с других сайтов", Other: "остальное" };
export const sourceName = (id) => SOURCES[id] || id;

/** Сколько из зашедших на страницу поставили игру. */
export function rate(installed, visited) {
  return visited ? `${Math.round((100 * installed) / visited)}%` : "";
}
