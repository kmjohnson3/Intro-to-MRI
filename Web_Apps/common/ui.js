// Small helpers to build controls and plots. Plotting is done with Plotly (loaded from a CDN).
//
// Each add*() function appends a labelled control to `parent` (an element or its id)
// and calls onChange() when the user changes it. Read values with  +slider.value  or toggle.checked.

function $(id) { return typeof id === 'string' ? document.getElementById(id) : id; }

// ---------------- Equations (KaTeX) ----------------
// Pages write math in LaTeX: \( ... \) inline and $$ ... $$ on its own line. KaTeX (loaded from a CDN in each
// page's <head>) typesets it. renderMath() runs once when KaTeX has loaded, and again for each new control, because
// some pages create their controls later (after a data file loads). Without KaTeX the LaTeX text stays as it is.
const MATH_OPTIONS = {
  delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
  throwOnError: false,
};
function renderMath(el = document.body) {
  if (window.renderMathInElement) renderMathInElement($(el), MATH_OPTIONS);
}

// Run fn at most once per animation frame (keeps slider dragging smooth).
function onFrame(fn) {
  let pending = false;
  return function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; fn(); });
  };
}

// opts: {label, min, max, step, value, live}
// live=true updates while dragging; live=false updates when the slider is released (for slow simulations).
function addSlider(parent, opts, onChange) {
  const div = document.createElement('div');
  div.className = 'ctrl';
  div.innerHTML = `<label><span>${opts.label}</span><span class="val"></span></label>
                   <input type="range" min="${opts.min}" max="${opts.max}" step="${opts.step}" value="${opts.value}">`;
  $(parent).appendChild(div);
  renderMath(div);
  const input = div.querySelector('input');
  const val = div.querySelector('.val');
  const decimals = (String(opts.step).split('.')[1] || '').length;
  input.showValue = () => { val.textContent = Number(input.value).toFixed(decimals); };
  input.showValue();
  input.addEventListener('input', input.showValue);
  if (onChange) input.addEventListener(opts.live === false ? 'change' : 'input', onFrame(onChange));
  return input;
}

// opts: {label, value}
function addToggle(parent, opts, onChange) {
  const div = document.createElement('div');
  div.className = 'ctrl toggle';
  div.innerHTML = `<label><input type="checkbox" ${opts.value ? 'checked' : ''}> ${opts.label}</label>`;
  $(parent).appendChild(div);
  renderMath(div);
  const input = div.querySelector('input');
  if (onChange) input.addEventListener('change', onChange);
  return input;
}

// opts: {label, options: [[value, text], ...], value}
function addSelect(parent, opts, onChange) {
  const div = document.createElement('div');
  div.className = 'ctrl';
  const options = opts.options.map(([v, t]) => `<option value="${v}" ${v == opts.value ? 'selected' : ''}>${t}</option>`);
  div.innerHTML = `<label>${opts.label}</label><select>${options.join('')}</select>`;
  $(parent).appendChild(div);
  renderMath(div);
  const select = div.querySelector('select');
  if (onChange) select.addEventListener('change', onChange);
  return select;
}

function addButton(parent, label, onClick) {
  const div = document.createElement('div');
  div.className = 'ctrl';
  div.innerHTML = `<button>${label}</button>`;
  $(parent).appendChild(div);
  const button = div.querySelector('button');
  button.addEventListener('click', onClick);
  return button;
}

// ---------------- Plotting ----------------

const PLOT_CONFIG = { responsive: true, displaylogo: false };

// Draw (or quickly redraw) a Plotly figure. `layout` options are merged with sensible defaults.
function plot(div, traces, layout = {}) {
  const base = {
    margin: { l: 60, r: 20, t: 80, b: 50 },
    legend: { orientation: 'h', x: 0, y: 1.02, yanchor: 'bottom' },  // a row just above the plot, below the title
    font: { size: 13 },
  };
  Plotly.react($(div), traces, Object.assign(base, layout), PLOT_CONFIG);
}

// Color for x in [0, 1] from a dark spectral colormap (red -> orange -> green -> blue -> indigo), as 'rgb(...)'.
// Like the "Spectral" map but with the light middle colors darkened, so every line stands out on white.
const DARK_SPECTRAL = [[158, 1, 66], [205, 45, 40], [215, 105, 0], [175, 140, 0], [85, 150, 30],
                       [15, 140, 110], [30, 100, 180], [60, 50, 160], [45, 20, 110]];
function darkSpectral(x) {
  const f = Math.min(Math.max(x, 0), 1) * (DARK_SPECTRAL.length - 1), i = Math.min(Math.floor(f), DARK_SPECTRAL.length - 2), w = f - i;
  const c = DARK_SPECTRAL[i].map((v, k) => Math.round(v + w * (DARK_SPECTRAL[i + 1][k] - v)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// A line trace. x and y can be ordinary or typed arrays.
function line(x, y, name, extra = {}) {
  return Object.assign({ x: Array.from(x), y: Array.from(y), name: name, mode: 'lines', type: 'scatter' }, extra);
}

// Convert a flat row-major array (ny rows by nx columns) into the 2D array Plotly heatmaps expect.
function to2D(data, nx, ny) {
  const rows = new Array(ny);
  for (let y = 0; y < ny; y++) rows[y] = Array.from(data.subarray(y * nx, (y + 1) * nx));
  return rows;
}

// Show an image (flat row-major array). opts: {zmin, zmax, colorscale, colorbar, title, x, y}
function showImage(div, data, nx, ny, opts = {}) {
  const trace = {
    z: to2D(data, nx, ny), type: 'heatmap',
    colorscale: opts.colorscale || [[0, 'black'], [1, 'white']],  // default: gray, low = black
    zmin: opts.zmin, zmax: opts.zmax, zsmooth: false,
    showscale: !!opts.colorbar, colorbar: opts.colorbar ? { title: opts.colorbar } : undefined,
    hoverinfo: 'skip',
  };
  if (opts.x) trace.x = Array.from(opts.x);
  if (opts.y) trace.y = Array.from(opts.y);
  const hideAxis = { visible: false };
  const layout = Object.assign({
    title: opts.title, margin: { l: 10, r: 10, t: 40, b: 10 },
    xaxis: hideAxis,
    // Matrix-style display: row 0 at the top, square pixels.
    yaxis: { visible: false, autorange: 'reversed', scaleanchor: 'x' },
  }, opts.layout || {});
  plot(div, [trace], layout);
}

// ---------------- Timing diagrams (SVG) ----------------

const DIAGRAM_RED = '#c5050c';

// A tiny SVG drawing helper for pulse sequence timing diagrams. Coordinates are in pixels of a W x H canvas
// that is scaled to the page width. Draw with the methods, then call show(div).
function newDiagram(W, H) {
  let svg = '';
  const d = {
    W, H,
    text(x, y, s, attrs = '') { svg += `<text x="${x}" y="${y}" ${attrs}>${s}</text>`; },
    path(points, color = 'black', width = 2.5) { svg += `<path d="${points}" fill="none" stroke="${color}" stroke-width="${width}"/>`; },
    dashed(x1, y1, x2, y2, color = DIAGRAM_RED) {
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-dasharray="4 4"/>`;
    },
    dot(x, y, color = 'black') { svg += `<circle cx="${x}" cy="${y}" r="4.5" fill="${color}"/>`; },
    // A line with a triangle head at (x2, y2)
    arrow(x1, y1, x2, y2, color = 'black') {
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, s = 9;
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2 - ux * s}" y2="${y2 - uy * s}" stroke="${color}" stroke-width="2"/>` +
             `<polygon points="${x2},${y2} ${x2 - ux * s - uy * s / 2},${y2 - uy * s + ux * s / 2} ` +
             `${x2 - ux * s + uy * s / 2},${y2 - uy * s - ux * s / 2}" fill="${color}"/>`;
    },
    // A time axis at height y with an italic label like 'B' + d.sub('1')
    axis(y, label, x0) {
      d.text(15, y + 6, label, 'font-size="20" font-style="italic"');
      d.arrow(x0 - 20, y, W - 10, y);
    },
    // Subscript s, then optional text `after` back on the normal baseline
    sub(s, after = '') { return `<tspan dy="5" font-size="13">${s}</tspan>` + (after ? `<tspan dy="-5">${after}</tspan>` : ''); },
    // A time interval from x1 to x2 at height y: arrows both ways with the label in the middle,
    // or to the right of x2 if the interval is too short to hold it.
    interval(x1, x2, y, label, size = 16) {
      const half = 4.5 * size * label.replace(/&\w+;|<[^>]*>/g, '.').length / 16 + 8;   // rough half width of the text
      if (x2 - x1 > 2 * half + 30) {
        const xm = (x1 + x2) / 2;
        d.arrow(xm - half, y, x1, y, DIAGRAM_RED); d.arrow(xm + half, y, x2, y, DIAGRAM_RED);
        d.text(xm, y + size * 0.35, label, `text-anchor="middle" fill="${DIAGRAM_RED}" font-size="${size}"`);
      } else {
        if (x2 - x1 > 20) { d.arrow((x1 + x2) / 2, y, x1, y, DIAGRAM_RED); d.arrow((x1 + x2) / 2, y, x2, y, DIAGRAM_RED); }
        d.text(x2 + 8, y + size * 0.35, label, `fill="${DIAGRAM_RED}" font-size="${size}"`);
      }
    },
    show(div) { $(div).innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" font-family="system-ui, sans-serif">${svg}</svg>`; },
  };
  return d;
}
