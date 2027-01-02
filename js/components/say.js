// Ответ владельца серверу. На ПК — одним нажатием, без Telegram; на телефоне страница только для чтения,
// поэтому кнопка открывает бота с той же командой (trendhunter/server/owner.py).

import { isReadOnly, say } from "../api.js";
import { html, raw } from "../format.js";
import { REASONS, sayLink } from "../picks.js";

const done = new Map();         // код имени → что ответили: список перерисуется раньше, чем сервер его пересчитает
const WORD = { take: "вы берёте", like: "нравится", no: "не то", back: "вернули" };

/** Кнопка одной команды. Нет ни сервера, ни имени бота — нет и кнопки. */
export function sayButton(bot, text, label, kind = "") {
  if (!isReadOnly()) return html`<button type="button" class="cta ${kind}" data-say="${text}">${label}</button>`;
  const link = sayLink(bot, text);
  return link ? html`<a class="cta ${kind}" href="${link}" target="_blank" rel="noopener">${label}</a>` : "";
}

const why = (code) => html`<span class="say__why">Почему?</span>${raw(REASONS.map((r, i) => html`<button type="button" class="linky" data-say="no_${code}_${i}">${r}</button>`).join(""))}`;

/** «Беру», «Нравится», «Не то» у имени. `list` — какие кнопки: [[ответ, подпись, вид]]. */
export function answers(bot, row, list) {
  if (!row.code) return "";
  const said = done.get(row.code);
  const inside = said
    ? html`<span class="say__done">Записано: ${WORD[said.answer]}</span>${raw(said.answer === "no" && !said.reason ? why(row.code) : "")}`
    : list.map(([answer, label, kind]) => sayButton(bot, `${answer}_${row.code}`, answer === "like" && row.liked ? "Уже нравится" : label, kind)).join("");
  return inside ? html`<div class="say" data-code="${row.code}">${raw(inside)}</div>` : "";
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-say]");
  if (!button || button.disabled) return;
  event.preventDefault();         // кнопка может стоять внутри раскрывающейся строки
  const [answer, code, reason] = button.dataset.say.split("_");
  const box = button.closest(".say");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    await say(button.dataset.say);
  } catch (error) {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    const note = button.parentElement.querySelector(".say__error") || button.parentElement.appendChild(document.createElement("span"));
    note.className = "say__error";
    note.setAttribute("role", "alert");
    note.textContent = error.message;
    return;
  }
  if (!box) {
    button.removeAttribute("aria-busy");
    button.textContent = "Принято, подействует через минуту-две";
    return;
  }
  done.set(code, { answer, reason });
  box.innerHTML = html`<span class="say__done" role="status">Записано: ${WORD[answer]}${reason ? `, ${REASONS[reason]}` : ""}</span>${raw(answer === "no" && !reason ? why(code) : "")}`;
});
