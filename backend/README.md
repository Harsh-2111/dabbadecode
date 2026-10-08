# DabbaDecode Dataset

Labeled images of a steel tiffin lid with a painted color + symbol code.

- **Total:** 384 images (512x512 JPG), 24 per color/symbol combination
- **Colors:** Red, Blue, Green, Yellow  |  **Symbols:** Circle, Square, Triangle, Star
- **Lighting:** Normal, Low, Bright (8 images per combination per lighting = 128 per lighting)
- **Variation per image:** symbol size, position and rotation, camera tilt (perspective), background surface, sensor noise, blur, glare (bright), vignette (low)
- **Filenames:** `<color>_<shape>_<lighting>_<NN>.jpg`, for example `blue_triangle_low_03.jpg`
- **Labels:** `labels.csv` with columns `filename, true_color, true_shape, lighting`

## Important: these images are synthetic
They are rendered by `generate_dataset.py` (OpenCV + NumPy), not photographed. State this honestly in your
report and README. Add 20 to 50 real photos (same filename and labels.csv format) to show real-world testing.
Re-run the generator with `--per-cell 12` for a bigger set.

## Files
- `generate_dataset.py`  rebuilds the dataset (deterministic, same output every run)
- `sanity_check.py`      simple classical baseline used to confirm labels are correct and the task is solvable
- `evaluate.py`          evaluates the classical decoder against the labeled dataset
- `results.json`          generated accuracy summaries and color/shape confusion matrices

## Run the evaluation

From the `backend` directory, generate the labeled dataset and evaluate it:

```powershell
python generate_dataset.py --out dataset
python evaluate.py
```

The evaluator compares automatic color and shape predictions with
`dataset/labels.csv`, reports overall and per-lighting accuracies, and writes
`results.json`. The Flask endpoint `GET /api/evaluation` serves that file or
generates it when missing. Accuracy values are fractions from 0 to 1. All
dataset images are synthetic; their lighting labels do not correspond to
measured illuminance.

Auto mode uses a 3x3 Gaussian blur and Value-channel CLAHE with a clip limit
of 1.5. If the median enhanced Value is below 110, it raises the automatic
color mask's saturation floor to 100 to reject low-light steel/background
pixels; manual tuner thresholds remain unchanged. These settings were
validated against the labeled lighting groups and should be re-evaluated
against real camera images before making real-world accuracy claims.
