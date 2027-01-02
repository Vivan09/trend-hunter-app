// «База»: любое имя, которое знает сервер, его состояние, причины и конкуренты. Это справочник, а не советы:
// что делать, говорит раздел «Имена». Отборы складываются, готовые наборы — кнопками (просьба владельца 31.12.2026).
// Прежние списки с их баллами владелец отверг 2026-12-31.

import { getBase, getPicks, isReadOnly } from "../api.js";
import { NICHES, ORDERS, STATES, counts, find, pick, unpack } from "../base.js";
import { rivalsTable } from "../components/rivals.js";
import { answers, sayButton } from "../components/say.js";
import { html, raw, dateLabel } from "../format.js";
import { CHECK_NAMES, FAIL_NAMES, SHELVES, addCommand, addLink, playSearch, trendsLink, volume, whatNext } from "../picks.js";
import { nicheNote } from "../rivals.js";
import { queryParam, setQueryParam } from "../router.js";
import { ago } from "../system.js";

const PAGE = 50;
const TINT = { взято: "ok", готово: "ok", спорно: "wait", ждёт: "wait", нет: "bad" };
const num = (n) => (n || 0).toLocaleString("ru-RU");
const MARK = { "+": ["✓", "true"], "-": ["✕", "false"], "?": ["?", "null"], "~": ["?", "null"] };
const EMPTY = { q: "", state: "", shelf: "", niche: "", min: "", reason: "", single: "", own: "", order: "near" };
const DEMAND = { 1000: "от 1 тыс.", 10000: "от 10 тыс.", 50000: "от 50 тыс.", 100000: "от 100 тыс.", 500000: "от 500 тыс.", 1000000: "от 1 млн" };
const OWN = { hide: "без моих", only: "только мои", asked: "добавили вы", liked: "понравились вам" };
const ASK = [["take", "Беру", ""], ["like", "Нравится", "cta--ghost"], ["no", "Не то", "cta--ghost"]];

/** Готовые наборы: одно нажатие вместо пяти списков. */
const SETS = [
  ["Пустые, ищут много", { niche: "никого", min: "50000" }],
  ["Есть живой конкурент", { niche: "сильный", min: "10000" }],
  ["Спорные, решать вам", { state: "спорно", min: "10000" }],
  ["Новые", { order: "new" }],
  ["Мои игры", { own: "only" }],
  ["Добавили вы", { own: "asked" }],
  ["Понравились", { own: "liked" }],
];

/** Коротко в строке: чего не хватает или на чём отсеялось. */
function short(r) {
  if (r.state === "готово") return "прошло все проверки";
  if (r.state === "взято") return "вы делаете эту игру";
  const ids = (mark) => r.marks.filter(([, m]) => m === mark).map(([id]) => id);
  const no = ids("-").map((id) => FAIL_NAMES[id] || id).join(", ");
  return r.state === "ждёт" ? `узнать: ${whatNext(ids("?"))}` : no || r.why;
}

function line(r, bot) {
  return html`<details class="row" data-state="${TINT[r.state]}">
    <summary><b class="dot">${r.name}${raw(r.own ? '<i class="own">ваша игра</i>' : r.asked ? '<i class="own">добавили вы</i>' : r.liked ? '<i class="own">нравится</i>' : "")}</b><span class="n">${r.demand ? volume(r.demand) : "не измерен"}</span><span class="row__niche">${nicheNote(r)}</span><span>${short(r)}</span></summary>
    <div class="row__body">
      <p>${r.why || short(r)}${raw(r.own ? html`. Как она живёт, смотрите в разделе <a href="#/mygames">Мои игры</a>` : "")}</p>
      ${raw(r.own || r.state === "взято" ? "" : answers(bot, r, ASK))}
      <ul class="marks">${raw(r.marks.map(([id, m]) => html`<li data-ok="${MARK[m][1]}"><span class="checks__mark">${MARK[m][0]}</span> ${CHECK_NAMES[id] || id}</li>`).join(""))}</ul>
      ${raw(rivalsTable(r))}
      <p>${raw(SHELVES[r.shelf] ? html`Категория: ${SHELVES[r.shelf].title.toLowerCase()}. ` : "")}${raw(r.formats ? html`Какая игра: ${r.formats}. ` : "")}${raw(r.first ? html`Впервые замечено ${dateLabel(r.first).replace(/\.$/, "")}. ` : "")}
        Посмотреть: <a href="${playSearch(r.name)}" target="_blank" rel="noopener">Google Play</a>, <a href="${trendsLink(r.name)}" target="_blank" rel="noopener">Google Trends</a>${raw(bot ? html`, <a href="${addLink(bot, r.name)}" target="_blank" rel="noopener">проверить заново через бота</a>` : "")}.</p>
    </div></details>`;
}

function picker(name, label, any, map, chosen) {
  const list = Object.entries(map).map(([k, v]) => html`<option value="${k}" ${k === chosen ? "selected" : ""}>${v}</option>`).join("");
  return html`<label class="picker"><span>${label}</span><select name="${name}">${raw(any ? html`<option value="">${any}</option>` : "")}${raw(list)}</select></label>`;
}

export async function baseView(mount) {
  mount.insertAdjacentHTML("beforeend", html`<h1 class="view-title">База</h1><div id="base" aria-busy="true"><p role="status">Загружаю все имена…</p></div>`);
  const target = mount.querySelector("#base");
  let base;
  let bot = "";
  try {
    [base, bot] = await Promise.all([getBase(), getPicks().then((p) => p.bot).catch(() => "")]);
  } catch (error) {
    target.innerHTML = html`<div class="alert">${error.message}</div>`;
    return;
  } finally {
    target.removeAttribute("aria-busy");
  }
  if (!base.at) {
    target.innerHTML = html`<div class="alert">Сервер ещё не прислал базу${base.trouble ? `: ${base.trouble}` : ""}.</div>`;
    return;
  }
  const rows = unpack(base);
  const all = { ...counts([]), ...(base.states || counts(rows)) };
  const part = rows.length < base.total;      // на телефоне: файл едет через GitHub
  const state = Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, queryParam(k) || v]));
  let size = PAGE;
  const shelves = { ...Object.fromEntries(Object.entries(SHELVES).map(([id, s]) => [id, s.title.toLowerCase()])), "?": "срок не измерен" };
  const reasons = Object.fromEntries(base.checks.map((id) => [id, FAIL_NAMES[id] || id]));
  target.innerHTML = html`
    <p class="surface__note">Всё, что система знает об именах: ${num(base.total)}, пересчёт ${ago(base.at)}.
      ${raw(part ? html`Здесь ${num(rows.length)}: ваши игры, ближайшие к готовности, спорные и самые громкие из отсеянных. Полная база — на ПК.` : "")} Что делать, смотрите в разделе <a href="#/">Имена</a>.</p>
    <div class="basebar">
      <label class="lookup"><span class="sr-only">Найти или добавить имя</span><input class="search__input" type="search" placeholder="Найти или добавить имя" autocomplete="off" value="${state.q}" /></label>
      <div class="addname" hidden></div>
      <div class="switch" role="group" aria-label="Состояние">${raw([["", "Все", base.total], ...Object.entries(STATES).filter(([k]) => k !== "взято" || all[k]).map(([k, v]) => [k, v, all[k]])]
        .map(([k, v, n]) => html`<button type="button" data-pick="${k}">${v} <small>${num(n)}</small></button>`).join(""))}</div>
      <div class="sets" role="group" aria-label="Готовые наборы">${raw(SETS.map(([title], i) => html`<button type="button" data-set="${i}">${title}</button>`).join(""))}</div>
      <div class="pickers">
        ${raw(picker("niche", "Конкуренты", "любые", NICHES, state.niche))}
        ${raw(picker("min", "Ищут в месяц", "сколько угодно", DEMAND, state.min))}
        ${raw(picker("shelf", "Категория", "любая", shelves, state.shelf))}
        ${raw(picker("reason", "Причина отсева", "любая", reasons, state.reason))}
        ${raw(picker("own", "Мои игры", "вместе со всеми", OWN, state.own))}
        ${raw(picker("order", "Порядок", "", ORDERS, state.order))}
        <label class="tick"><input type="checkbox" name="single" ${state.single ? "checked" : ""} /> мешает только одна причина</label>
      </div>
      <p class="basebar__sum" role="status"></p>
    </div>
    <div class="rows"></div>`;
  const list = target.querySelector(".rows");
  const narrowed = () => Object.keys(EMPTY).some((k) => !["q", "order"].includes(k) && state[k] !== EMPTY[k]);

  function draw() {
    for (const b of target.querySelectorAll("[data-pick]")) b.setAttribute("aria-pressed", String(b.dataset.pick === state.state));
    for (const b of target.querySelectorAll("[data-set]")) {
      const wanted = { ...EMPTY, q: state.q, ...SETS[b.dataset.set][1] };
      b.setAttribute("aria-pressed", String(Object.keys(EMPTY).every((k) => wanted[k] === state[k])));
    }
    for (const s of target.querySelectorAll(".pickers select")) s.value = state[s.name];
    target.querySelector("[name=single]").checked = Boolean(state.single);
    const found = find(rows, state.q);
    const got = pick(found.rows, state);
    const left = got.length - size;
    const onPc = !isReadOnly();
    const link = state.q.length >= 2 && !found.exact ? (onPc ? addCommand(state.q) : addLink(bot, state.q)) : "";
    const add = target.querySelector(".addname");
    add.hidden = !link;
    add.innerHTML = link ? html`${raw(onPc ? sayButton(bot, link, `Добавить «${state.q}»`) : html`<a class="cta" href="${link}" target="_blank" rel="noopener">Добавить «${state.q}»</a>`)}
      <span>${part ? "Среди имён на телефоне его нет." : "Такого имени в базе нет."} ${onPc ? "Проверю в девяти странах, это несколько минут." : "Откроется Telegram: нажмите «Старт», и бот через несколько минут пришлёт все проверки."}</span>` : "";
    target.querySelector(".basebar__sum").innerHTML = html`Найдено ${num(got.length)}.${raw(narrowed() || state.order !== "near" ? ' <button type="button" class="linky" data-reset>Сбросить отбор</button>' : "")}`;
    const head = html`<div class="rows__head"><span>Имя</span><span class="n">Ищут в месяц</span><span>Конкуренты</span><span>Что известно</span></div>`;
    list.innerHTML = got.length
      ? html`${raw(found.guess ? html`<p class="guess">Точных совпадений с «${state.q}» нет, показаны похожие.</p>` : "")}${raw(head)}
        ${raw(got.slice(0, size).map((r) => line(r, bot)).join(""))}
        ${raw(left > 0 ? html`<button class="cta cta--ghost" type="button" data-more>Показать ещё ${Math.min(PAGE, left)} из ${num(left)}</button>` : "")}`
      : html`<p class="rows__none">${state.q ? `«${state.q}» ${narrowed() ? "под этот отбор не подходит" : part ? "здесь нет, полная база — на ПК" : "в базе нет"}.` : state.own === "asked" ? "Вы ещё ничего не добавили: наберите имя в поиске, и появится кнопка." : state.own === "liked" ? "Вы ещё ничего не отметили: раскройте имя и нажмите «Нравится»." : "Таких имён сейчас нет."}</p>`;
  }
  /** Поменять отбор целиком или частью: адрес, списки и строки — одним разом. */
  const set = (change) => {
    Object.assign(state, change);
    size = PAGE;
    for (const [k, v] of Object.entries(change)) setQueryParam(k, v, EMPTY[k]);
    draw();
  };
  let timer;
  target.querySelector(".lookup input").addEventListener("input", (event) => {
    clearTimeout(timer);
    timer = setTimeout(() => set({ q: event.target.value.trim() }), 150);
  });
  target.addEventListener("click", (event) => {
    const { pick: chosen, set: ready } = event.target.closest("[data-pick], [data-set]")?.dataset || {};
    // У готовых и ждущих причин отсева нет: с прежней причиной список вышел бы пустым.
    if (chosen !== undefined) set({ state: chosen, ...(["готово", "ждёт", "взято"].includes(chosen) ? { reason: "", single: "" } : {}) });
    if (ready !== undefined) set({ ...EMPTY, q: state.q, ...SETS[ready][1] });
    if (event.target.closest("[data-reset]")) set({ ...EMPTY, q: state.q });
    if (event.target.closest("[data-more]")) {
      size += PAGE;
      draw();
    }
  });
  target.addEventListener("change", (event) => {
    const { name, value, checked } = event.target;
    if (name === "single") set({ single: checked ? "1" : "", ...(checked && ["готово", "ждёт"].includes(state.state) ? { state: "" } : {}) });
    else if (name === "reason") set({ reason: value, ...(value && !["нет", "спорно"].includes(state.state) ? { state: "" } : {}) });
    else if (name in EMPTY) set({ [name]: value });
  });
  draw();
}
