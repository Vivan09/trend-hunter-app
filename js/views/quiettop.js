// Раздел «Тихий доход»: ВСЕ тренды базы по ожидаемому темпу новой игры (установок/мес) за
// многомесячную жизнь — включая неактивные и кандидатов. Берёте сверху и делаете игру.
// Пометки прав показываются рядом с именем и ничего не выбрасывают.

import { getQuietTop } from "../api.js";
import { html, raw, plural } from "../format.js";
import { BY_LABELS, filterQuiet, installs, quietNotes, quietRows } from "../quiettop.js";

const PAGE = 200;

export async function quietTopView(mount) {
  mount.insertAdjacentHTML(
    "beforeend",
    html`
      <header class="view-head">
        <div>
          <p class="eyebrow">Пассивные установки годами</p>
          <h1 class="view-title">Тихий доход</h1>
        </div>
      </header>
      <p class="runline" id="quiet-meta"></p>
      <div class="section">
        <label>Имя: <input type="search" id="quiet-q" placeholder="часть имени" /></label>
        <label>Оценка:
          <select id="quiet-by">
            <option value="all">любая</option>
            ${raw(Object.entries(BY_LABELS).map(([k, v]) => html`<option value="${k}">${v}</option>`).join(""))}
          </select>
        </label>
        <label><input type="checkbox" id="quiet-alive" /> только живые</label>
        <label><input type="checkbox" id="quiet-clean" /> без пометок прав (чужие марки, имена гигантов)</label>
      </div>
      <div class="section" id="quiet-list" aria-busy="true"><p role="status">Загружаю…</p></div>
    `,
  );
  const target = mount.querySelector("#quiet-list");
  let payload;
  try {
    payload = await getQuietTop();
  } catch (error) {
    target.removeAttribute("aria-busy");
    target.innerHTML = html`<div class="alert">${error.message}</div>`;
    return;
  }
  target.removeAttribute("aria-busy");
  const rows = quietRows(payload);
  mount.querySelector("#quiet-meta").innerHTML = rows.length
    ? html`Пересчёт ${payload.day || "—"}: ${rows.length} ${plural(rows.length, "тренд", "тренда", "трендов")}.
        Число — ожидаемо у новой игры с этим именем, установок в месяц за первый год жизни.
        Это шанс, а не обещание: у игр из верха 20 (проверка на играх, вышедших 10.2025–06.2026)
        половина набрала от 2,7 тыс. в месяц, а 4 из 10 — меньше тысячи; делайте несколько игр сверху.
        Пометки прав — риск удаления из Play. Пересчёт раз в неделю.`
    : html`Топ ещё не посчитан: он появится после недельного пересчёта модели.`;

  let shown = PAGE;
  const draw = () => {
    const opts = {
      query: mount.querySelector("#quiet-q").value,
      by: mount.querySelector("#quiet-by").value,
      alive: mount.querySelector("#quiet-alive").checked,
      clean: mount.querySelector("#quiet-clean").checked,
    };
    const hits = filterQuiet(rows, opts);
    const body = hits
      .slice(0, shown)
      .map((r) => {
        const notes = quietNotes(r);
        const name = r.slug ? html`<a href="#/trend/${r.slug}">${r.name}</a>` : html`${r.name}`;
        return html`<tr>
          <td>${r.rank}</td>
          <td>${raw(name)}${raw(notes.length ? html` <small>⚠ ${notes.join(", ")}</small>` : "")}</td>
          <td>≈${installs(r.exp)}</td>
          <td>${BY_LABELS[r.by] || r.by}${raw(r.n ? html` (${r.n})` : "")}</td>
          <td>${r.alive ? "да" : ""}</td>
          <td>${r.suggest || ""}</td>
        </tr>`;
      })
      .join("");
    target.innerHTML = hits.length
      ? html`<div style="overflow-x:auto"><table class="table">
            <thead><tr><th>#</th><th>Имя</th><th>Ожидаемо /мес</th><th>Оценка</th><th>Живое</th><th>Подсказка Play</th></tr></thead>
            <tbody>${raw(body)}</tbody>
          </table></div>
          ${raw(hits.length > shown ? html`<button class="cta cta--ghost" type="button" id="quiet-more">Ещё ${Math.min(PAGE, hits.length - shown)} из ${hits.length - shown}</button>` : "")}`
      : html`<div class="empty"><b>Ничего не нашлось</b></div>`;
    target.querySelector("#quiet-more")?.addEventListener("click", () => {
      shown += PAGE;
      draw();
    });
  };
  for (const id of ["#quiet-q", "#quiet-by", "#quiet-alive", "#quiet-clean"]) {
    mount.querySelector(id).addEventListener("input", () => {
      shown = PAGE;
      draw();
    });
  }
  draw();
}
