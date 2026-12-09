# Intro to MRI: Web Apps

Browser versions of the notebooks in [`NoteBooks/`](../NoteBooks). Use them online at
https://kmjohnson3.github.io/Intro-to-MRI/Web_Apps/, or open [`index.html`](index.html) from a local copy
(double-clicking it is fine). There is no server, no build step and no Python needed to use them. The only
dependency is the [Plotly](https://plotly.com/javascript/) plotting library, which is loaded from a CDN, so an
internet connection is required.

| Page | Notebook |
| --- | --- |
| [bloch_solvers.html](bloch_solvers.html) | [Intro_MRI_Bloch_Solvers.ipynb](../NoteBooks/Intro_MRI_Bloch_Solvers.ipynb) |
| [spoiled_gradient_echo.html](spoiled_gradient_echo.html) | [Spoiled_Gradient_Echo.ipynb](../NoteBooks/Spoiled_Gradient_Echo.ipynb) |
| [spin_echo.html](spin_echo.html) | [Spin_Echo.ipynb](../NoteBooks/Spin_Echo.ipynb) |
| [weighted_images.html](weighted_images.html) * | [BasicWeightedImages.ipynb](../NoteBooks/BasicWeightedImages.ipynb) |
| [selective_rf.html](selective_rf.html) | [Selective_RF_Excitation.ipynb](../NoteBooks/Selective_RF_Excitation.ipynb) |
| [cartesian_sampling.html](cartesian_sampling.html) | [Simulated_Sampling.ipynb](../NoteBooks/Simulated_Sampling.ipynb) |
| [recon_real_data.html](recon_real_data.html) * | [Recon_Example.ipynb](../NoteBooks/Recon_Example.ipynb) |
| [field_generation.html](field_generation.html) | [Field_Generation.ipynb](../NoteBooks/Field_Generation.ipynb) |

\* needs a data file (see below).

## Data files

Two pages use data that is too large to generate in the browser: the BrainWeb digital phantom and raw k-space from
real scans. Create the files once with the same packages the notebooks use (numpy and h5py):

```bash
python Web_Apps/tools/prepare_data.py
```

This downloads the data from the links in the notebooks and writes `data/brain_phantom.js` and
`data/recon_kspace.js`. Options:

- `--src FOLDER` uses `brain_sim.tar` / `ReconExercise.tar` (or their extracted files) that are already downloaded
- `--slice-step N` keeps every Nth brain slice (default 6). Smaller values give more slices and a bigger file.
- `--downsample 2` halves the brain image size

If the download fails with `SSL: CERTIFICATE_VERIFY_FAILED` (common on networks that inspect HTTPS traffic),
point Python at the system certificate store:

```bash
SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt python Web_Apps/tools/prepare_data.py
```

The generated files are committed to the repository, so this is only needed to change or rebuild them.

The files hold gzip-compressed binary data as base64 text inside a `.js` file. That way the pages can load them
with a `<script>` tag when opened straight from disk, where browsers block `fetch()`. The pages decompress them
with the browser's built-in `DecompressionStream`.

## How the code is organized

- Each page keeps its physics in a single inline `<script>` at the bottom, using the same function names as the
  notebook (`make_spin_echo`, `generate_sinc`, `calc_2d_gradients`, `get_B`, ...).
- `common/mri.js` holds the shared numerics: the Runge-Kutta and nutation Bloch solvers, an FFT, a Bessel
  function, and a few numpy-like helpers.
- `common/ui.js` creates sliders and toggles (`addSlider`, `addToggle`, ...) and wraps Plotly (`plot`, `line`,
  `showImage`).
- `common/style.css` is the shared layout.

Plain JavaScript (no frameworks, no modules) keeps every page working from `file://`.

## Differences from the notebooks

- **Selective RF:** the sinc pulse spans TBW zero crossings (`-TBW/2..TBW/2`), so its bandwidth is TBW/T as the text
  says. The notebook used `-TBW..TBW`, which doubles the bandwidth.
- **Cartesian sampling:** the sliders set resolution and FOV in mm instead of k<sub>max</sub> and Δk<sub>y</sub> in 1/m.
  The Bessel term uses its exact limit at k = 0, and the noise is scaled to that total signal. Non-power-of-2 data
  is zero-padded in k-space before the FFT, which interpolates the image without changing the FOV.
- **Basic images:** the noise is complex (real and imaginary parts) rather than real only.
- **Field generation:** the field is computed only on the y = 0 plane, with fewer points per wire loop, which keeps
  it interactive.
- Only a few of the many phase encode lines are drawn in the gradient plots.
