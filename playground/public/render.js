import { palette, W, H } from "./graph.js";
import { icon } from "./icons.js";
const esc = (s) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[
        c
      ])
  );
export function bounds(graph) {
  const xs = graph.nodes.map((n) => n.x),
    ys = graph.nodes.map((n) => n.y);
  const a = Math.min(...xs) - W / 2,
    b = Math.min(...ys) - H / 2;
  return {
    x: a,
    y: b,
    w: Math.max(...xs) + W / 2 - a,
    h: Math.max(...ys) + H / 2 - b,
  };
}
function label(text, x, y, size, color, weight, limit) {
  const s = text.length > limit ? text.slice(0, limit - 1) + "…" : text;
  const length = s.length * size * 0.555;
  const squeeze =
    length > 133 ? ' textLength="131" lengthAdjust="spacingAndGlyphs"' : "";
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" letter-spacing="-.22" fill="${color}"${squeeze}>${esc(
    s
  )}</text>`;
}
function card(n, small) {
  const [, , ink, bg] = palette[n.icon];
  const content = small
    ? `<rect x="9" y="18" width="42" height="42" rx="10" fill="${bg}"/><g transform="translate(16 25)" color="${ink}">${icon(
        n.icon,
        28
      )}</g><text x="59" y="46" font-size="21" font-weight="600" fill="#172238" ${
        n.title.length > 12
          ? 'textLength="151" lengthAdjust="spacingAndGlyphs"'
          : ""
      }>${esc(
        n.title.length > 18 ? n.title.slice(0, 17) + "…" : n.title
      )}</text>`
    : `<rect x="16" y="17" width="44" height="44" rx="12" fill="${bg}"/>
 <g transform="translate(26 27)" color="${ink}">${icon(n.icon, 24)}</g>
 ${label(n.title, 73, 35, 15.5, "#192238", 600, 19)}
 ${label(n.sub, 73, 54, 12.5, "#69748c", 400, 22)}`;
  const focus = n.id === "app";
  return `<g data-node="${n.id}" transform="translate(${n.x - W / 2} ${
    n.y - H / 2
  })" role="button" tabindex="0" aria-label="Edit ${esc(n.title)}">
 <title>${esc(n.title)} · ${esc(n.sub)}</title>
 <rect width="${W}" height="${H}" rx="14" fill="#fff" filter="url(#shadow)"/>
 <rect class="face" width="${W}" height="${H}" rx="14" fill="#fff" stroke="${
    focus ? "#7895ff" : "#d3dce9"
  }" stroke-width="${focus ? 1.7 : 1.2}"/>
 ${content}
 </g>`;
}
function wire(g, e, index) {
  const a = g.nodes.find((n) => n.id === e.from),
    b = g.nodes.find((n) => n.id === e.to);
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const horizontal = Math.abs(dy) < H + 24 && Math.abs(dx) > W + 24;
  const sy = Math.sign(dy) || 1,
    sx = Math.sign(dx) || 1;
  const x = a.x + (horizontal ? (sx * W) / 2 : 0),
    y = a.y + (horizontal ? 0 : (sy * H) / 2);
  const endX = b.x - (horizontal ? sx * (W / 2 + 2) : 0),
    endY = b.y - (horizontal ? 0 : sy * (H / 2 + 2));
  const mx = (x + endX) / 2,
    my = (y + endY) / 2;
  const r = Math.min(15, Math.abs(dy - sy * H) / 3, Math.abs(dx) / 3);
  const across = horizontal && Math.abs(dx) > W * 1.8;
  const d = across
    ? `M${a.x} ${a.y + H / 2}v30H${b.x}V${b.y + H / 2 + 2}`
    : horizontal || Math.abs(dx) < 4 || Math.abs(dy) < H + 24
    ? `M${x} ${y}L${endX} ${endY}`
    : `M${x} ${y}V${my - sy * r}Q${x} ${my} ${x + sx * r} ${my}H${
        endX - sx * r
      }Q${endX} ${my} ${endX} ${my + sy * r}V${endY}`;
  const ly = across ? a.y + H / 2 + 30 : Math.abs(dx) < 4 ? my + 17 : my;
  const width = Math.max(31, e.label.length * 7 + 12);
  const lx = Math.abs(dx) < width + 34 ? mx + width / 2 + 7 : mx;
  return [
    `<path d="${d}" stroke="#8a9ab5" stroke-width="1.7" fill="none" marker-end="url(#arrow)"/><circle cx="${x}" cy="${y}" r="3" fill="#8a9ab5"/>`,
    `<g transform="translate(${lx} ${ly})" data-edge="${index}" role="button" tabindex="0" aria-label="Edit connection ${esc(
      e.label
    )}"><rect x="${
      -width / 2
    }" y="-10" width="${width}" height="20" rx="5" fill="#f8fafe"/><text y="4" font-size="12" font-weight="500" fill="#61708a" text-anchor="middle">${esc(
      e.label
    )}</text></g>`,
  ];
}
export function render(graph, small = false) {
  const links = graph.edges.map((e, i) => wire(graph, e, i));
  return `<defs>
 <marker id="arrow" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="8.5" refY="5" orient="auto-start-reverse"><path fill="#8a9ab5" d="M0 0 9 5 0 10Z"/></marker>
 <filter id="shadow" x="-20%" y="-25%" width="140%" height="160%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#203458" flood-opacity=".09"/></filter>
 </defs><g font-family="Inter,Arial,sans-serif">${links
   .map((l) => l[0])
   .join("")}${links.map((l) => l[1]).join("")}${graph.nodes
    .map((n) => card(n, small))
    .join("")}</g>`;
}
export function standalone(g) {
  const { x, y, w, h } = bounds(g);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 128}" height="${
    h + 150
  }" viewBox="${x - 64} ${y - 98} ${w + 128} ${h + 150}"><rect x="${
    x - 64
  }" y="${
    y - 98
  }" width="100%" height="100%" fill="#f8fafe"/><text x="${x}" y="${
    y - 42
  }" font-family="Inter,Arial,sans-serif" fill="#192238" font-size="22" font-weight="600">${esc(
    g.title.slice(0, Math.max(16, Math.floor(w / 12)))
  )}</text>${render(g)}</svg>`;
}
