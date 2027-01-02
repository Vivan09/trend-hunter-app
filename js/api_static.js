// Статический API Mini App (2026-08-08): бандл живёт на GitHub Pages без
// сервера, GET-функции читают пререндеренные JSON. Интерфейс обязан
// СОВПАДАТЬ с api.js — экспорт в экспорт: сборка подменяет файл, и любой
// новый вызов во вьюхах должен упасть тестом tests/js/api_static.test.js,
// а не молча в проде.
//
// Пути относительные намеренно: Pages живёт в подпути /trend-hunter-app/,
// и абсолютный /api/… указывал бы мимо сайта.
//
// Действия записи в статике невозможны. Отказ честный (конституция II):
// никакого «ок» без сохранения.

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const READ_ONLY =
  "Приложение только для чтения — оценки и действия доступны в дашборде на ПК.";

async function readJson(path) {
  let response;
  try {
    response = await fetch(path);
  } catch (cause) {
    throw new ApiError("Данные не загрузились. Проверь связь и обнови страницу.", 0);
  }
  if (!response.ok) {
    throw new ApiError(`Данные не найдены: ${path}`, response.status);
  }
  return response.json();
}

function readOnly() {
  return Promise.reject(new ApiError(READ_ONLY, 405));
}

export function getPicks() {
  return readJson("api/picks.json");
}

export function getSignals() {
  return readJson("api/signals.json");
}

export function getBase() {
  return readJson("api/base.json");
}

export function getStatus() {
  return readJson("api/status.json");
}

export function say(text) {
  return readOnly();
}

export function getMyGames() {
  return readJson("api/mygames.json");
}

/** Статистика Play Console закрытая, а эта страница открыта всем: здесь её нет намеренно. */
export function getConsole() {
  return Promise.resolve({ games: [], hidden: true });
}

export function addMyGame(app, note = "") {
  return readOnly();
}

export function refreshMyGames() {
  return readOnly();
}

export function removeMyGame(appId) {
  return readOnly();
}

/** Бандл без сервера: вьюхи не рисуют формы записи вовсе — честнее,
 * чем форма, чей единственный исход 405. */
export function isReadOnly() {
  return true;
}
