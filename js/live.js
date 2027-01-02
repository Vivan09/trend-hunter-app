// Живой раздел: первая загрузка, честная ошибка и обновление раз в минуту, пока раздел открыт.

import { html } from "./format.js";

const EVERY_MS = 60000;

/**
 * `draw(data)` возвращает разметку. Раскрытые и свёрнутые списки (`details[data-keep]`) переживают
 * обновление. Возвращает функцию «перерисовать то, что уже загружено».
 */
export async function live(target, load, draw) {
  target.setAttribute("aria-busy", "true");
  target.innerHTML = html`<p role="status">Спрашиваю сервер…</p>`;
  let data;
  const paint = () => {
    const markup = draw(data);
    if (!target.isConnected) return;
    const was = new Map([...target.querySelectorAll("details[data-keep]")].map((d) => [d.dataset.keep, d.open]));
    target.innerHTML = markup;
    target.querySelectorAll("details[data-keep]").forEach((d) => (d.open = was.get(d.dataset.keep) ?? d.open));
  };
  const show = async () => {
    data = await load();
    paint();
  };
  try {
    await show();
  } catch (error) {
    target.innerHTML = html`<div class="alert">${error.message}</div>`;
  }
  target.removeAttribute("aria-busy");
  const timer = setInterval(() => {
    if (!target.isConnected) return clearInterval(timer);
    // Сбой обновления не стирает показанное: возраст данных виден в самом разделе.
    if (!document.hidden && !target.contains(document.activeElement)) show().catch(() => {});
  }, EVERY_MS);
  return () => data !== undefined && paint();
}
