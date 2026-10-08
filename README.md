# DabbaDecode

**Classical Image Processing Tiffin Lid Decoder** — an explainable computer-vision project that reads a painted color-and-shape code from a tiffin lid and translates it into a delivery instruction.

> **Computer vision only:** the decoder uses OpenCV, NumPy, HSV thresholding, morphology, contours, and geometric rules. It does not use deep learning, YOLO, or CNNs.

## Project at a glance

| | |
|---|---|
| **Purpose** | Decode one of four lid colors and one of four geometric symbols |
| **Output example** | `Blue + Triangle` → `Checkpoint North · Andheri East → One BKC · Bandra Kurla Complex` |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS |
| **Backend** | Python, Flask, Flask-CORS |
| **Computer vision and evaluation** | OpenCV, NumPy, Pandas |
| **Team** | Mannkumar Butani (E233), Nishtha Ghatiya (E239), Harsh Savalia (E246) |

This mini-project combines a browser-based scanning and tuning interface with a modular REST API. The backend exposes intermediate image previews and shape measurements, so a user can inspect how the final decision was made rather than receiving only a label.

The responsive welcome screen introduces the four computer-vision features while the browser prepares the workspace. It automatically transitions to the decoder after initialization and the short progress sequence complete.

## How decoding works

Each lid encodes a project-codebook route as a color plus a shape. These are illustrative Mumbai nodes and destinations, not official Dabbawala service stops or a representation of a real operational dispatch route.

| Lid color | Project checkpoint |
|---|---|
| Red | Hub Alpha · Bandra Kurla Complex |
| Blue | Checkpoint North · Andheri East |
| Green | Dispatch Node · Lower Parel |
| Yellow | Service Stop · Powai |

| Symbol | Mumbai destination |
|---|---|
| Circle | Godrej One · Vikhroli East |
| Square | Peninsula Corporate Park · Lower Parel |
| Triangle | One BKC · Bandra Kurla Complex |
| Star | Express Towers · Nariman Point |

### Reference-style layered marks

The Codebook page also explains the supplied visual reference as a sequence:
`VLP · 9EX12 · E · 12 · E · 3` — suburb (`Vile Parle`), destination-side mark,
building (`Express Towers`), floor, residential-station mark, and destination-station
mark (`Nariman Point` example). This is an illustrative explanation of the attached
reference, not a verified operational code standard. The current decoder does **not**
read letters or numbers; its computer-vision pipeline classifies one lid color and one
geometric symbol, then uses the separate project codebook above.

The classical vision pipeline has ten logical stages:

1. **Image preparation** — validate the input, resize it to a maximum side of 800 px, and apply a small Gaussian blur to reduce sensor noise.
2. **Lighting normalization** — apply CLAHE to the HSV Value channel to improve local contrast while retaining hue and saturation.
3. **HSV segmentation** — threshold configured color ranges; Red uses two hue intervals to handle the 0°/179° wrap-around. Auto mode selects the most plausible color mask and applies a higher saturation floor when the processed image is detected as low-light.
4. **Morphological opening** — remove isolated foreground noise.
5. **Morphological closing** — fill small gaps and holes in the segmented symbol.
6. **Canny edges** — derive an edge map from the cleaned binary mask.
7. **Contour extraction** — retain a sufficiently large external contour and draw it on the resized source image.
8. **Geometric analysis and shape classification** — calculate area, perimeter, circularity, polygon corner count, solidity, and aspect ratio; classify Circle, Square, Triangle, or Star using geometric rules.
9. **Code lookup** — map the detected color and shape to an illustrative Mumbai checkpoint/destination instruction.
10. **Confidence scoring** — combine contour size, shape fit, and mask density into a bounded, explainable score from 0 to 1.

The API returns six visual previews (`original`, `hsv`, `mask`, `cleaned`, `edges`, and `contour`) alongside the decoded result and metrics. The ten stages describe the processing logic; they are not ten separate preview images.

## Architecture

```text
React / Vite UI
    ├── Scan: automatic color selection
    ├── Tuner: manual HSV and morphology parameters
    └── Evaluation: dataset accuracy and confusion matrices
             │ multipart/form-data + JSON
             ▼
Flask REST API
    ├── pipeline.py         preprocessing, segmentation, morphology, decoding
    ├── shape_classifier.py contours, geometry, shape rules
    ├── config.py           HSV ranges, tuner defaults, route mappings
    ├── utils.py            image validation, resizing, PNG/base64 helpers
    └── evaluate.py         labeled dataset metrics and results.json
             │
             ▼
OpenCV + NumPy + Pandas
```

## Evaluation

The included evaluation dataset contains **384 synthetic 512×512 images**: 4 colors × 4 shapes × 3 lighting groups, with 8 variations per color/shape/lighting combination. The labels distinguish Normal, Low, and Bright conditions. These are generated images, not real-world photographs, and the lighting groups are not calibrated measurements of illuminance.

Recompute scores after generating the dataset:

```powershell
cd backend
python generate_dataset.py --out dataset
python evaluate.py
```

The evaluator writes `backend/results.json` with overall and per-lighting color, shape, and exact-code accuracy, plus color and shape confusion matrices. The current auto-mode tuning is covered by tests against all available Low-light rows. For a credible real-world claim, add separately labeled camera photographs and report synthetic and photographed results separately.

Latest measured run on the 384-image synthetic set:

| Lighting | Samples | Color accuracy | Shape accuracy | Exact-code accuracy |
|---|---:|---:|---:|---:|
| Normal | 128 | 100.0% | 100.0% | 100.0% |
| Low | 128 | 100.0% | 100.0% | 100.0% |
| Bright | 128 | 99.2% | 99.2% | 99.2% |
| **Overall** | **384** | **99.7%** | **99.7%** | **99.7%** |

One bright sample produced no recognized code. These results describe the synthetic benchmark only, not real-world field accuracy.

## API

Start the backend on port 5000, then use `http://localhost:5000`.

### `GET /api/health`

Liveness check:

```json
{"status": "ok"}
```

### `POST /api/process`

Send `multipart/form-data` with an `image` file and optional form fields:

| Field | Values / default | Description |
|---|---|---|
| `mode` | `auto` or `manual` (default: `manual`) | Automatic color selection for Scan; submitted HSV thresholds for Tuner |
| `h_min`, `h_max` | 0–179 | OpenCV HSV hue bounds; `h_min > h_max` represents a hue wrap |
| `s_min`, `s_max` | 0–255 | Saturation bounds |
| `v_min`, `v_max` | 0–255 | Value/brightness bounds |
| `kernel` | positive integer (default: 5) | Morphology kernel size |
| `canny_low`, `canny_high` | 0–255 | Canny thresholds |

Example:

```powershell
curl.exe -X POST http://localhost:5000/api/process `
  -F "image=@sample.jpg" `
  -F "mode=auto"
```

A successful response contains `color`, `shape`, `confidence`, `instruction`, the six base64 PNG `stages`, and `shape_metrics` (`area`, `perimeter`, `corners`, `circularity`). Failures return a non-2xx status and JSON of the form `{"message":"..."}`; success responses do not contain an `error` field.

### `GET /api/evaluation`

Returns the contents of `backend/results.json`, generating it from the labeled dataset if it is not present. If the dataset is unavailable, the API returns an explicitly marked empty fallback response.

The Flask API enables browser CORS for the Vite origin `http://localhost:3000`.

## Setup

### Requirements

- Python 3.10–3.12 (the pinned NumPy version does not support Python 3.13)
- Node.js 18 or newer and npm

### Backend

From the repository root in PowerShell:

```powershell
cd backend
py -3 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python generate_dataset.py --out dataset
python app.py
```

The API is then available at `http://localhost:5000`. The dependency versions are pinned in [`backend/requirements.txt`](backend/requirements.txt).

### Frontend

In a second terminal, from the repository root:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. To use the live backend, create a root `.env.local`:

```dotenv
VITE_API_BASE_URL=http://localhost:5000
VITE_USE_MOCK=false
```

Restart Vite after changing environment variables. Live image-processing failures are surfaced to the user rather than silently replaced by mock detections. Evaluation data has an explicit empty fallback when the evaluation endpoint is unavailable.

Create a production frontend build with:

```powershell
npm run lint
npm run build
```

## Tests and verification

Run the backend test suite from the repository root:

```powershell
cd backend
python -m pytest tests/ -q
```

The tests cover utility functions, segmentation and preprocessing, shape geometry, API responses, and evaluation. Run the project verifier for dependency, API, dataset, and result-contract checks:

```powershell
python verify.py
```

## Repository map

```text
backend/
├── app.py                  Flask API
├── config.py               HSV ranges, defaults, instruction lookup
├── evaluate.py             labeled-dataset evaluator
├── pipeline.py             classical image-processing pipeline
├── shape_classifier.py     contour measurements and shape rules
├── utils.py                upload, resize, and encoding helpers
├── requirements.txt        pinned Python dependencies
├── dataset/                generated image set and labels
└── tests/                  pytest suite
src/
├── api.ts                  frontend API integration
├── components/             shared React UI
└── pages/                  Scan, Tuner, Evaluation, and project pages
```

## Project team

- Mannkumar Butani (E233)
- Nishtha Ghatiya (E239)
- Harsh Savalia (E246)
