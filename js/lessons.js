// «Чему научилась»: чистая логика — без DOM. Считает сервер (trendhunter/server/lessons.py), здесь слова.

import { FAIL_NAMES } from "./picks.js";

/** Доля побед в процентах с одной значащей цифрой: 0.0024 → «0,2%». */
export function share([names, wins]) {
  if (!names) return "нет имён";
  const value = (100 * wins) / names;
  return `${value >= 10 ? Math.round(value) : String(Math.round(value * 10) / 10).replace(".", ",")}%`;
}

/** Правила, которые чаще режут победителей, первыми: [«Игра с этим именем уже есть», [имён, побед]]. */
export function ruleRows(rules) {
  return Object.entries(rules || {})
    .filter(([, [names]]) => names)
    .map(([id, pair]) => [FAIL_NAMES[id] || id, pair])
    .sort(([, [an, aw]], [, [bn, bw]]) => bw / bn - aw / an);
}

/** Почему имя потеряли или где оно сейчас. */
export function winnerNote(w) {
  if (w.back) return "вернули в «Решать вам»";
  if (w.state !== "нет") return w.state === "спорно" ? "было в «Решать вам»" : "мы его не отсеивали";
  return `отсеяли: ${w.faults.map((id) => (FAIL_NAMES[id] || id).toLowerCase()).join("; ")}`;
}

/** Когда узнали имя относительно выхода первой удачной игры. */
export function earlyNote(days) {
  return days > 0 ? `знали за ${days} дн.` : days === 0 ? "узнали в тот же день" : `узнали на ${-days} дн. позже`;
}

/** Что дал урок по пропущенному имени. */
export function pupilNote(p) {
  if (p.known) return p.known === "база" ? "имя уже было в базе" : `имя уже называли: ${p.known}`;
  const found = [p.result, p.channels ? `каналов YouTube о нём: ${p.channels}` : p.channels === 0 ? "каналов YouTube о нём нет" : ""].filter(Boolean);
  return found.length ? found.join("; ") : "урок ещё идёт";
}
