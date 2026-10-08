"""Evaluate the classical color-and-shape decoder against labeled images."""

from __future__ import annotations

import json
from pathlib import Path
from typing import TypedDict

import cv2
import pandas as pd

from pipeline import process_image


BACKEND_DIR = Path(__file__).resolve().parent
COLORS = ("Red", "Blue", "Green", "Yellow")
SHAPES = ("Circle", "Square", "Triangle", "Star")
LIGHTING_CONDITIONS = ("Normal", "Low", "Bright")
REQUIRED_COLUMNS = {"filename", "true_color", "true_shape", "lighting"}


class LightingAccuracy(TypedDict):
    """Evaluation results for one lighting condition."""

    total_images: int
    color_accuracy: float
    shape_accuracy: float
    end_to_end_accuracy: float


class ConfusionMatrix(TypedDict):
    """A square labeled confusion matrix indexed by ground truth then prediction."""

    labels: list[str]
    matrix: dict[str, dict[str, int]]


class EvaluationResult(TypedDict):
    """Aggregated pipeline evaluation metrics."""

    source: str
    total_images: int
    accuracy: dict[str, float]
    lighting: dict[str, LightingAccuracy]
    color_confusion_matrix: ConfusionMatrix
    shape_confusion_matrix: ConfusionMatrix
    unrecognized: dict[str, int]


def _resolve_dataset(dataset_dir: Path | None) -> tuple[Path, Path]:
    """Resolve canonical dataset paths, supporting the earlier backend layout."""
    if dataset_dir is not None:
        return dataset_dir / "images", dataset_dir / "labels.csv"

    canonical = BACKEND_DIR / "dataset"
    canonical_images = canonical / "images"
    canonical_labels = canonical / "labels.csv"
    if canonical_images.is_dir() and canonical_labels.is_file():
        return canonical_images, canonical_labels

    legacy_images = BACKEND_DIR / "images"
    legacy_labels = BACKEND_DIR / "labels.csv"
    if legacy_images.is_dir() and legacy_labels.is_file():
        return legacy_images, legacy_labels

    raise FileNotFoundError(
        "Dataset not found; expected backend/dataset/images with "
        "backend/dataset/labels.csv"
    )


def _new_confusion_matrix(labels: tuple[str, ...]) -> dict[str, dict[str, int]]:
    """Create a zero-filled square confusion matrix."""
    return {
        actual: {predicted: 0 for predicted in labels}
        for actual in labels
    }


def _accuracy(correct: int, total: int) -> float:
    """Return an accuracy fraction, safely handling an empty group."""
    return correct / total if total else 0.0


def evaluate_dataset(
    dataset_dir: Path | None = None,
    output_path: Path | None = None,
) -> EvaluationResult:
    """Evaluate every labeled image and write aggregate metrics to results.json."""
    image_dir, labels_path = _resolve_dataset(dataset_dir)
    if not image_dir.is_dir():
        raise FileNotFoundError(f"Dataset image directory is missing: {image_dir}")
    if not labels_path.is_file():
        raise FileNotFoundError(f"Dataset labels file is missing: {labels_path}")

    labels_frame = pd.read_csv(labels_path)
    missing_columns = REQUIRED_COLUMNS - set(labels_frame.columns)
    if missing_columns:
        raise ValueError(
            f"Dataset labels are missing columns: {', '.join(sorted(missing_columns))}"
        )
    if labels_frame.empty:
        raise ValueError(f"Dataset labels file contains no rows: {labels_path}")

    color_matrix = _new_confusion_matrix(COLORS)
    shape_matrix = _new_confusion_matrix(SHAPES)
    lighting_counts = {
        lighting: {
            "total": 0,
            "color_correct": 0,
            "shape_correct": 0,
            "end_to_end_correct": 0,
        }
        for lighting in LIGHTING_CONDITIONS
    }
    color_correct = 0
    shape_correct = 0
    end_to_end_correct = 0
    unrecognized_color = 0
    unrecognized_shape = 0

    for row in labels_frame.to_dict(orient="records"):
        filename = str(row["filename"])
        true_color = str(row["true_color"]).strip().title()
        true_shape = str(row["true_shape"]).strip().title()
        lighting = str(row["lighting"]).strip().title()
        if true_color not in COLORS:
            raise ValueError(f"Unknown true_color {true_color!r} in {filename}")
        if true_shape not in SHAPES:
            raise ValueError(f"Unknown true_shape {true_shape!r} in {filename}")
        if lighting not in lighting_counts:
            raise ValueError(f"Unknown lighting condition {lighting!r} in {filename}")

        image_path = image_dir / filename
        image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError(f"Could not read labeled dataset image: {image_path}")

        prediction = process_image(image, mode="auto")
        predicted_color = prediction["color"]
        predicted_shape = prediction["shape"]
        correct_color = predicted_color == true_color
        correct_shape = predicted_shape == true_shape
        correct_both = correct_color and correct_shape

        lighting_result = lighting_counts[lighting]
        lighting_result["total"] += 1
        lighting_result["color_correct"] += int(correct_color)
        lighting_result["shape_correct"] += int(correct_shape)
        lighting_result["end_to_end_correct"] += int(correct_both)
        color_correct += int(correct_color)
        shape_correct += int(correct_shape)
        end_to_end_correct += int(correct_both)

        if predicted_color in color_matrix[true_color]:
            color_matrix[true_color][predicted_color] += 1
        else:
            unrecognized_color += 1
        if predicted_shape in shape_matrix[true_shape]:
            shape_matrix[true_shape][predicted_shape] += 1
        else:
            unrecognized_shape += 1

    total_images = len(labels_frame)
    lighting_results: dict[str, LightingAccuracy] = {}
    for lighting, counts in lighting_counts.items():
        total = counts["total"]
        lighting_results[lighting] = {
            "total_images": total,
            "color_accuracy": _accuracy(counts["color_correct"], total),
            "shape_accuracy": _accuracy(counts["shape_correct"], total),
            "end_to_end_accuracy": _accuracy(
                counts["end_to_end_correct"], total
            ),
        }

    results: EvaluationResult = {
        "source": "synthetic_dataset",
        "total_images": total_images,
        "accuracy": {
            "color": _accuracy(color_correct, total_images),
            "shape": _accuracy(shape_correct, total_images),
            "end_to_end": _accuracy(end_to_end_correct, total_images),
        },
        "lighting": lighting_results,
        "color_confusion_matrix": {
            "labels": list(COLORS),
            "matrix": color_matrix,
        },
        "shape_confusion_matrix": {
            "labels": list(SHAPES),
            "matrix": shape_matrix,
        },
        "unrecognized": {
            "color": unrecognized_color,
            "shape": unrecognized_shape,
        },
    }

    results_file = output_path or BACKEND_DIR / "results.json"
    results_file.parent.mkdir(parents=True, exist_ok=True)
    results_file.write_text(
        json.dumps(results, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return results


def main() -> int:
    """Run dataset evaluation from the backend directory."""
    results = evaluate_dataset()
    print(
        f"Evaluated {results['total_images']} images; "
        f"end-to-end accuracy: {results['accuracy']['end_to_end']:.1%}"
    )
    print(f"Saved metrics to {BACKEND_DIR / 'results.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
