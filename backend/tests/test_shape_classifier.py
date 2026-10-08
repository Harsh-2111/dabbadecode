"""Tests for contour measurement and geometry-based shape classification."""

import base64
import math
from pathlib import Path

import cv2
import numpy as np
import pytest

from pipeline import process_image
from shape_classifier import (
    calculate_metrics,
    classify_shape,
    draw_contour_preview,
    extract_largest_contour,
)


def shape_mask(shape: str) -> np.ndarray:
    """Create a clean synthetic binary mask with a known geometric shape."""
    mask = np.zeros((160, 160), dtype=np.uint8)
    if shape == "Circle":
        cv2.circle(mask, (80, 80), 40, 255, -1)
    elif shape == "Square":
        cv2.rectangle(mask, (40, 40), (120, 120), 255, -1)
    elif shape == "Triangle":
        cv2.fillPoly(
            mask,
            [np.array([[80, 30], [30, 120], [130, 120]], dtype=np.int32)],
            255,
        )
    elif shape == "Star":
        points = []
        for index in range(10):
            radius = 48 if index % 2 == 0 else 20
            angle = -math.pi / 2 + index * math.pi / 5
            points.append(
                (
                    round(80 + radius * math.cos(angle)),
                    round(80 + radius * math.sin(angle)),
                )
            )
        cv2.fillPoly(mask, [np.asarray(points, dtype=np.int32)], 255)
    else:
        raise ValueError(f"Unknown synthetic test shape: {shape}")
    return mask


@pytest.mark.parametrize("expected_shape", ["Circle", "Square", "Triangle", "Star"])
def test_known_synthetic_shapes_are_classified_with_valid_metrics(
    expected_shape: str,
) -> None:
    contour = extract_largest_contour(shape_mask(expected_shape))

    assert contour is not None
    result = classify_shape(contour)
    metrics = result["metrics"]

    assert result["shape"] == expected_shape
    assert metrics["area"] > 500
    assert metrics["perimeter"] > 0
    assert metrics["corners"] >= 3
    assert 0 < metrics["circularity"] <= 1.1
    assert 0 < metrics["solidity"] <= 1
    assert metrics["aspect_ratio"] > 0


def test_extract_largest_contour_filters_tiny_noise() -> None:
    mask = shape_mask("Square")
    mask[5:10, 5:10] = 255

    contour = extract_largest_contour(mask, min_area=500)

    assert contour is not None
    assert cv2.contourArea(contour) > 500
    assert classify_shape(contour)["shape"] == "Square"


def test_no_contour_above_threshold_returns_none() -> None:
    mask = np.zeros((32, 32), dtype=np.uint8)
    cv2.rectangle(mask, (2, 2), (5, 5), 255, -1)

    assert extract_largest_contour(mask, min_area=500) is None


def test_metrics_include_expected_geometric_values() -> None:
    contour = extract_largest_contour(shape_mask("Square"))
    assert contour is not None

    metrics = calculate_metrics(contour)

    assert metrics["corners"] == 4
    assert metrics["aspect_ratio"] == pytest.approx(1.0)
    assert metrics["area"] == pytest.approx(6400.0)
    assert metrics["perimeter"] > 0
    assert metrics["circularity"] > 0


def test_contour_preview_is_drawn_without_mutating_original() -> None:
    mask = shape_mask("Triangle")
    contour = extract_largest_contour(mask)
    assert contour is not None
    original = np.zeros((160, 160, 3), dtype=np.uint8)

    preview = draw_contour_preview(original, contour)

    assert preview.shape == original.shape
    assert np.any(np.all(preview == (0, 255, 0), axis=2))
    assert not np.any(original)


@pytest.mark.parametrize(
    ("filename", "expected_shape"),
    [
        ("blue_circle_bright_01.jpg", "Circle"),
        ("red_square_normal_01.jpg", "Square"),
        ("green_triangle_normal_01.jpg", "Triangle"),
        ("yellow_star_normal_01.jpg", "Star"),
    ],
)
def test_labeled_dataset_images_are_classified_and_have_contour_preview(
    filename: str, expected_shape: str
) -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    image_path = backend_dir / "images" / filename
    if not image_path.is_file():
        pytest.skip(f"Dataset example is unavailable: {filename}")

    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
    assert image is not None
    result = process_image(image)

    assert result["shape"] == expected_shape
    preview = base64.b64decode(result["stages"]["contour"], validate=True)
    assert preview
    assert cv2.imdecode(np.frombuffer(preview, dtype=np.uint8), cv2.IMREAD_COLOR) is not None
    assert result["shape_metrics"]["area"] > 500
