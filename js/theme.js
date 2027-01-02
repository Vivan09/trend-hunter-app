// Светлый и тёмный режим. Обычный скрипт в <head>, а не модуль: режим обязан встать до первой
// отрисовки, иначе тёмная страница вспыхивает белым.
//
// Пока владелец не нажал кнопку, режим берётся у Telegram или у системы и меняется вместе с ними.

(() => {
  const KEY = "th-theme";
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let outside = null; // что сказал Telegram

  // Хранилище бывает закрыто (приватное окно): тогда выбор живёт до закрытия страницы.
  let chosen = null;
  try {
    chosen = localStorage.getItem(KEY);
  } catch {}

  const now = () => chosen || outside || (system.matches ? "dark" : "light");

  function apply() {
    const theme = now();
    root.dataset.theme = theme;
    const button = document.querySelector("#theme");
    if (button) button.textContent = theme === "dark" ? "Светлый режим" : "Тёмный режим";
  }

  window.thTheme = {
    toggle() {
      chosen = now() === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, chosen);
      } catch {}
      apply();
    },
    follow(theme) {
      outside = theme === "dark" || theme === "light" ? theme : null;
      apply();
    },
  };

  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#theme")?.addEventListener("click", window.thTheme.toggle);
    apply();
  });
})();
