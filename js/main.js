// Точка входа дашборда. Сборки нет — только нативные ES-модули (конституция V).

import { redirect, route, setNotFound, start } from "./router.js";
import { html } from "./format.js";
import { baseView } from "./views/base.js";
import { myGamesView } from "./views/mygames.js";
import { namesView } from "./views/names.js";
import { signalsView } from "./views/signals.js";
import { systemView } from "./views/system.js";

route("/", namesView);
route("/signals", signalsView);
route("/mygames", myGamesView);
route("/system", systemView);
route("/base", baseView);

// Старые закладки и ссылки из Telegram: прежних списков больше нет, имя ищем в новой базе.
redirect("/now", () => "/");
redirect("/trend/:slug", ({ slug }) => `/base?q=${encodeURIComponent(slug.replaceAll("-", " "))}`);
for (const old of ["trends", "quiet", "candidates", "overview", "ai", "deck", "analytics", "workspace", "notifications"]) redirect(`/${old}`, () => "/base");

setNotFound((mount) => {
  mount.insertAdjacentHTML("beforeend", html`<div class="empty"><b>Раздела нет</b><p>Вернуться к <a href="#/">именам</a>.</p></div>`);
});

start(document.querySelector("#view"));
