"""Contour extraction, geometric metrics, and shape classification."""

from __future__ import annotations

import math
from typing import TypedDict

import cv2
import numpy as np


class ShapeMetrics(TypedDict):
    """Geometric measurements for a detected contour."""

    area: float
    perimeter: float
    corners: int
    circularity: float
    solidity: float
    aspect_ratio: float


class ShapeResult(TypedDict):
    """Classification result and contour metrics."""

    shape: str
    metrics: ShapeMetrics


def _validate_mask(mask: np.ndarray) -> None:
    """Require a non-empty uint8 single-channel mask."""
    if (
        not isinstance(mask, np.ndarray)
        or mask.dtype != np.uint8
        or mask.ndim != 2
        or mask.shape[0] == 0
        or mask.shape[1] == 0
    ):
        raise ValueError("mask must be a non-empty uint8 single-channel image")


def _validate_contour(contour: np.ndarray) -> np.ndarray:
    """Validate and normalize contour coordinates for OpenCV."""
    if (
        not isinstance(contour, np.ndarray)
        or contour.ndim not in (2, 3)
        or contour.size == 0
        or contour.shape[-1] != 2
        or contour.size < 6
        or not np.issubdtype(contour.dtype, np.number)
        or not np.isfinite(contour).all()
    ):
        raise ValueError("contour must contain at least three finite 2D points")
    return np.ascontiguousarray(contour.reshape(-1, 1, 2), dtype=np.int32)


def extract_largest_contour(
    mask: np.ndarray, min_area: float = 500.0
) -> np.ndarray | None:
    """Return the largest external contour exceeding min_area, if any."""
    _validate_mask(mask)
    if (
        isinstance(min_area, bool)
        or not isinstance(min_area, (int, float))
        or not math.isfinite(min_area)
        or min_area < 0
    ):
        raise ValueError("min_area must be a non-negative finite number")

    contours, _ = cv2.findContours(
        mask.copy(), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    valid_contours = [
        contour
        for contour in contours
        if cv2.contourArea(contour) > min_area
    ]
    if not valid_contours:
        return None
    return max(valid_contours, key=cv2.contourArea)


def calculate_metrics(contour: np.ndarray) -> ShapeMetrics:
    """Calculate area, perimeter, circularity, corners, solidity, and aspect ratio."""
    contour = _validate_contour(contour)
    area = float(cv2.contourArea(contour))
    perimeter = float(cv2.arcLength(contour, True))
    convex_hull_area = float(cv2.contourArea(cv2.convexHull(contour)))
    x, y, width, height = cv2.boundingRect(contour)
    approximation = cv2.approxPolyDP(contour, 0.02 * perimeter, True)

    return {
        "area": area,
        "perimeter": perimeter,
        "corners": len(approximation),
        "circularity": (
            4.0 * math.pi * area / (perimeter * perimeter)
            if perimeter > 0
            else 0.0
        ),
        "solidity": area / convex_hull_area if convex_hull_area > 0 else 0.0,
        "aspect_ratio": width / height if height > 0 else 0.0,
    }


def classify_shape(contour: np.ndarray) -> ShapeResult:
    """Classify a contour using only its geometric measurements."""
    metrics = calculate_metrics(contour)
    corners = metrics["corners"]

    if corners == 3:
        shape = "Triangle"
    elif corners == 4 and 0.85 <= metrics["aspect_ratio"] <= 1.15:
        shape = "Square"
    elif metrics["circularity"] > 0.75 and metrics["solidity"] >= 0.85:
        shape = "Circle"
    elif metrics["solidity"] < 0.85 or corners >= 8:
        shape = "Star"
    else:
        shape = "Unknown"
    return {"shape": shape, "metrics": metrics}


def draw_contour_preview(
    original_image: np.ndarray, contour: np.ndarray | None
) -> np.ndarray:
    """Draw the selected contour in green on a copy of a BGR image."""
    if (
        not isinstance(original_image, np.ndarray)
        or original_image.dtype != np.uint8
        or original_image.ndim != 3
        or original_image.shape[2] != 3
        or original_image.shape[0] == 0
        or original_image.shape[1] == 0
    ):
        raise ValueError("original_image must be a non-empty uint8 BGR image")

    preview = original_image.copy()
    if contour is not None:
        validated = _validate_contour(contour)
        cv2.drawContours(preview, [validated], -1, (0, 255, 0), 2)
    return preview


def empty_metrics() -> ShapeMetrics:
    """Return neutral metrics for an image with no qualifying contours."""
    return {
        "area": 0.0,
        "perimeter": 0.0,
        "corners": 0,
        "circularity": 0.0,
        "solidity": 0.0,
        "aspect_ratio": 0.0,
    }
