// Слой Mini App (2026-08-08): интеграция с Telegram WebApp и телефонная
// навигация. Скрипт живёт только в бандле — в десктопный index.html его не
// врезают, поэтому window.Telegram здесь бывает не всегда (открыли ссылку
// в браузере), и все вызовы SDK — под опциональной цепочкой.
//
// Верхняя навигация на телефоне вне досягаемости большого пальца, поэтому
// в бандле её заменяет нижний таб-бар (miniapp.css прячет .nav). Состав ссылок обязан
// совпадать с <nav class="nav"> из index.html — дрейф стережёт tests/js/miniapp.test.js.

import { ago } from "./system.js";

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  // На весь экран сразу: полусвёрнутое окно обрезает список трендов.
  tg.expand();
  // Прокрутка списков не должна сворачивать приложение (Bot API 7.7+).
  tg.disableVerticalSwipes?.();
  // Режим — как в самом Telegram, пока владелец не выбрал свой.
  const follow = () => window.thTheme?.follow(tg.colorScheme);
  follow();
  tg.onEvent?.("themeChanged", follow);
}

const TABS = [
  { href: "#/", label: "Имена" },
  { href: "#/signals", label: "Сигналы" },
  { href: "#/mygames", label: "Мои игры" },
  { href: "#/system", label: "Система" },
  { href: "#/base", label: "База" },
];

const bar = document.createElement("nav");
bar.className = "tabbar";
bar.setAttribute("aria-label", "Разделы");
TABS.forEach((tab) => {
  const a = document.createElement("a");
  a.href = tab.href;
  a.textContent = tab.label;
  bar.append(a);
});
document.body.append(bar);

function sync() {
  const root = (location.hash.split("?")[0].split("/")[1]) || "";
  for (const link of bar.querySelectorAll("a")) {
    link.classList.toggle("is-active", link.getAttribute("href") === `#/${root}`);
  }
}

window.addEventListener("hashchange", sync);
sync();

// Телефон читает присланную копию, а не сам сервер: возраст данных обязан быть на виду.
(async () => {
  try {
    const { at } = await (await fetch("api/picks.json")).json();
    if (!at) return;
    const chip = document.createElement("span");
    chip.className = "topbar__data";
    if (Date.now() - Date.parse(at) > 24 * 3600000) chip.classList.add("topbar__data--stale");
    chip.textContent = `данные ${ago(at)}`;
    document.querySelector(".wordmark")?.after(chip);
  } catch {
    // Чип — украшение со смыслом, а не обещание: не вышло — шапка без него.
  }
})();
