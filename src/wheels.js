import {total} from './util.js';

// ===== WHEEL DRAWING AND SPINNING =====
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function drawWheel(svg, items) {
  let a = 0, out = '';
  const sum = total(items);
  const pt = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)];
  items.forEach(it => {
    const span = it.p / sum * 360, a1 = a + span;
    const [x0, y0] = pt(a, 96), [x1, y1] = pt(a1, 96);
    out += `<path d="M100 100 L${x0} ${y0} A96 96 0 ${span > 180 ? 1 : 0} 1 ${x1} ${y1}Z" fill="${it.c}" stroke="#0c2114" stroke-width="1"/>`;
    if (it.p >= 5) {
      const mid = a + span / 2, [tx, ty] = pt(mid, 60);
      out += `<text x="${tx}" y="${ty}" transform="rotate(${mid - 90} ${tx} ${ty})" text-anchor="middle" dominant-baseline="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="${it.p >= 10 ? 11 : 9}" fill="#10150f">${it.n}</text>`;
    }
    it.a0 = a; it.a1 = a1;
    a = a1;
  });
  out += '<circle cx="100" cy="100" r="13" fill="#0c2114" stroke="#ffd23f" stroke-width="3"/>';
  svg.innerHTML = out;
  svg.rot = 0;
}

export function odds(el, items) {
  el.innerHTML = items.map(it => `<div style="--rc:${it.c}"><span><i></i>${it.n}</span><b>${it.p}%</b></div>`).join('');
}

// Turns the wheel so the pointer lands somewhere inside the chosen slice
export function spinTo(svg, it) {
  const inset = Math.min(0.4, (it.a1 - it.a0) * 0.2);
  const ang = it.a0 + inset + Math.random() * (it.a1 - it.a0 - 2 * inset);
  const want = ((-ang % 360) + 360) % 360;
  const curMod = ((svg.rot % 360) + 360) % 360;
  svg.rot += (reduced ? 360 : 360 * 5) + ((want - curMod + 360) % 360);
  svg.style.transform = `rotate(${svg.rot}deg)`;
  return new Promise(res => setTimeout(res, reduced ? 350 : 2450));
}
