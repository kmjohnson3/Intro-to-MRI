# Intro to MRI: Web Apps

Browser versions of the notebooks in [`NoteBooks/`](../NoteBooks) and
[`AdvancedNoteBooks/`](../AdvancedNoteBooks). Use them online at
https://kmjohnson3.github.io/Intro-to-MRI/Web_Apps/, or open [`index.html`](index.html) from a local copy
(double-clicking it is fine). There is no server, no build step and no Python needed to use them. They use two
libraries loaded from a CDN, so an internet connection is required: [Plotly](https://plotly.com/javascript/) for the
plots and [KaTeX](https://katex.org/) to typeset the equations. The variational network page also loads TensorFlow.js.

| Page | Notebook |
| --- | --- |
| [bloch_solvers.html](bloch_solvers.html) | [Intro_MRI_Bloch_Solvers.ipynb](../NoteBooks/Intro_MRI_Bloch_Solvers.ipynb) |
| [rf_excitation.html](rf_excitation.html) | none (based on MATLAB precession animations) |
| [spoiled_gradient_echo.html](spoiled_gradient_echo.html) | [Spoiled_Gradient_Echo.ipynb](../NoteBooks/Spoiled_Gradient_Echo.ipynb) |
| [spin_echo.html](spin_echo.html) | [Spin_Echo.ipynb](../NoteBooks/Spin_Echo.ipynb) |
| [echo_formation_3d.html](echo_formation_3d.html) | none (based on a MATLAB spin echo animation) |
| [weighted_images.html](weighted_images.html) * | [BasicWeightedImages.ipynb](../NoteBooks/BasicWeightedImages.ipynb) |
| [selective_rf.html](selective_rf.html) | [Selective_RF_Excitation.ipynb](../NoteBooks/Selective_RF_Excitation.ipynb) |
| [cartesian_sampling.html](cartesian_sampling.html) | [Simulated_Sampling.ipynb](../NoteBooks/Simulated_Sampling.ipynb) |
| [recon_real_data.html](recon_real_data.html) * | [Recon_Example.ipynb](../NoteBooks/Recon_Example.ipynb) |
| [epi.html](epi.html) | none (based on [epi_distortions.py](../Simulations/epi_distortions.py)) |
| [phase_contrast.html](phase_contrast.html) | none |
| [diffusion.html](diffusion.html) | none |
| [field_generation.html](field_generation.html) | [Field_Generation.ipynb](../NoteBooks/Field_Generation.ipynb) |
| [constrained_recon.html](constrained_recon.html) * | [Constrained_Reconstruction_Demo.ipynb](../AdvancedNoteBooks/Constrained_Reconstruction_Demo.ipynb) |
| [varnet.html](varnet.html) † | [VarNetToyExample.ipynb](../AdvancedNoteBooks/VarNetToyExample.ipynb) |

\* needs a data file (see below). † also loads [TensorFlow.js](https://www.tensorflow.org/js) from a CDN to train the network.

## Data files

Three pages use data that is too large to generate in the browser: the BrainWeb digital phantom, raw k-space from
real scans, and 8-channel k-space with coil sensitivity maps. Create the files once with the same packages the
notebooks use (numpy and h5py):

```bash
python Web_Apps/tools/prepare_data.py
```

This downloads the data from the links in the notebooks and writes `data/brain_phantom.js`,
`data/recon_kspace.js` and `data/cs_multicoil.js`. Options:

- `--only brain|recon|cs` prepares just one data set
- `--src FOLDER` uses `brain_sim.tar`, `ReconExercise.tar` (or their extracted files) and `multicoil8n.h5` that are
  already downloaded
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
- `common/mri.js` holds the shared numerics: the Runge–Kutta and nutation Bloch solvers, an FFT, a Bessel
  function, and a few numpy-like helpers.
- `common/ui.js` creates sliders and toggles (`addSlider`, `addToggle`, ...), wraps Plotly (`plot`, `line`,
  `showImage`), draws the SVG timing diagrams (`newDiagram`), and typesets equations with KaTeX (`renderMath`).
- Equations are written in LaTeX in the HTML: `\( ... \)` inline and `$$ ... $$` on their own line. Plotly titles
  and the timing diagrams keep HTML subscripts, since KaTeX can't render inside them.
- `common/style.css` is the shared layout.

Plain JavaScript (no frameworks, no modules) keeps every page working from `file://`.

## Differences from the notebooks

- **Bloch solvers:** a positive frequency offset turns the magnetization the same way (from M<sub>x</sub> toward
  M<sub>y</sub>) in both solvers. The notebook's Runge–Kutta example adds the offset to B<sub>z</sub>, which turns it the
  other way from its nutation solver.
- **Selective RF:** the sinc pulse spans TBW zero crossings (`-TBW/2..TBW/2`), so its bandwidth is TBW/T as the text
  says. The notebook used `-TBW..TBW`, which doubles the bandwidth.
- **Spin echo:** the off-resonance frequencies are symmetric about zero (`-ΔB0/2..ΔB0/2`). The notebook used
  `-ΔB0/2..ΔB0`. It simulates 200 spins instead of 101, and adds a B0 offset and the simulation time as sliders.
- **Cartesian sampling:** the sliders set resolution and FOV in mm instead of k<sub>max</sub> and Δk<sub>y</sub> in 1/m.
  The Bessel term uses its exact limit at k = 0, and the noise is scaled to that total signal. Non-power-of-2 data
  is zero-padded in k-space before the FFT, which interpolates the image without changing the FOV.
- **Basic images:** the noise is complex (real and imaginary parts) rather than real only.
- **Field generation:** the field is computed only on the y = 0 plane, with fewer points per wire loop, which keeps
  it interactive. The saddle coil points are spaced evenly along the wire, so 200 points match the notebook's 10,000.
- **Constrained reconstruction:** the random sampling pattern is the same for every coil (the notebook draws a
  separate one per coil). Wavelets are Daubechies-4 with periodic boundaries, and the edge transform is a one-level
  undecimated Haar transform, both written out in the page instead of using PyWavelets. The default λ is 10⁻⁶
  (with the notebook's 10⁻³, L1 thresholds the whole image to zero). The comparisons use 10 λ values instead of 20,
  and their iteration count can be lowered to make them faster.
- **Variational network:** the data consistency step uses M(Ex − d). The notebook used Ex − Md, which also pushes
  unsampled k-space toward zero. The network is smaller to fit in browser memory (batch 4, 5 unrolled iterations by
  default, 12 radial basis functions instead of 24), and training is a few hundred steps instead of 2500. The
  Fourier transform is a DFT matrix product so that TensorFlow.js can differentiate it.
