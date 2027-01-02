// График одного ряда: столбики или линия, подсказка под пальцем и мышью. Без библиотек.

import { html, raw } from "../format.js";

const W = 640;
const num = (n) => Math.round(n).toLocaleString("ru-RU");

/** Верх оси: круглое число не меньше самого большого значения. */
export function ceiling(max) {
  if (max <= 5) return Math.max(1, Math.ceil(max));
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((k) => k * power).find((v) => v >= max);
}

/** `points`: [{ value, label }], `value` null — нет данных. */
export function chart(points, { title, kind = "bars", height = 150 }) {
  if (!points.length) return "";
  const top = ceiling(Math.max(...points.map((p) => p.value || 0)));
  const step = W / points.length;
  const y = (v) => height - (v / top) * (height - 6);
  let shape;
  if (kind === "bars") {
    const width = Math.min(24, Math.max(1, step - 2));
    shape = points.map((p, i) => {
      if (!p.value) return "";
      const h = height - y(p.value);
      const r = Math.min(4, width / 2, h);
      const x = i * step + (step - width) / 2;
      return `<path d="M${x.toFixed(1)} ${height}v${(r - h).toFixed(1)}q0 ${-r} ${r} ${-r}h${(width - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}v${(h - r).toFixed(1)}z"/>`;
    }).join("");
  } else {
    const dots = points.map((p, i) => (p.value === null ? null : [(i + 0.5) * step, y(p.value)])).filter(Boolean);
    shape = `<polyline points="${dots.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ")}"/>`;
  }
  return html`<figure class="chart" data-kind="${kind}">
    <figcaption>${title}</figcaption>
    <div class="chart__plot" tabindex="0" role="img" aria-label="${title}: от ${points[0].label} до ${points.at(-1).label}, самое большое ${num(Math.max(...points.map((p) => p.value || 0)))}"
      data-points="${JSON.stringify(points.map((p) => [p.value, p.label]))}">
      <span class="chart__top">${num(top)}</span>
      <svg viewBox="0 0 ${W} ${height}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${y(top)}" y2="${y(top)}"/><line x1="0" x2="${W}" y1="${y(top / 2)}" y2="${y(top / 2)}"/><g>${raw(shape)}</g><line class="chart__base" x1="0" x2="${W}" y1="${height}" y2="${height}"/></svg>
      <i class="chart__cursor" hidden></i><output class="chart__tip" hidden></output>
    </div>
    <div class="chart__ends"><span>${points[0].label}</span><span>${points.at(-1).label}</span></div></figure>`;
}

/** Подсказка: одна на раздел, ловит движение над любым графиком, стрелки двигают её с клавиатуры. */
export function bindCharts(root) {
  const show = (plot, i) => {
    const points = JSON.parse(plot.dataset.points);
    const at = Math.min(points.length - 1, Math.max(0, i));
    const [value, label] = points[at];
    const share = ((at + 0.5) / points.length) * 100;
    const [cursor, tip] = [plot.querySelector(".chart__cursor"), plot.querySelector(".chart__tip")];
    cursor.hidden = tip.hidden = false;
    cursor.style.left = `${share}%`;
    tip.style.left = `${share}%`;
    tip.dataset.side = share > 60 ? "left" : "right";
    tip.innerHTML = html`${label}: <b>${value === null ? "нет данных" : num(value)}</b>`;
    plot.dataset.at = at;
  };
  const hide = (plot) => plot.querySelectorAll(".chart__cursor, .chart__tip").forEach((x) => (x.hidden = true));
  root.addEventListener("pointermove", (event) => {
    const plot = event.target.closest(".chart__plot");
    if (!plot) return;
    const box = plot.getBoundingClientRect();
    show(plot, Math.floor(((event.clientX - box.left) / box.width) * JSON.parse(plot.dataset.points).length));
  });
  root.addEventListener("pointerout", (event) => {
    const plot = event.target.closest(".chart__plot");
    if (plot && !plot.contains(event.relatedTarget)) hide(plot);
  });
  root.addEventListener("focusout", (event) => event.target.classList.contains("chart__plot") && hide(event.target));
  root.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || !event.target.classList.contains("chart__plot")) return;
    event.preventDefault();
    const last = JSON.parse(event.target.dataset.points).length - 1;
    show(event.target, event.target.dataset.at === undefined ? last : Number(event.target.dataset.at) + step);
  });
}
