"""Tests for classical preprocessing and color segmentation."""

import base64
from pathlib import Path

import cv2
import numpy as np
import pytest

from pipeline import (
    calculate_confidence,
    decode_code,
    clean_mask,
    detect_edges,
    is_supported_project_image,
    preprocess_image,
    process_image,
    segment_color,
)

PREVIEW_STAGES = {"original", "hsv", "mask", "cleaned", "edges", "contour"}
RESULT_FIELDS = {
    "color",
    "shape",
    "confidence",
    "instruction",
    "stages",
    "shape_metrics",
}


def test_preprocessing_and_pipeline_generate_all_previews() -> None:
    image = np.full((900, 1200, 3), 140, dtype=np.uint8)
    cv2.circle(image, (600, 450), 200, (255, 0, 0), -1)

    preprocessed = preprocess_image(image)
    previews = process_image(image, mode="Blue")

    assert preprocessed.shape == (600, 800, 3)
    assert set(previews) == RESULT_FIELDS
    assert set(previews["stages"]) == PREVIEW_STAGES
    assert previews["color"] == "Blue"
    assert previews["shape"] == "Circle"
    assert previews["instruction"] == (
        "Checkpoint North · Andheri East → Godrej One · Vikhroli East"
    )
    assert 0.0 <= previews["confidence"] <= 1.0
    assert set(previews["shape_metrics"]) == {
        "area",
        "perimeter",
        "corners",
        "circularity",
    }
    assert "error" not in previews
    for stage, preview in previews["stages"].items():
        assert not preview.startswith("data:")
        png_data = base64.b64decode(preview, validate=True)
        decoded = cv2.imdecode(
            np.frombuffer(png_data, dtype=np.uint8), cv2.IMREAD_UNCHANGED
        )
        assert decoded is not None
        assert decoded.shape[:2] == (600, 800)
        if stage in {"mask", "cleaned", "edges"}:
            assert set(np.unique(decoded)).issubset({0, 255})


def test_clahe_enhances_low_light_value_contrast() -> None:
    image = np.full((128, 128, 3), 18, dtype=np.uint8)
    image[32:96, 32:96] = 28
    before_value = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)[:, :, 2]

    enhanced = preprocess_image(image)
    after_value = cv2.cvtColor(enhanced, cv2.COLOR_BGR2HSV)[:, :, 2]

    assert float(after_value.std()) > float(before_value.std())


@pytest.mark.parametrize(
    ("color", "bgr"),
    [
        ("Red", (0, 0, 255)),
        ("Blue", (255, 0, 0)),
        ("Green", (0, 255, 0)),
        ("Yellow", (0, 255, 255)),
    ],
)
def test_segment_color_finds_synthetic_color_patch(
    color: str, bgr: tuple[int, int, int]
) -> None:
    image = np.zeros((64, 64, 3), dtype=np.uint8)
    image[16:48, 16:48] = bgr
    hsv_img = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)

    mask = segment_color(hsv_img, color)

    assert mask.dtype == np.uint8
    assert set(np.unique(mask)).issubset({0, 255})
    assert cv2.countNonZero(mask[16:48, 16:48]) == 32 * 32
    assert cv2.countNonZero(mask[:16, :16]) == 0


def test_segment_color_manual_red_wraparound() -> None:
    hsv_img = np.zeros((20, 40, 3), dtype=np.uint8)
    hsv_img[:, :20] = (5, 220, 220)
    hsv_img[:, 20:] = (175, 220, 220)

    mask = segment_color(
        hsv_img,
        "manual",
        {
            "h_min": 170,
            "h_max": 10,
            "s_min": 100,
            "s_max": 255,
            "v_min": 100,
            "v_max": 255,
        },
    )

    assert cv2.countNonZero(mask) == hsv_img.shape[0] * hsv_img.shape[1]


def test_auto_mode_selects_largest_color_region() -> None:
    image = np.zeros((64, 64, 3), dtype=np.uint8)
    image[:16, :16] = (0, 0, 255)
    image[20:60, 20:60] = (255, 0, 0)
    hsv_img = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)

    mask = segment_color(hsv_img, "auto")

    assert cv2.countNonZero(mask) == 40 * 40
    assert cv2.countNonZero(mask[20:60, 20:60]) == 40 * 40


def test_auto_mode_raises_saturation_floor_for_low_light_background() -> None:
    hsv_image = np.full((96, 96, 3), (25, 85, 55), dtype=np.uint8)
    cv2.circle(hsv_image, (48, 48), 25, (0, 220, 80), thickness=-1)
    image = cv2.cvtColor(hsv_image, cv2.COLOR_HSV2BGR)
    hsv_image = cv2.cvtColor(preprocess_image(image), cv2.COLOR_BGR2HSV)

    mask = segment_color(hsv_image, "auto")

    assert cv2.countNonZero(mask) > 500
    assert cv2.countNonZero(mask[:10, :10]) == 0


def test_morphology_removes_specks_and_fills_small_holes() -> None:
    mask = np.zeros((80, 80), dtype=np.uint8)
    mask[20:60, 20:60] = 255
    mask[35:38, 35:38] = 0
    mask[5, 5] = 255

    cleaned = clean_mask(mask, kernel=5)

    assert cleaned.dtype == np.uint8
    assert set(np.unique(cleaned)).issubset({0, 255})
    assert cleaned[5, 5] == 0
    assert cleaned[36, 36] == 255
    assert cv2.countNonZero(cleaned[20:60, 20:60]) > cv2.countNonZero(
        mask[20:60, 20:60]
    )


def test_canny_edges_are_binary_and_match_input_dimensions() -> None:
    mask = np.zeros((80, 80), dtype=np.uint8)
    cv2.rectangle(mask, (20, 20), (60, 60), 255, thickness=-1)

    edges = detect_edges(mask, canny_low=50, canny_high=150)

    assert edges.shape == mask.shape
    assert edges.dtype == np.uint8
    assert set(np.unique(edges)).issubset({0, 255})
    assert cv2.countNonZero(edges) > 0


def test_pipeline_processes_dataset_sample_when_available() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    dataset_images = backend_dir / "dataset" / "images"
    sample_path = next(
        (
            path
            for path in sorted(dataset_images.glob("*"))
            if path.suffix.lower() in {".jpg", ".jpeg", ".png"}
        ),
        None,
    )
    if sample_path is None:
        pytest.skip("No sample image is present in backend/dataset/images/")

    sample = cv2.imread(str(sample_path), cv2.IMREAD_COLOR)
    assert sample is not None
    previews = process_image(sample)

    assert set(previews) == RESULT_FIELDS
    assert set(previews["stages"]) == PREVIEW_STAGES
    for stage in ("cleaned", "edges"):
        decoded = base64.b64decode(previews["stages"][stage], validate=True)
        assert decoded
        assert cv2.imdecode(
            np.frombuffer(decoded, dtype=np.uint8), cv2.IMREAD_GRAYSCALE
        ) is not None


def test_low_light_dataset_predictions_are_correct() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    dataset_dir = backend_dir / "dataset"
    labels_path = dataset_dir / "labels.csv"
    if not labels_path.is_file():
        pytest.skip("The labeled dataset is unavailable")

    import pandas as pd

    labels = pd.read_csv(labels_path)
    low_light_rows = labels[labels["lighting"] == "Low"]
    if low_light_rows.empty:
        pytest.skip("The dataset has no low-light samples")

    for row in low_light_rows.to_dict(orient="records"):
        image_path = dataset_dir / "images" / row["filename"]
        image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
        assert image is not None, f"Could not read {image_path}"
        result = process_image(image, mode="auto")
        assert result["color"] == row["true_color"], row["filename"]
        assert result["shape"] == row["true_shape"], row["filename"]


def test_pipeline_returns_unknown_shape_when_no_color_contour_exists() -> None:
    image = np.full((128, 128, 3), 120, dtype=np.uint8)

    result = process_image(image)

    assert result["color"] == "None"
    assert result["shape"] == "Unrecognized"
    assert result["instruction"] == "No Code Detected"
    assert result["confidence"] == 0.0
    assert result["shape_metrics"]["area"] == 0
    assert result["stages"]["contour"]
    assert "error" not in result


@pytest.mark.parametrize(
    "filename",
    [
        "blue_circle_bright_01.jpg",
        "red_triangle_normal_01.jpg",
        "green_square_low_01.jpg",
        "yellow_star_bright_01.jpg",
        "blue_triangle_low_01.jpg",
        "red_circle_bright_01.jpg",
    ],
)
def test_project_image_guard_accepts_supported_dataset_samples(filename: str) -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    image = cv2.imread(
        str(backend_dir / "dataset" / "images" / filename),
        cv2.IMREAD_COLOR,
    )

    assert image is not None
    assert is_supported_project_image(image)


def test_project_image_guard_rejects_unrelated_image() -> None:
    image = np.full((256, 256, 3), (230, 220, 200), dtype=np.uint8)
    cv2.rectangle(image, (8, 8), (150, 150), (0, 255, 255), thickness=-1)

    assert not is_supported_project_image(image)


@pytest.mark.parametrize(
    ("color", "shape", "expected"),
    [
        (
            "Blue",
            "Triangle",
            (
                "Blue",
                "Triangle",
                "Checkpoint North · Andheri East → One BKC · Bandra Kurla Complex",
            ),
        ),
        (
            "Red",
            "Circle",
            (
                "Red",
                "Circle",
                "Hub Alpha · Bandra Kurla Complex → Godrej One · Vikhroli East",
            ),
        ),
    ],
)
def test_decode_code_maps_valid_color_shape_pairs(
    color: str, shape: str, expected: tuple[str, str, str]
) -> None:
    assert decode_code(color, shape) == expected


@pytest.mark.parametrize(
    ("color", "shape"),
    [("None", "Circle"), ("Blue", "Unknown"), (None, None)],
)
def test_decode_code_returns_no_code_for_invalid_pair(
    color: str | None, shape: str | None
) -> None:
    assert decode_code(color, shape) == ("None", "Unrecognized", "No Code Detected")


def test_confidence_is_bounded_and_decreases_for_poor_shape_fit() -> None:
    mask = np.zeros((100, 100), dtype=np.uint8)
    mask[20:80, 20:80] = 255
    metrics = {
        "area": 3000.0,
        "perimeter": 200.0,
        "corners": 3,
        "circularity": 0.8,
        "solidity": 0.9,
        "aspect_ratio": 1.0,
    }

    good_fit = calculate_confidence(mask.shape, mask, metrics, "Triangle")
    poor_fit = calculate_confidence(mask.shape, mask, {**metrics, "corners": 9}, "Triangle")

    assert 0.0 <= good_fit <= 1.0
    assert 0.0 <= poor_fit <= 1.0
    assert good_fit > poor_fit
