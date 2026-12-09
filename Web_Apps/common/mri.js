// Shared numerical routines for the MRI web apps.
// These follow the Python notebooks closely; see NoteBooks/*.ipynb for the originals.

const GAMMA_BAR = 42.58e6;              // gyromagnetic ratio / 2pi  [Hz/T]
const GAMMA = 2 * Math.PI * GAMMA_BAR;  // gyromagnetic ratio        [rad/s/T]

// ---------------- Basic array helpers (like numpy) ----------------

function linspace(start, stop, n) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = n === 1 ? start : start + (stop - start) * i / (n - 1);
  return out;
}

function sinc(x) { return x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); }  // numpy's normalized sinc

function hamming(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = n === 1 ? 1 : 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1));
  return w;
}

function maxOf(a) { let m = -Infinity; for (const v of a) if (v > m) m = v; return m; }
function minOf(a) { let m = Infinity; for (const v of a) if (v < m) m = v; return m; }
function meanOf(a) { let s = 0; for (const v of a) s += v; return s / a.length; }

// Standard normal random number (Box-Muller)
function randn() {
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Bessel function of the first kind, order 1 (polynomial fit from Numerical Recipes)
function besselJ1(x) {
  const ax = Math.abs(x);
  if (ax < 8) {
    const y = x * x;
    const a = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.48260 + y * (-30.16036606))))));
    const b = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return a / b;
  }
  const z = 8 / ax, y = z * z, xx = ax - 2.356194491;
  const a = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * (-0.240337019e-6))));
  const b = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * a - z * Math.sin(xx) * b);
  return x < 0 ? -ans : ans;
}

// ---------------- Bloch equation solvers ----------------

// Runge-Kutta (RK4) solution of the Bloch equations in the rotating frame.
//
//   d/dt [Mx]   [ -1/T2    wz    -wy  ] [Mx]   [  0   ]
//        [My] = [  -wz   -1/T2   wx   ] [My] + [  0   ]
//        [Mz]   [   wy    -wx  -1/T1  ] [Mz]   [ 1/T1 ]
//
// Inputs:
//   wx, wy, wz -- rotation rates gamma*B (+ 2*pi*freq for wz) at each time point [rad/s]
//   dt         -- time step [s]
//   T1, T2     -- relaxation times [s]
//   M0         -- starting magnetization [Mx, My, Mz]
// Output: {Mx, My, Mz} at each time point.
// The field halfway between samples is found by linear interpolation (as in the Selective RF notebook).
function blochRK4(wx, wy, wz, dt, T1, T2, M0 = [0, 0, 1]) {
  const N = wx.length;
  const Mx = new Float64Array(N), My = new Float64Array(N), Mz = new Float64Array(N);
  let x = M0[0], y = M0[1], z = M0[2];

  // The three rows of the Bloch equation above
  const fx = (x, y, z, bx, by, bz) => -x / T2 + bz * y - by * z;
  const fy = (x, y, z, bx, by, bz) => -bz * x - y / T2 + bx * z;
  const fz = (x, y, z, bx, by, bz) => by * x - bx * y + (1 - z) / T1;

  for (let n = 0; n < N; n++) {
    const m = Math.min(n + 1, N - 1);
    // field at t, t + dt/2 and t + dt
    const bx1 = wx[n], by1 = wy[n], bz1 = wz[n];
    const bx2 = 0.5 * (wx[n] + wx[m]), by2 = 0.5 * (wy[n] + wy[m]), bz2 = 0.5 * (wz[n] + wz[m]);
    const bx4 = wx[m], by4 = wy[m], bz4 = wz[m];

    const k1x = fx(x, y, z, bx1, by1, bz1), k1y = fy(x, y, z, bx1, by1, bz1), k1z = fz(x, y, z, bx1, by1, bz1);

    let x2 = x + k1x * dt / 2, y2 = y + k1y * dt / 2, z2 = z + k1z * dt / 2;
    const k2x = fx(x2, y2, z2, bx2, by2, bz2), k2y = fy(x2, y2, z2, bx2, by2, bz2), k2z = fz(x2, y2, z2, bx2, by2, bz2);

    x2 = x + k2x * dt / 2; y2 = y + k2y * dt / 2; z2 = z + k2z * dt / 2;
    const k3x = fx(x2, y2, z2, bx2, by2, bz2), k3y = fy(x2, y2, z2, bx2, by2, bz2), k3z = fz(x2, y2, z2, bx2, by2, bz2);

    x2 = x + k3x * dt; y2 = y + k3y * dt; z2 = z + k3z * dt;
    const k4x = fx(x2, y2, z2, bx4, by4, bz4), k4y = fy(x2, y2, z2, bx4, by4, bz4), k4z = fz(x2, y2, z2, bx4, by4, bz4);

    // Runge-Kutta averages the above terms
    x += dt / 6 * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += dt / 6 * (k1y + 2 * k2y + 2 * k3y + k4y);
    z += dt / 6 * (k1z + 2 * k2z + 2 * k3z + k4z);
    Mx[n] = x; My[n] = y; Mz[n] = z;
  }
  return { Mx, My, Mz };
}

// Nutation (event based) Bloch solver.
//
// Each event is {flip, phase, time, spoil}:
//   flip  -- RF flip angle [deg] applied instantly, about an axis at angle `phase` [deg] from x
//   time  -- free relaxation time after the RF [s]
//   spoil -- if true, Mxy is set to zero (perfect spoiling)
// T1, T2 [s], freq = off-resonance [Hz], M0 = starting magnetization [Mx, My, Mz]
// Returns {t, Mx, My, Mz} with one point before the first event and one after each event.
function blochNutation(events, M0, T1, T2, freq) {
  const N = events.length + 1;
  const t = new Float64Array(N), Mx = new Float64Array(N), My = new Float64Array(N), Mz = new Float64Array(N);
  let x = M0[0], y = M0[1], z = M0[2];
  Mx[0] = x; My[0] = y; Mz[0] = z;

  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const T = e.time || 0;

    // Excite:  M = inv(Rz) * Rx * Rz * M
    if (e.flip) {
      const th = (e.phase || 0) * Math.PI / 180, al = e.flip * Math.PI / 180;
      const c = Math.cos(th), s = Math.sin(th), ca = Math.cos(al), sa = Math.sin(al);
      const x1 = c * x + s * y, y1 = -s * x + c * y;      // Rz
      const y2 = ca * y1 + sa * z, z2 = -sa * y1 + ca * z; // Rx
      x = c * x1 - s * y2; y = s * x1 + c * y2; z = z2;    // inv(Rz)
    }

    // Relaxation (transverse): Mxy * exp(i 2 pi freq T) * exp(-T/T2)
    if (e.spoil) {
      x = 0; y = 0;
    } else {
      const E2 = Math.exp(-T / T2), phi = 2 * Math.PI * freq * T;
      const xn = E2 * (x * Math.cos(phi) - y * Math.sin(phi));
      y = E2 * (x * Math.sin(phi) + y * Math.cos(phi));
      x = xn;
    }

    // Relaxation (longitudinal)
    z = 1 + (z - 1) * Math.exp(-T / T1);

    t[i + 1] = t[i] + T;
    Mx[i + 1] = x; My[i + 1] = y; Mz[i + 1] = z;
  }
  return { t, Mx, My, Mz };
}

// ---------------- Fourier transforms ----------------

// In-place radix-2 FFT of complex data (re, im). The length must be a power of 2.
// inverse=true computes the inverse transform (including the 1/N scale, like numpy.fft.ifft).
function fft1(re, im, inverse = false) {
  const n = re.length;
  // Bit reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
      tmp = im[i]; im[i] = im[j]; im[j] = tmp;
    }
  }
  // Butterflies
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = sign * 2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// 2D FFT of row-major data (ny rows, nx columns). Both sizes must be powers of 2.
function fft2(re, im, nx, ny, inverse = false) {
  const rr = new Float64Array(nx), ri = new Float64Array(nx);
  for (let y = 0; y < ny; y++) {            // transform each row
    for (let x = 0; x < nx; x++) { rr[x] = re[y * nx + x]; ri[x] = im[y * nx + x]; }
    fft1(rr, ri, inverse);
    for (let x = 0; x < nx; x++) { re[y * nx + x] = rr[x]; im[y * nx + x] = ri[x]; }
  }
  const cr = new Float64Array(ny), ci = new Float64Array(ny);
  for (let x = 0; x < nx; x++) {            // transform each column
    for (let y = 0; y < ny; y++) { cr[y] = re[y * nx + x]; ci[y] = im[y * nx + x]; }
    fft1(cr, ci, inverse);
    for (let y = 0; y < ny; y++) { re[y * nx + x] = cr[y]; im[y * nx + x] = ci[y]; }
  }
}

function nextPow2(n) { let p = 1; while (p < n) p <<= 1; return p; }

// Centered 2D FFT: k-space center -> image center (like fftshift(ifft2(...))).
//
// The "chop" (-1)^(x+y) before and after the FFT moves the center of the array to index 0 and back,
// as in the Recon notebook. Sizes that are not a power of 2 are zero-padded to one. Padding k-space
// does not change the field of view; it only interpolates the image onto a finer grid.
// Returns {re, im, nx, ny} of the (possibly larger) result.
function fft2c(re, im, nx, ny, inverse = true) {
  const NX = nextPow2(nx), NY = nextPow2(ny);
  const x0 = Math.ceil((NX - nx) / 2), y0 = Math.ceil((NY - ny) / 2);  // keep the k-space center centered
  const R = new Float64Array(NX * NY), I = new Float64Array(NX * NY);
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const chop = ((x + x0 + y + y0) & 1) ? -1 : 1;
      R[(y + y0) * NX + x + x0] = chop * re[y * nx + x];
      I[(y + y0) * NX + x + x0] = chop * im[y * nx + x];
    }
  }
  fft2(R, I, NX, NY, inverse);
  for (let y = 0; y < NY; y++) {
    for (let x = 0; x < NX; x++) {
      if ((x + y) & 1) { R[y * NX + x] *= -1; I[y * NX + x] *= -1; }
    }
  }
  return { re: R, im: I, nx: NX, ny: NY };
}

// Centered 2D FFT done in place, for iterative reconstructions. Sizes must be powers of 2.
// Same as fft2c without the padding: chop, FFT, chop.
function fft2cInPlace(re, im, nx, ny, inverse) {
  const chop = () => {
    for (let y = 0; y < ny; y++) {
      for (let x = (y & 1); x < nx; x += 2) { re[y * nx + x] *= -1; im[y * nx + x] *= -1; }
    }
  };
  chop();
  fft2(re, im, nx, ny, inverse);
  chop();
}

// Random numbers in [0, 1) from a seed, so "random" sampling patterns repeat (like np.random.seed)
function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {   // mulberry32
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- Loading the prepared data files ----------------

// The data files in Web_Apps/data hold gzip-compressed binary as base64 text (see tools/prepare_data.py),
// so they can be loaded with a <script> tag even when the page is opened straight from disk.
async function decodeGzipBase64(b64) {
  const text = atob(b64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).arrayBuffer();
}
