// Статистика Play Console в «Моих играх»: каждая игра строкой, внутри графики, страны и откуда приходят.
// Это закрытые данные владельца: страница в Telegram открыта всем, поэтому там раздел только говорит, где их смотреть.

import { bindCharts, chart } from "../components/chart.js";
import { RANGES, STEP, buckets, change, country, rate, sourceName } from "../console.js";
import { html, raw } from "../format.js";

const num = (n) => (n ?? 0).toLocaleString("ru-RU");
const day = (iso) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });
const span = (p) => (p.from === p.to ? day(p.to) : `${day(p.from)} – ${day(p.to)}`);

function facts(g, window) {
  const list = [
    ["Установок всего", num(g.total)],
    [`Установок за ${window} дней`, num(g.last), change(g.last, g.before)],
    [`Удалили за ${window} дней`, num(g.removed)],
    ["Стоит на устройствах сейчас", num(g.active), g.kept === null ? "" : `${Math.round(g.kept * 100)}% от всех установок`],
    ["Оценка", g.rating ? String(g.rating.toFixed(2)).replace(".", ",") : "нет"],
    ...(g.crashes ? [[`Сбоев за ${window} дней`, num(g.crashes[0]), g.crashes[1] ? `и ${num(g.crashes[1])} зависаний` : ""]] : []),
  ];
  return html`<dl class="ready__facts">${raw(list.map(([k, v, note]) => html`<div><dt>${k}</dt><dd>${v}${raw(note ? html`<small>${note}</small>` : "")}</dd></div>`).join(""))}</dl>`;
}

function bars(title, rows) {
  if (!rows.length) return "";
  const most = Math.max(...rows.map((r) => r[1]), 1);
  return html`<section class="split"><h4>${title}</h4><ul class="reasons">${raw(rows.map(([name, n, note]) => html`<li>
    <span>${name}</span><i style="width: ${Math.max(0.5, (100 * n) / most)}%"></i><b>${num(n)}${raw(note ? html` <small>${note}</small>` : "")}</b></li>`).join(""))}</ul></section>`;
}

function body(g, range, window) {
  const { step, points } = buckets(g.days, range);
  return html`${raw(facts(g, window))}
    <div class="charts">${raw(chart(points.map((p) => ({ value: p.installs, label: span(p) })), { title: `Установок ${STEP[step]}` }))}
      ${raw(chart(points.map((p) => ({ value: p.active, label: day(p.to) })), { title: "Стоит на устройствах", kind: "line" }))}</div>
    <div class="splits">${raw(bars(`Страны за ${window} дней`, g.countries.map(([c, n]) => [country(c), n])))}
      ${raw(bars("Откуда пришли установившие", g.sources.map(([s, n, seen]) => [sourceName(s), n, rate(n, seen) && `из зашедших ставят ${rate(n, seen)}`])))}
      ${raw(bars("Что искали в Play за два месяца", g.terms.map(([t, n, seen]) => [t === "Other" ? "редкие слова" : t, n, rate(n, seen) && `из зашедших ставят ${rate(n, seen)}`])))}</div>
    ${raw(g.sources.length ? "" : '<p class="runline">Откуда приходят и что искали, появится после следующего сбора отчётов Google.</p>')}`;
}

/** Общая сумма и список игр. `titles` — названия, которые знает сервер. */
export function consoleSection(target, data, titles) {
  if (data.hidden) {
    target.innerHTML = html`<h2 class="cards-title">Play Console</h2><p class="runline">Установки по дням, удаления, страны и источники видны только в дашборде на ПК: эта страница открыта всему интернету, а статистика ваша.</p>`;
    return;
  }
  if (!data.games.length) return;
  let range = "90";
  const open = new Set([data.games[0].package]);
  const total = (key) => data.games.reduce((n, g) => n + (g[key] || 0), 0);
  const draw = () => {
    const most = Math.max(...data.games.map((g) => g.last), 1);
    target.innerHTML = html`<h2 class="cards-title">Play Console</h2>
      <p class="runline">Данные Google по ${day(data.games.map((g) => g.until).sort().at(-1))}: отчёты отстают на 1–5 дней. Все игры вместе: ${num(total("last"))} установок за ${data.window} дней, ${num(total("total"))} за всё время, сейчас стоит ${num(total("active"))}.</p>
      ${raw(data.broken.length ? html`<div class="alert">Не прочитались отчёты: ${data.broken.join(", ")}.</div>` : "")}
      <div class="switch" role="group" aria-label="За какое время графики">${raw(RANGES.map(([k, v]) => html`<button type="button" data-range="${k}" aria-pressed="${k === range}">${v}</button>`).join(""))}</div>
      <div class="rows console"><div class="rows__head"><span>Игра</span><span class="n">За ${data.window} дней</span><span></span><span>Месяц к месяцу</span></div>
      ${raw(data.games.map((g) => html`<details class="row" data-package="${g.package}" ${open.has(g.package) ? "open" : ""}>
        <summary><b>${titles[g.package] || g.title}</b><span class="n">${num(g.last)}</span><span class="console__bar"><i style="width: ${(100 * g.last) / most}%"></i></span><span>${change(g.last, g.before) || `вышла ${day(g.first)}`}</span></summary>
        <div class="row__body">${raw(open.has(g.package) ? body(g, range, data.window) : "")}</div></details>`).join(""))}</div>`;
  };
  target.addEventListener("click", (event) => {
    const chosen = event.target.closest("[data-range]")?.dataset.range;
    if (chosen === undefined) return;
    range = chosen;
    draw();
    target.querySelector(`[data-range="${chosen}"]`).focus({ preventScroll: true });
  });
  // Графики рисуем только у раскрытых: тринадцать игр сразу — это тысячи столбиков.
  target.addEventListener("toggle", (event) => {
    const game = data.games.find((g) => g.package === event.target.dataset.package);
    if (!game) return;
    if (event.target.open) open.add(game.package);
    else open.delete(game.package);
    const place = event.target.querySelector(".row__body");
    if (event.target.open && !place.innerHTML) place.innerHTML = body(game, range, data.window);
  }, true);
  bindCharts(target);
  draw();
}
