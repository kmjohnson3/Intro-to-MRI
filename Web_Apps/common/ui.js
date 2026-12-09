// Small helpers to build controls and plots. Plotting is done with Plotly (loaded from a CDN).
//
// Each add*() function appends a labelled control to `parent` (an element or its id)
// and calls onChange() when the user changes it. Read values with  +slider.value  or toggle.checked.

function $(id) { return typeof id === 'string' ? document.getElementById(id) : id; }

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
