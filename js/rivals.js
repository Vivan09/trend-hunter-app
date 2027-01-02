// Конкуренты имени: чистая логика — без DOM. Кто они и сколько набирают, считает сервер (trendhunter/server/niche.py).

import { plural } from "./format.js";
import { volume } from "./picks.js";

/** Строки таблицы базы приходят без имён колонок: так файл втрое меньше. */
export function unpackRivals(cols, rows) {
  return (rows || []).map((cells) => {
    const r = Object.fromEntries((cols || []).map((c, i) => [c, cells[i]]));
    return { ...r, where: Object.fromEntries(String(r.where || "").split(" ").filter(Boolean).map((x) => x.split(":")).map(([c, p]) => [c, Number(p)])) };
  });
}

const STRENGTH = {
  слабый: "почти не набирает",
  средний: "набирает понемногу",
  сильный: "набирает хорошо",
};

/** Свой магазин уже посмотрели: у строки базы это знак проверки, у имени из списка — чего ему не хватает. */
export function looked(row) {
  if (row.marks) return row.marks.some(([id, m]) => id === "near" && m !== "?");
  return Boolean(row.missing) && !row.missing.includes("near");
}

/** Коротко о нише: «никого нет», «есть конкурент, почти не набирает». */
export function nicheNote(row) {
  if (row.niche === "пусто") return "никого нет";
  if (row.niche === "занято") return "больше трёх конкурентов";
  if (row.niche !== "есть") return looked(row) ? "пока никого, проверены не все страны" : "не проверено";
  const n = row.rivals?.length || 1;
  const who = n === 1 ? "один конкурент" : `${n} ${plural(n, "конкурент", "конкурента", "конкурентов")}`;
  if (row.proof === "нет") return `${who}: в поиске виден, а не набирает`;
  return row.strength ? `${who}, ${n > 1 ? "сильнейший " : ""}${STRENGTH[row.strength]}` : `${who}, измеряем`;
}

/** Почему конкурент набирает или нет: решает сервер (trendhunter/server/whynot.py), здесь слова. */
const WHY = {
  набирает: "набирает",
  рано: "вышла недавно, судить рано",
  "не видна": "в поиске по имени почти не видна",
  "не игра": "видна, но это не игра, и ставят мало",
  ругают: "видна, но её ругают",
  "нет спроса": "видна, а ставят мало: похоже, по имени ставят редко",
};

export function whyNote(r) {
  if (!r.why) return "измеряем";
  const gripes = Array.isArray(r.gripes) ? r.gripes.join(", ") : r.gripes || "";
  return `${WHY[r.why] || r.why}${gripes ? `. Жалуются: ${gripes}` : ""}`;
}

/** Что это значит для новой игры. Замер 31.12.2026: docs/superpowers/research/2026-12-31-why-rivals-stall. */
export function advice(row) {
  if (row.niche !== "есть") return "";
  if (!row.rivals?.some((r) => r.same)) return "Игры с этим именем нет, но Play показывает по нему эти, и ставить будут в том числе их.";
  return {
    нет: "Осторожно: игра с этим именем стоит вверху поиска, а ставят её мало. Рядом с такими новая игра удавалась в 26 случаях из 100, в пустой нише — в 48.",
    "не видно": "Конкурента почти не видно в поиске, поэтому о спросе он ничего не говорит. Рядом с такими новая игра удавалась в 31 случае из 100, в пустой нише — в 48.",
    да: "Имя приносит установки: рядом с такими конкурентами новая игра удавалась в 49 случаях из 100, в пустой нише — в 48. Смотрите, на что жалуются, и сделайте это лучше.",
  }[row.proof] || "О конкуренте пока мало данных: сколько он набирает и почему, станет видно после снимка его карточки.";
}

const signed = (n) => (n > 0 ? `+${volume(n)}` : "0");

/** Прирост: по своим замерам или, пока их нет, среднее за всю жизнь — тогда со знаком «≈». */
export function paceNote(r) {
  return r.pace === null || r.pace === undefined ? "измеряем" : `${r.paced ? "" : "≈ "}${signed(r.pace)}`;
}

/** Где его видно: «1-е место в 8 странах» или «RU 2, US 5». */
export function whereNote(where) {
  const list = Object.entries(where || {});
  if (!list.length) return "";
  const places = new Set(list.map(([, p]) => p));
  if (list.length > 2 && places.size === 1) return `${list[0][1]}-е место в ${list.length} странах`;
  const best = Math.min(...places);
  const head = list.sort((a, b) => a[1] - b[1]).slice(0, 3).map(([c, p]) => `${c.toUpperCase()} ${p}`).join(", ");
  return list.length > 3 ? `от ${best}-го места, ${list.length} ${plural(list.length, "страна", "страны", "стран")}` : head;
}

/** Возраст словами: «9 лет», «4 мес.», «12 дн.». */
export function age(day, now = Date.now()) {
  const then = Date.parse(day || "");
  if (Number.isNaN(then)) return "";
  const days = Math.max(0, Math.floor((now - then) / 86400000));
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `${years} ${plural(years, "год", "года", "лет")}`;
  }
  return days >= 60 ? `${Math.floor(days / 30)} мес.` : `${days} дн.`;
}

/** Страница приложения в Play. Чужой код приложения в адрес не пускаем. */
export function appLink(id) {
  return /^[A-Za-z][\w.]+$/.test(id || "") ? `https://play.google.com/store/apps/details?id=${id}` : "";
}
