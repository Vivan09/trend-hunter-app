// «Сигналы»: что происходит прямо сейчас. Это наблюдения, проверку имя проходит в разделе «Имена».

import { getPicks, getSignals } from "../api.js";
import { html, raw, dateLabel, timeLabel } from "../format.js";
import { live } from "../live.js";
import { ago } from "../system.js";

const num = (n) => (n ?? 0).toLocaleString("ru-RU");
const SOURCES = {
  roblox: "Roblox", kym: "Know Your Meme", twitch: "Twitch", twitch_chat: "чаты Twitch", yt_suggest: "подсказки YouTube",
  gtrends_daily: "Google Trends", wikipedia: "Википедия", myinstants: "MyInstants", tiktok_tags: "хештеги TikTok", tiktok: "TikTok", youtube: "YouTube", telegram: "Telegram",
};

function part(title, note, body) {
  return html`<section class="part"><header><h2>${title}</h2><p>${note}</p></header><div>${raw(body)}</div></section>`;
}

function table(head, rows, empty) {
  if (!rows.length) return html`<p class="part__empty">${empty}</p>`;
  return html`<div class="table-wrap"><table class="grid-table"><thead><tr>${raw(head.map((h) => html`<th>${h}</th>`).join(""))}</tr></thead>
    <tbody>${raw(rows.map((r) => html`<tr>${raw(r.map((c) => html`<td>${c}</td>`).join(""))}</tr>`).join(""))}</tbody></table></div>`;
}

const play = (g) => raw(html`<a href="https://play.google.com/store/apps/details?id=${encodeURIComponent(g.app_id)}" target="_blank" rel="noopener">${g.title}</a><br><small>${g.developer || ""}</small>`);
const was = (m) => (m.kind === "newcomer" ? "раньше не видели" : `было не больше ${num(m.was)}`);

function rises(rows, learns, by, word) {
  const empty = learns ? `До ${timeLabel(learns)} сервер только запоминает обычный уровень, потом начнёт показывать взлёты.` : "За неделю никто резко не вырос.";
  return table(["Имя", word, "Каналов", "Раньше"], (rows || []).map((m) => [m.name, num(m[by]), num(m.channels), was(m)]), empty);
}

function draw([s, picks]) {
  if (!s.at) return html`<div class="alert">Сервер ещё не прислал сигналы${s.trouble ? `: ${s.trouble}` : ""}.</div>`;
  const vacated = picks?.vacated || [];
  const week = picks?.week?.lines || [];
  return html`<p class="surface__note">Обновлено ${ago(s.at)}.${s.trouble ? ` Это последняя копия: ${s.trouble}.` : ""}</p>
    ${raw(part("Чужие новые игры", "Вышли недавно и носят имена из нашей базы. Сверху те, что набрали больше: такое имя работает.",
      table(["Игра", "Установок", "Вышла", "Наше имя", ""], (s.games || []).map((g) => [play(g), num(g.installs), dateLabel(g.released), g.slug.replaceAll("-", " "), g.first ? "первая с этим именем" : ""]),
        "За полтора месяца новых игр с датой выхода не нашли.")))}
    ${raw(part("Новые имена", "Сервер впервые увидел их на этой неделе, а Google Play уже подсказывает.",
      table(["Имя", "Где заметили", "Какая игра"], (s.names || []).map((n) => [n.name, n.sources.map((x) => SOURCES[x] || x).join(", "), n.formats.join(", ") || "неясно"]), "На этой неделе таких нет.")))}
    ${raw(part("Взлёты на Twitch", "Игры, у которых зрителей стало резко больше обычного.", rises(s.twitch, s.twitch_learns, "viewers", "Зрителей")))}
    ${raw(part("О чём заговорили в чатах", "Фразы, которые вдруг пишут разные люди в разных чатах Twitch.", rises(s.chat, s.chat_learns, "senders", "Человек")))}
    ${raw(part("Освободились", "Последнюю игру с этим именем убрали из Play.", vacated.length ? html`<p>${vacated.map((r) => r.name).join(", ")}</p>` : html`<p class="part__empty">Пока ни одного.</p>`))}
    ${raw(week.length ? part("Разбор недели", "Что из выстрелившего мы знали заранее.", html`<ul class="lines">${raw(week.map((l) => html`<li>${l}</li>`).join(""))}</ul>`) : "")}`;
}

export async function signalsView(mount) {
  mount.insertAdjacentHTML("beforeend", html`<h1 class="view-title">Сигналы</h1><div id="signals"></div>`);
  await live(mount.querySelector("#signals"), () => Promise.all([getSignals(), getPicks().catch(() => null)]), draw);
}
