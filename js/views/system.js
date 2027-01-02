// «Система»: исправность каждого источника по часам, лимиты, сроки и хватает ли данных моделям.

import { getPicks, getStatus } from "../api.js";
import { html, raw, dateLabel, plural } from "../format.js";
import { sayButton } from "../components/say.js";
import { earlyNote, pupilNote, ruleRows, share, winnerNote } from "../lessons.js";
import { live } from "../live.js";
import { queryParam, setQueryParam } from "../router.js";
import { ago, byState, every, firstDone, firstLeft, gigabytes, level, percent, readyBy, serviceName, span, troubles } from "../system.js";

const num = (n) => (n ?? 0).toLocaleString("ru-RU");
const HOUR = 3600000;
const GROUPS = { down: "Не работают", waiting: "Ждут лимита", first: "Идёт первый круг", ok: "Работают", off: "Выключены" };

function part(title, note, body) {
  return html`<section class="part"><header><h2>${title}</h2><p>${note}</p></header><div>${raw(body)}</div></section>`;
}

/** Полоса «занято из»: `mark` — наша граница внутри общего предела. */
function meter(share, mark = null) {
  const full = Math.min(1, share);
  return html`<span class="meter" data-level="${full >= 0.95 ? "high" : "fine"}"><i style="width: ${full * 100}%"></i>${raw(
    mark === null ? "" : html`<u style="left: ${mark * 100}%"></u>`)}</span>`;
}

function echo(source, at) {
  const max = Math.max(...source.hours);
  const total = source.hours.reduce((a, b) => a + b, 0);
  const cells = source.hours.map((n, i) => {
    const from = new Date(Math.floor(at / HOUR) * HOUR - (23 - i) * HOUR).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    return html`<i data-level="${level(n, max)}" title="с ${from}: ${num(n)}"></i>`;
  });
  return html`<span class="echo" role="img" aria-label="За сутки снято ${num(total)}">${raw(cells.join(""))}</span>`;
}

function line(source, at) {
  const total = source.hours.reduce((a, b) => a + b, 0);
  const detail = {
    first: `снято ${percent(firstDone(source))} из ${num(source.rows)}, ${firstLeft(source)}`,
    ok: source.missed ? `пропущено ${num(source.missed)}` : "",
  }[source.state] ?? source.why;
  return html`<tr data-state="${source.state}">
    <th scope="row">${source.title} <small>${every(source.every_h)}</small></th>
    <td>${raw(source.state === "off" ? "" : echo(source, at))}</td>
    <td class="n">${num(total)}</td>
    <td class="n">${source.state === "off" ? "" : ago(source.last, at)}</td>
    <td class="why">${detail}</td></tr>`;
}

function sources(status, at) {
  const head = html`<thead><tr><th>Источник</th><th class="echo-head"><span>сутки назад</span><span>сейчас</span></th><th class="n">За сутки</th><th class="n">Последний раз</th><th></th></tr></thead>`;
  return html`<div class="table-wrap"><table class="grid-table sources">${raw(head)}${raw(
    byState(status.sources).map((g) => html`<tbody><tr class="family" data-state="${g.state}"><th colspan="5" scope="rowgroup"><b class="dot">${GROUPS[g.state]}</b> ${g.rows.length}</th></tr>
      ${raw(g.rows.map((s) => line(s, at)).join(""))}</tbody>`).join(""))}</table></div>`;
}

const KEY = { dead: "ключ не действует", spent: "кредит кончился", ok: "работает" };

function limits(status) {
  const quota = status.limits.map((l) => html`<li><span>${l.title}</span>${raw(meter(l.used / (l.free || l.cap), l.free ? l.cap / l.free : null))}
    <b>${num(l.used)} из ${num(l.cap)}</b>
    <small>${l.free ? `бесплатно дают ${num(l.free)}, берём не больше половины` : "сколько даёт Google, он через программу не сообщает"}; обнулится через ${span(Date.parse(l.resets) - Date.parse(status.at))}</small></li>`);
  const apify = (status.apify || []).map((k, i) => html`<li><span>Apify, ключ ${i + 1}</span>${raw(meter(k.limit ? k.used / k.limit : 0))}
    <b>${k.limit ? `$${k.used.toFixed(2)} из $${k.limit}` : "нет данных"}</b><small>${KEY[k.state] || k.state}${k.back ? `, обновится ${k.back}` : ""}</small></li>`);
  return html`<ul class="meters">${raw([...quota, ...apify].join(""))}</ul>`;
}

function machine(status) {
  const m = status.machine;
  const rows = [
    ["Диск", m.disk_used / m.disk_total, `${gigabytes(m.disk_used)} из ${gigabytes(m.disk_total)}`, `из них база ${gigabytes(m.db)}`],
    ["Память", m.mem_total ? m.mem_used / m.mem_total : 0, `${gigabytes(m.mem_used)} из ${gigabytes(m.mem_total)}`, ""],
    ["Процессор", m.load === null ? 0 : m.load / m.cores, m.load === null ? "неизвестно" : percent(m.load / m.cores), "в среднем за 5 минут"],
  ];
  return html`<ul class="meters">${raw(rows.map(([name, share, text, note]) => html`<li><span>${name}</span>${raw(meter(share))}<b>${text}</b><small>${note}</small></li>`).join(""))}</ul>
    <p>Программа работает ${span(Date.parse(status.at) - Date.parse(status.started))} без перезапуска, версия ${status.commit}.
      Копия данных за день: ${ago(status.copies.day, Date.parse(status.at))}. ПК забирает её раз в день.</p>`;
}

function services(status) {
  const note = (s) => [
    s.first_left ? `первый круг: осталось ${num(s.first_left)}` : "",
    s.rests_until && Date.parse(s.rests_until) > Date.parse(status.at) ? `отдыхает ещё ${span(Date.parse(s.rests_until) - Date.parse(status.at))}` : "",
    s.refused ? `отказов за всё время: ${num(s.refused)}` : "", s.slowed ? "замедлились после отказа" : ""].filter(Boolean).join("; ");
  // Почти пустые сервисы без событий не заслуживают строки: одна фраза на всех.
  const idle = (s) => s.load < 0.02 && !s.refused && !s.rests_until && !s.slowed;
  const quiet = status.services.filter(idle).map((s) => serviceName(s.id));
  return html`<ul class="meters">${raw(status.services.filter((s) => !idle(s)).map((s) => html`<li><span>${serviceName(s.id)}</span>${raw(meter(s.load))}
    <b>${num(s.need)} из ${num(s.room)}</b><small>${note(s)}</small></li>`).join(""))}</ul>
    ${raw(quiet.length ? html`<p>Почти не нагружены и без отказов: ${quiet.join(", ")}.</p>` : "")}`;
}

const ROLE = { decides: ["ok", "Участвует в списке"], facts: ["ok", "Даёт факты для проверок"], off: ["wait", "Пока не участвует"] };

function models(status) {
  const when = (m) => [m.count ? `ответов: ${num(m.count)}` : "", m.day ? `${m.id === "answers" ? "последний" : "училась"} ${dateLabel(m.day)}` : ""].filter(Boolean).join(", ");
  return html`<ul class="models">${raw((status.models || []).map((m) => html`<li data-state="${ROLE[m.role][0]}"><h4>${m.title}</h4>
    <b class="dot">${ROLE[m.role][1]}</b><p>${m.does}</p><p><b>Насколько верить.</b> ${m.trust}</p>${raw(when(m) ? html`<small>${when(m)}</small>` : "")}</li>`).join(""))}</ul>`;
}

function learning(status) {
  return html`<ul class="meters">${raw(status.learning.map((g) => html`<li><span>${g.title}</span>${raw(meter(g.have / g.need))}
    <b>${num(g.have)} из ${num(g.need)} ${g.unit}</b><small>${g.gives}: ${readyBy(g)}</small></li>`).join(""))}</ul>`;
}

const table = (head, rows) => html`<div class="table-wrap"><table class="grid-table taught"><thead><tr>${raw(head.map((h) => html`<th>${h}</th>`).join(""))}</tr></thead><tbody>${raw(rows.join(""))}</tbody></table></div>`;

/** Чему система научилась сама: что пропустила, какие правила сдвинула и куда теперь смотрит. */
function lessons(status, bot) {
  const l = status.lessons;
  if (!l?.studied) return html`<p class="surface__note">Первый урок ещё не прошёл: сервер проводит их раз в сутки.</p>`;
  const { passed, rules, days } = l.studied;
  const back = l.winners.filter((w) => w.back).length;
  const lost = l.winners.filter((w) => w.state === "нет").length;
  const knobs = l.knobs.map((k) => html`<tr><th scope="row">${k.title}</th><td>${k.now}</td><td>${k.moved ? `было: ${k.usual}` : k.held ? "вернули вы, сама не меняет" : "не менялось"}</td>
    <td>${raw(k.moved ? sayButton(bot, `undo_${k.id}`, "Вернуть", "cta--mini") : k.held ? sayButton(bot, `free_${k.id}`, "Разрешить менять", "cta--mini") : "")}</td></tr>`);
  const changes = l.changes.map((c) => html`<li><b>${dateLabel(c.day)}</b> ${c.title}: было «${c.was}», стало «${c.now}». ${c.by === "вы" ? "Решили вы." : c.why}</li>`).join("");
  return part("Кто выстрелил без нас", `За ${days} дней небольшие студии сделали удачные игры по ${l.winners.length} ${plural(l.winners.length, "нашему имени", "нашим именам", "нашим именам")}. Отсеяли ${lost}, из них вернули ${back}.`,
    l.winners.length ? table(["Имя", "Игра", "Установок", "Когда узнали", "Что с именем"], l.winners.slice(0, 40).map((w) => html`<tr data-state="${w.back ? "ok" : ""}"><th scope="row">${w.name}</th><td>${w.game}</td><td class="n">${num(w.installs)}<i> установок</i></td><td>${earlyNote(w.early)}</td><td>${winnerNote(w)}</td></tr>`)) : "Пока никто.")
    + part("Какие правила ошибаются", `Сколько имён каждое правило отсеяло и какая доля потом выстрелила. У прошедших проверки выстрелило ${share(passed)}.`,
      table(["Правило", "Отсеяло", "Выстрелило", "Доля"], ruleRows(rules).map(([title, pair]) => html`<tr><th scope="row">${title}</th><td class="n"><i>отсеяло </i>${num(pair[0])}</td><td class="n"><i>выстрелило </i>${num(pair[1])}</td><td class="n">${share(pair)}</td></tr>`)))
    + part("Что система может изменить сама", "На один шаг в неделю и только если отсеянные побеждают чаще прошедших. Чужие имена и бренды она не пропустит никогда.",
      table(["Правило", "Сейчас", "", ""], knobs) + (changes ? html`<ul class="lines">${raw(changes)}</ul>` : ""))
    + part("Уроки по пропущенным именам", "Имя, которого не знал ни один источник, показывает, куда ещё смотреть.",
      (l.pupils.length ? table(["Имя", "Откуда", "Что дал урок"], l.pupils.map((p) => html`<tr><th scope="row">${p.name}</th><td>${p.why}</td><td>${pupilNote(p)}</td></tr>`)) : "Пропущенных имён пока нет.")
      + (l.classes.length ? html`<ul class="lines">${raw(l.classes.map((c) => html`<li><b>${c.label}</b> теперь смотрим весь этот род, имён: ${num(c.names)}. Научило имя ${c.because}.</li>`).join(""))}</ul>` : ""))
    + part("Кого спрашиваем чаще", "Кто приносит живые имена, получает больше запросов за счёт пустых. Общая квота не растёт.",
      l.pace.length ? table(["Источник", "Чаще", "Реже"], l.pace.map((p) => html`<tr><th scope="row">${p.title}</th><td class="n"><i>чаще </i>${num(p.faster)}</td><td class="n"><i>реже </i>${num(p.slower)}</td></tr>`)) : "Пока поровну: судим после семи опросов каждого.");
}

const chores = (status, at) => html`<div class="table-wrap"><table class="grid-table"><tbody>${raw(
  status.chores.map((c) => html`<tr data-state="${c.error ? "down" : "ok"}"><th scope="row">${c.title[0].toUpperCase() + c.title.slice(1)}</th><td>${c.error ? `не вышло ${ago(c.failed, at)}: ${c.error}` : ago(c.done, at)}</td></tr>`).join(""))}</tbody></table></div>`;

const lines = (rows, line) => html`<ul class="lines">${raw(rows.map(line).join(""))}</ul>`;

/** Вкладки: каждая помещается на один-два экрана и открывается своей ссылкой. */
const TABS = [
  ["sources", "Источники", (s, at) => html`<p class="surface__note">Каждая клетка — час. Чем заметнее цвет, тем больше снято.</p>${raw(sources(s, at))}`],
  ["limits", "Лимиты", (s) => part("Бесплатные квоты", "Сколько взято сегодня. Черта — наша граница.", limits(s))
    + part("Нагрузка на сервисы", "Сколько запросов в сутки нужно и сколько помещается, чтобы нас не заблокировали.", services(s))],
  ["server", "Сервер", (s, at) => part("Машина", "На ней всё работает.", machine(s)) + part("Дела", "Когда каждое сделано последний раз.", chores(s, at))],
  ["models", "Модели", (s) => part("Что решают модели", "Проверки и порядок списка держатся на первых трёх.", models(s))
    + part("Данные для следующих моделей", "Сколько исходов накоплено и когда хватит на обучение.", learning(s))],
  ["lessons", "Чему научилась", (s, at, bot) => lessons(s, bot)],
  ["plans", "Сроки и планы", (s) => part("Сроки", "Что закончится само.", lines(s.deadlines, (d) => html`<li><b>${d.title}: ${dateLabel(d.date)}, осталось ${d.left} дн.</b> ${d.text}</li>`))
    + part("Напоминания", "Что запланировано дальше.", lines(s.reminders, (r) => html`<li><b>${dateLabel(r.date)}</b> ${r.text}</li>`))],
];

function draw([status, bot]) {
  if (!status.at) return html`<div class="alert">Сервер ещё не прислал отчёт${status.trouble ? `: ${status.trouble}` : ""}.</div>`;
  const at = Date.parse(status.at);
  const list = troubles(status);
  const bad = list.filter(([kind]) => kind === "bad").length;
  const verdict = bad ? `${bad} ${plural(bad, "поломка", "поломки", "поломок")}` : list.length ? "Поломок нет" : "Всё исправно";
  const [open, , body] = TABS.find(([id]) => id === queryParam("tab")) || TABS[0];
  return html`
    <section class="verdict" data-bad="${bad > 0}">
      <h2>${verdict}</h2>
      <p>Отчёт ${ago(status.at)}, обновляется сам раз в минуту.</p>
      ${raw(list.length ? html`<ul>${raw(list.map(([kind, text]) => html`<li data-kind="${kind}"><b>${kind === "bad" ? "Сломано" : "Ждёт"}</b> ${text}</li>`).join(""))}</ul>` : "")}
    </section>
    <div class="switch tabs" role="group" aria-label="Что показать">${raw(TABS.map(([id, title]) => html`<button type="button" data-tab="${id}" aria-pressed="${id === open}">${title}</button>`).join(""))}</div>
    ${raw(body(status, at, bot))}`;
}

export async function systemView(mount) {
  mount.insertAdjacentHTML("beforeend", html`<h1 class="view-title">Система</h1><div id="system"></div>`);
  const target = mount.querySelector("#system");
  let repaint = () => {};
  target.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]")?.dataset.tab;
    if (!tab) return;
    setQueryParam("tab", tab, TABS[0][0]);
    repaint();
    target.querySelector(`[data-tab="${tab}"]`)?.focus({ preventScroll: true });
  });
  repaint = (await live(target, () => Promise.all([getStatus(), getPicks().then((p) => p.bot).catch(() => "")]), draw)) || repaint;
}
