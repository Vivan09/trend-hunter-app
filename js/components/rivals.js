// Таблица конкурентов: одна и та же в «Именах», «Базе» и «Моих играх».

import { html, raw } from "../format.js";
import { volume } from "../picks.js";
import { advice, age, appLink, paceNote, whereNote, whyNote } from "../rivals.js";

function line(r) {
  const link = appLink(r.id);
  const what = [r.dev, r.game === null ? "" : r.game ? "игра" : "не игра", r.same ? "" : "другое название"].filter(Boolean).join(", ");
  return html`<tr>
    <th scope="row">${raw(link ? html`<a href="${link}" target="_blank" rel="noopener">${r.title}</a>` : html`${r.title}`)}<small>${what}</small></th>
    <td class="n">${r.installs === null ? "нет данных" : volume(r.installs)}</td><td class="n">${paceNote(r)}</td>
    <td>${age(r.released) || "скрыт"}</td><td>${r.updated ? `${age(r.updated)} назад` : "нет данных"}</td>
    <td>${r.score ? `${String(r.score).replace(".", ",")} (${volume(r.ratings || 0)})` : "нет"}</td><td>${whereNote(r.where)}</td><td>${r.same ? whyNote(r) : ""}</td></tr>`;
}

export function rivalsTable(row) {
  if (!row.rivals?.length) return "";
  const guess = row.rivals.some((r) => r.pace !== null && r.pace !== undefined && !r.paced);
  return html`<div class="table-wrap"><table class="grid-table rivals">
    <thead><tr><th>Конкурент</th><th class="n">Установок</th><th class="n">В месяц</th><th>Возраст</th><th>Обновлён</th><th>Оценка</th><th>Место в поиске</th><th>Почему</th></tr></thead>
    <tbody>${raw(row.rivals.map(line).join(""))}</tbody></table></div>
    <p class="rivals__note">${advice(row)}${guess ? " «≈» — среднее за всю жизнь приложения: своих замеров за месяц пока нет." : ""}</p>`;
}
