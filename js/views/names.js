// «Имена» — главный раздел: столб воды. На поверхности имена, прошедшие все проверки, глубже те,
// кому не хватает одной, двух, трёх, на дне отсеянные с причинами. Вкладки — категории по сроку спроса
// (просьба владельца 2026-12-31): «Ищут годами» и остальные.

import { getPicks, getStatus, isReadOnly } from "../api.js";
import { answers } from "../components/say.js";
import { rivalsTable } from "../components/rivals.js";
import { html, raw, plural } from "../format.js";
import { live } from "../live.js";
import { CHECK_NAMES, SHELVES, deadline, depths, modelLink, playSearch, reasonRows, seasonNote, shelfRows, shelfTabs, shipBy, shownNow, sayLink, staleNote, volume, whatNext } from "../picks.js";
import { nicheNote } from "../rivals.js";
import { navigate, queryParam, setQueryParam } from "../router.js";
import { ago, firstLeft } from "../system.js";

const ASK = [["take", "Беру", ""], ["like", "Нравится", "cta--ghost"], ["no", "Не то", "cta--ghost"]];
const QUICK = [["like", "Нравится", "cta--mini"], ["no", "Не то", "cta--mini"]];
const num = (n) => (n || 0).toLocaleString("ru-RU");
const names = (n) => `${num(n)} ${plural(n, "имя", "имени", "имён")}`;

/** В длинных списках кнопки только на ПК: на телефоне каждая уводила бы в Telegram, для этого есть «Оценить имена». */
const quick = (row) => (isReadOnly() ? "" : answers("", row, QUICK));

function checks(row) {
  const mark = { true: ["✓", "да"], false: ["✕", "нет"], null: ["?", "не проверено"] };
  return html`<ul class="checks">${raw(
    row.checks.map((c) => html`<li data-ok="${String(c.ok)}"><span class="checks__mark" aria-label="${mark[c.ok][1]}">${mark[c.ok][0]}</span>
      <span><b>${CHECK_NAMES[c.id] || c.id}.</b> ${c.why}</span></li>`).join(""),
  )}</ul>`;
}

/** Готовое имя: всё, что нужно для решения, без раскрытия. */
function ready(row, bot, list = ASK) {
  const life = row.checks.find((c) => c.id === "life")?.why;
  const facts = [
    ["Какая игра", row.formats?.join(", ") || "не ясно"],
    ["Ищут в месяц", volume(row.demand)],
    ["Срок спроса", [life, deadline(row)].filter(Boolean).join("; ") || "не измерен"],
    ["Ищут ли игру", row.checks.find((c) => c.id === "intent")?.why || "не измерено"],
    ["Конкуренты", nicheNote(row)],
    ["Play сейчас показывает", shownNow(row) || "нет замера"],
    ...(row.season ? [["Когда выпускать", seasonNote(row)]] : []),
    ...(row.ship ? [["Выйти", shipBy(row.ship)]] : []),
    ...(row.signs?.length ? [["Ещё видно", row.signs.join("; ")]] : []),
  ];
  return html`<article class="ready">
    <h3 class="ready__name">${row.name}</h3>
    <dl class="ready__facts">${raw(facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`).join(""))}</dl>
    ${raw(rivalsTable(row))}
    ${raw(row.risks?.length ? html`<p class="ready__risk"><b>Проверьте сами:</b> ${row.risks.join("; ")}</p>` : "")}
    ${raw(answers(bot, row, list))}
    <details data-keep="${row.slug}"><summary>Все проверки</summary>${raw(checks(row))}
      <p><a href="${modelLink(row.name)}" target="_blank" rel="noopener">Поискать 3D-модель на Sketchfab</a></p></details>
  </article>`;
}

function group(title, note, rows, bot, list) {
  if (!rows?.length) return "";
  return html`<section class="ready-group">${raw(title ? html`<h2>${title}</h2>` : "")}${raw(note ? html`<p>${note}</p>` : "")}
    <div class="readies">${raw(rows.map((r) => ready(r, bot, list)).join(""))}</div></section>`;
}

/** Почему наверху пусто и когда это изменится. */
function whyEmpty(status) {
  const search = status?.sources?.find((s) => s.id === "play_search");
  if (!search?.never) return "";
  return `Сервер ещё ищет имена в Google Play первый раз: осталось ${num(search.never)}, ${firstLeft(search)}. Потом лучшие проверит в других странах. Ближайшие к готовности идут вне очереди.`;
}

const toPlay = (name) => html`<a href="${playSearch(name)}" target="_blank" rel="noopener" title="Посмотреть в Google Play">${name}</a>`;

const toBase = (shelf, state = "ждёт") => `#/base?state=${state}&shelf=${shelf}`;

/** Слой с именами показываем, только если до готовности осталось две проверки или меньше: дальше — сырьё. */
function layer(d, shelf) {
  return html`<details class="layer" data-depth="${d.left}" data-keep="depth-${d.left}" open>
    <summary class="layer__head"><h2>${d.left === 1 ? "Осталась одна проверка" : "Осталось две проверки"}</h2><span>${names(d.count)}</span></summary>
    <ul class="layer__names">${raw(d.rows.map((r) => html`<li>
      <b>${raw(toPlay(r.name))}</b>
      <span class="n">${r.demand ? `${volume(r.demand)} в месяц` : "спрос не измерен"}</span>
      <span>${r.rivals?.length ? nicheNote(r) : r.formats?.join(", ") || ""}</span>
      <span>узнать: ${whatNext(r.missing)}</span>${raw(quick(r))}</li>`).join(""))}</ul>
    ${raw(d.rows.length < d.count ? html`<p class="layer__rest"><a href="${toBase(shelf)}">Остальные ${num(d.count - d.rows.length)} в базе</a></p>` : "")}</details>`;
}

function water(data, shelf) {
  const all = depths(data, shelf);
  const deep = all.filter((d) => d.left > 2).reduce((n, d) => n + d.count, 0);
  return html`${raw(all.filter((d) => d.left <= 2).map((d) => layer(d, shelf)).join(""))}
    ${raw(deep ? html`<section class="layer" data-depth="4"><div class="layer__head"><h2>Ещё проверяются</h2><span>${names(deep)}: рано показывать. <a href="${toBase(shelf)}">Посмотреть в базе</a></span></div></section>` : "")}`;
}

/** Имени мешает одна причина, и та — суждение. Система его не хоронит: решает владелец. */
function moot(data, shelf) {
  const rows = (data.disputed || []).filter((r) => r.shelf === shelf && !r.missing.includes("rights"));
  if (!rows.length) return "";
  return html`<details class="layer" data-depth="3" data-keep="moot">
    <summary class="layer__head"><h2>Решать вам</h2><span>${names(rows.length)}: мешает одна причина, и она спорная</span></summary>
    <ul class="layer__names">${raw(rows.map((r) => html`<li><b>${raw(toPlay(r.name))}</b>
      <span class="n">${r.demand ? `${volume(r.demand)} в месяц` : "спрос не измерен"}</span>
      <span>${nicheNote(r)}</span><span>${r.why}</span>${raw(quick(r))}</li>`).join(""))}</ul>
    <p class="layer__rest"><a href="${toBase(shelf, "спорно")}">Все спорные в базе</a></p></details>`;
}

function bottom(data) {
  const total = data.totals?.["отсеяно"] || 0;
  const reasons = reasonRows(data.reasons);
  const most = Math.max(1, ...reasons.map(([, n]) => n));
  return html`<details class="layer" data-depth="6" data-keep="bottom">
    <summary class="layer__head"><h2>Дно: не прошли</h2><span>${names(total)}</span></summary>
    <ul class="reasons" aria-label="Почему не прошли; у одного имени бывает несколько причин">${raw(reasons.map(([name, n]) => html`<li>
      <span>${name}</span><i style="width: ${Math.max(0.5, (100 * n) / most)}%"></i><b>${num(n)}</b></li>`).join(""))}</ul>
    <p class="layer__rest"><a href="#/base?state=нет">Все отсеянные с причинами в базе</a></p>
  </details>`;
}

/** Чьё имя выбрано в адресе; иначе категория, которую ищут сейчас. */
const chosen = (data) => (SHELVES[queryParam("shelf")] ? queryParam("shelf") : data.focus || "годами");

function tabs(data, open) {
  const list = shelfTabs(data);
  if (!list.length) return "";
  return html`<div class="switch tabs" role="group" aria-label="Категория">${raw(list.map((t) => html`<button type="button" data-shelf="${t.id}" aria-pressed="${t.id === open}">${t.title} <small>${num(t.ready)}</small></button>`).join(""))}</div>`;
}

/** Зачем отвечать и сколько ответов осталось, пока система не начнёт учитывать вкус. */
function tasteNote(data) {
  const { answers: have = 0, ready: works = false, need = 0 } = data.taste || {};
  const link = isReadOnly() ? sayLink(data.bot, "rate") : "";
  if (works && !link) return "";
  const text = works ? "Порядок учитывает ваш вкус." : `Отмечайте «Нравится» и «Не то»: после ${need} ответов система начнёт поднимать похожее. Сейчас ответов: ${have}.`;
  return html`<p class="taste">${text}${raw(link ? html` <a class="cta cta--ghost" href="${link}" target="_blank" rel="noopener">Оценить имена</a>` : "")}</p>`;
}

function draw([data, status]) {
  const stale = staleNote(data.at);
  const all = data.totals?.["всего"] || 0;
  const open = chosen(data);
  const rows = shelfRows(data, open);
  const none = data.now?.length ? "Посмотрите другие категории или ближайшие имена ниже." : whyEmpty(status) || data.note;
  return html`
    ${raw(stale ? html`<div class="alert">${stale}</div>` : "")}
    <p class="surface__note">Проверено ${names(all)}, пересчёт ${ago(data.at)}.
      ${raw(data.trouble && !stale ? html`Это последняя копия: ${data.trouble}.` : "")}</p>
    ${raw(tasteNote(data))}
    ${raw(group("Вы взяли", "", data.taken, data.bot, [["back", "Вернуть в список", "cta--ghost"]]))}
    ${raw(tabs(data, open))}
    <section class="surface">
      <p class="shelf__note">${SHELVES[open].note}</p>
      ${raw(rows.length ? group("", "", rows.filter((r) => !r.rivals?.length), data.bot)
        + group("Есть конкурент", "Имя или запрос уже делят с немногими. Кто это и сколько набирает, видно в таблице.", rows.filter((r) => r.rivals?.length), data.bot) : html`<div class="surface__empty"><h2>Готовых имён здесь пока нет</h2><p>${none}</p></div>`)}
    </section>
    <div class="water">${raw(water(data, open))}${raw(moot(data, open))}${raw(bottom(data))}</div>`;
}

export async function namesView(mount) {
  mount.insertAdjacentHTML("beforeend", html`<div class="names-head"><h1 class="view-title">Имена для игр</h1>
    <form class="lookup" role="search"><label><span class="sr-only">Найти или добавить имя</span><input class="search__input" name="q" type="search" placeholder="Найти или добавить имя" autocomplete="off" /></label></form></div>
    <div id="names"></div>`);
  mount.querySelector(".lookup").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = event.target.elements.q.value.trim();
    if (query) navigate(`/base?q=${encodeURIComponent(query)}`);
  });
  const target = mount.querySelector("#names");
  let repaint = () => {};
  target.addEventListener("click", (event) => {
    const shelf = event.target.closest("[data-shelf]")?.dataset.shelf;
    if (!shelf) return;
    setQueryParam("shelf", shelf, "");
    repaint();
    target.querySelector(`[data-shelf="${shelf}"]`)?.focus({ preventScroll: true });
  });
  // Состояние сервера здесь только объясняет пустоту: без него раздел работает.
  repaint = (await live(target, () => Promise.all([getPicks(), getStatus().catch(() => null)]), draw)) || repaint;
}
