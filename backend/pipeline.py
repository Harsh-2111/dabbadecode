"""Classical preprocessing and color segmentation for tiffin lid images."""

from __future__ import annotations

from collections.abc import Mapping
from typing import TypedDict

import cv2
import numpy as np

from config import (
    CLAHE_CLIP_LIMIT,
    CLAHE_TILE_GRID_SIZE,
    COLOR_HSV_RANGES,
    COLOR_INSTRUCTIONS,
    DEFAULT_TUNER_PARAMS,
    GAUSSIAN_BLUR_KERNEL_SIZE,
    LOW_LIGHT_MEDIAN_VALUE_THRESHOLD,
    LOW_LIGHT_SATURATION_MIN,
    SYMBOL_INSTRUCTIONS,
)
from shape_classifier import (
    ShapeMetrics,
    classify_shape,
    draw_contour_preview,
    empty_metrics,
    extract_largest_contour,
)
from utils import encode_image_base64, resize_image


COLOR_NAMES = ("Red", "Blue", "Green", "Yellow")
HSV_KEYS = ("h_min", "h_max", "s_min", "s_max", "v_min", "v_max")


class StagePreviews(TypedDict):
    """Base64 previews for the six visual pipeline stages."""

    original: str
    hsv: str
    mask: str
    cleaned: str
    edges: str
    contour: str


class ApiShapeMetrics(TypedDict):
    """Shape metrics exposed by the frontend API contract."""

    area: int
    perimeter: float
    corners: int
    circularity: float


class PipelineResult(TypedDict):
    """End-to-end decoded result matching the frontend API contract."""

    color: str
    shape: str
    confidence: float
    instruction: str
    stages: StagePreviews
    shape_metrics: ApiShapeMetrics


def _validate_color_image(img: np.ndarray) -> None:
    """Require a non-empty uint8 BGR image."""
    if (
        not isinstance(img, np.ndarray)
        or img.dtype != np.uint8
        or img.ndim != 3
        or img.shape[2] != 3
        or img.shape[0] == 0
        or img.shape[1] == 0
    ):
        raise ValueError("img must be a non-empty uint8 BGR image")


def preprocess_image(img: np.ndarray) -> np.ndarray:
    """Resize, denoise, and equalize the Value channel of a BGR image."""
    _validate_color_image(img)
    resized = resize_image(img, max_side=800)
    blur_size = GAUSSIAN_BLUR_KERNEL_SIZE
    blurred = cv2.GaussianBlur(resized, (blur_size, blur_size), 0)

    hsv = cv2.cvtColor(blurred, cv2.COLOR_BGR2HSV)
    hue, saturation, value = cv2.split(hsv)
    clahe = cv2.createCLAHE(
        clipLimit=CLAHE_CLIP_LIMIT,
        tileGridSize=CLAHE_TILE_GRID_SIZE,
    )
    enhanced_value = clahe.apply(value)
    enhanced_hsv = cv2.merge((hue, saturation, enhanced_value))
    return cv2.cvtColor(enhanced_hsv, cv2.COLOR_HSV2BGR)


def _validate_hsv_image(hsv_img: np.ndarray) -> None:
    """Require a non-empty uint8 OpenCV HSV image."""
    if (
        not isinstance(hsv_img, np.ndarray)
        or hsv_img.dtype != np.uint8
        or hsv_img.ndim != 3
        or hsv_img.shape[2] != 3
        or hsv_img.shape[0] == 0
        or hsv_img.shape[1] == 0
    ):
        raise ValueError("hsv_img must be a non-empty uint8 HSV image")


def _mask_ranges(
    hsv_img: np.ndarray,
    ranges: tuple[tuple[tuple[int, int, int], tuple[int, int, int]], ...],
) -> np.ndarray:
    """Combine one or more HSV ranges into a single binary mask."""
    mask = np.zeros(hsv_img.shape[:2], dtype=np.uint8)
    for lower, upper in ranges:
        mask = cv2.bitwise_or(
            mask,
            cv2.inRange(
                hsv_img,
                np.asarray(lower, dtype=np.uint8),
                np.asarray(upper, dtype=np.uint8),
            ),
        )
    return mask


def _manual_range(params: Mapping[str, int]) -> tuple[
    tuple[tuple[int, int, int], tuple[int, int, int]], ...
]:
    """Create a manual HSV threshold, splitting hue when it wraps around."""
    missing = [key for key in HSV_KEYS if key not in params]
    if missing:
        raise ValueError(f"Missing HSV parameters: {', '.join(missing)}")

    values = {key: params[key] for key in HSV_KEYS}
    limits = {"h_min": 179, "h_max": 179, "s_min": 255, "s_max": 255, "v_min": 255, "v_max": 255}
    for key, value in values.items():
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= limits[key]:
            raise ValueError(f"{key} must be an integer from 0 to {limits[key]}")
    if values["s_min"] > values["s_max"] or values["v_min"] > values["v_max"]:
        raise ValueError("s_min and v_min must not exceed their maximums")

    saturation = (values["s_min"], values["v_min"])
    saturation_max = (values["s_max"], values["v_max"])
    if values["h_min"] <= values["h_max"]:
        return (
            (
                (values["h_min"], *saturation),
                (values["h_max"], *saturation_max),
            ),
        )
    return (
        ((0, *saturation), (values["h_max"], *saturation_max)),
        ((values["h_min"], *saturation), (179, *saturation_max)),
    )


def segment_color(
    hsv_img: np.ndarray,
    color_name: str,
    params: Mapping[str, int] | None = None,
) -> np.ndarray:
    """Segment a named color, all colors in auto mode, or a manual HSV range."""
    _validate_hsv_image(hsv_img)
    if not isinstance(color_name, str) or not color_name.strip():
        raise ValueError("color_name must be a non-empty string")
    normalized_name = color_name.strip().lower()
    if normalized_name == "auto":
        ranges_by_color = COLOR_HSV_RANGES
        if float(np.median(hsv_img[:, :, 2])) < LOW_LIGHT_MEDIAN_VALUE_THRESHOLD:
            ranges_by_color = {
                name: tuple(
                    ((lower[0], LOW_LIGHT_SATURATION_MIN, lower[2]), upper)
                    for lower, upper in ranges
                )
                for name, ranges in COLOR_HSV_RANGES.items()
            }
        masks = [
            _mask_ranges(hsv_img, ranges_by_color[name])
            for name in COLOR_NAMES
        ]
        valid_masks = [mask for mask in masks if cv2.countNonZero(mask) > 0]
        if not valid_masks:
            return np.zeros(hsv_img.shape[:2], dtype=np.uint8)
        return max(valid_masks, key=cv2.countNonZero)

    if params is not None or normalized_name == "manual":
        if params is None:
            raise ValueError("params are required for manual color segmentation")
        return _mask_ranges(hsv_img, _manual_range(params))

    for known_name in COLOR_NAMES:
        if normalized_name == known_name.lower():
            return _mask_ranges(hsv_img, COLOR_HSV_RANGES[known_name])
    raise ValueError(f"Unsupported color name: {color_name}")


def identify_color(
    hsv_img: np.ndarray,
    mode: str,
    params: Mapping[str, int] | None,
    mask: np.ndarray,
) -> str | None:
    """Identify which configured color range best matches the segmented pixels."""
    if mode.strip().lower() in COLOR_INSTRUCTIONS and params is None:
        return next(
            (name for name in COLOR_INSTRUCTIONS if name.lower() == mode.strip().lower()),
            None,
        )

    selected_pixels = cv2.countNonZero(mask)
    if selected_pixels == 0:
        return None

    counts = {
        color: cv2.countNonZero(cv2.bitwise_and(mask, _mask_ranges(hsv_img, ranges)))
        for color, ranges in COLOR_HSV_RANGES.items()
    }
    color, matched_pixels = max(counts.items(), key=lambda item: item[1])
    return color if matched_pixels > 0 else None


def is_supported_project_image(img: np.ndarray) -> bool:
    """Check for a substantial, centered project-color mark using classical HSV rules."""
    _validate_color_image(img)
    resized = resize_image(img, max_side=256)
    hsv_img = cv2.cvtColor(resized, cv2.COLOR_BGR2HSV)
    height, width = hsv_img.shape[:2]

    for ranges in COLOR_HSV_RANGES.values():
        mask = np.zeros((height, width), dtype=np.uint8)
        for lower, upper in ranges:
            mask = cv2.bitwise_or(
                mask,
                cv2.inRange(
                    hsv_img,
                    np.asarray((lower[0], 120, 18), dtype=np.uint8),
                    np.asarray((upper[0], 255, 255), dtype=np.uint8),
                ),
            )
        count, _, stats, centroids = cv2.connectedComponentsWithStats(
            mask, connectivity=8
        )
        for label in range(1, count):
            x, y, box_width, box_height, area = stats[label]
            center_x, center_y = centroids[label]
            if (
                area / (height * width) >= 0.025
                and box_width / width >= 0.22
                and box_height / height >= 0.22
                and abs(center_x - width / 2) / width <= 0.12
                and abs(center_y - height / 2) / height <= 0.12
            ):
                return True
    return False


def decode_code(color: str | None, shape: str | None) -> tuple[str, str, str]:
    """Map valid color and shape labels to an illustrative Mumbai route."""
    if color not in COLOR_INSTRUCTIONS or shape not in SYMBOL_INSTRUCTIONS:
        return "None", "Unrecognized", "No Code Detected"
    return color, shape, f"{COLOR_INSTRUCTIONS[color]} → {SYMBOL_INSTRUCTIONS[shape]}"


def calculate_confidence(
    image_shape: tuple[int, ...],
    mask: np.ndarray,
    metrics: ShapeMetrics,
    shape: str,
) -> float:
    """Calculate a bounded, explainable score from area, shape fit, and mask density."""
    if len(image_shape) < 2 or image_shape[0] <= 0 or image_shape[1] <= 0:
        raise ValueError("image_shape must contain positive height and width")
    if (
        not isinstance(mask, np.ndarray)
        or mask.ndim != 2
        or mask.dtype != np.uint8
        or mask.shape != image_shape[:2]
    ):
        raise ValueError("mask must be a uint8 single-channel image matching image_shape")

    image_area = float(image_shape[0] * image_shape[1])
    area_fraction = max(0.0, min(metrics["area"] / image_area, 1.0))
    area_score = min(area_fraction / 0.05, 1.0)
    density = cv2.countNonZero(mask) / image_area
    density_score = min(density / 0.05, 1.0)

    expected_corners = {"Triangle": 3, "Square": 4, "Star": 10}
    if shape == "Circle":
        shape_fit = max(0.0, min(metrics["circularity"] / 0.9, 1.0))
    elif shape in expected_corners:
        corner_error = abs(metrics["corners"] - expected_corners[shape])
        shape_fit = 1.0 / (1.0 + corner_error / expected_corners[shape])
    else:
        shape_fit = 0.0

    confidence = 0.35 * area_score + 0.40 * shape_fit + 0.25 * density_score
    return float(max(0.0, min(confidence, 1.0)))


def clean_mask(mask: np.ndarray, kernel: int = 5) -> np.ndarray:
    """Remove small foreground noise and fill small holes in a binary mask."""
    if (
        not isinstance(mask, np.ndarray)
        or mask.dtype != np.uint8
        or mask.ndim != 2
        or mask.shape[0] == 0
        or mask.shape[1] == 0
    ):
        raise ValueError("mask must be a non-empty uint8 single-channel image")
    if isinstance(kernel, bool) or not isinstance(kernel, int) or kernel <= 0:
        raise ValueError("kernel must be a positive integer")

    structuring_element = cv2.getStructuringElement(
        cv2.MORPH_RECT, (kernel, kernel)
    )
    opened = cv2.morphologyEx(
        mask, cv2.MORPH_OPEN, structuring_element
    )
    return cv2.morphologyEx(opened, cv2.MORPH_CLOSE, structuring_element)


def detect_edges(
    cleaned_mask: np.ndarray,
    canny_low: int = DEFAULT_TUNER_PARAMS["canny_low"],
    canny_high: int = DEFAULT_TUNER_PARAMS["canny_high"],
) -> np.ndarray:
    """Run Canny edge detection on a cleaned binary mask."""
    if (
        not isinstance(cleaned_mask, np.ndarray)
        or cleaned_mask.dtype != np.uint8
        or cleaned_mask.ndim != 2
        or cleaned_mask.shape[0] == 0
        or cleaned_mask.shape[1] == 0
    ):
        raise ValueError(
            "cleaned_mask must be a non-empty uint8 single-channel image"
        )
    if (
        isinstance(canny_low, bool)
        or isinstance(canny_high, bool)
        or not isinstance(canny_low, int)
        or not isinstance(canny_high, int)
        or canny_low < 0
        or canny_high < 0
        or canny_low > canny_high
    ):
        raise ValueError("Canny thresholds must be non-negative integers with low <= high")
    return cv2.Canny(cleaned_mask, canny_low, canny_high)


def process_image(
    img: np.ndarray,
    mode: str = "auto",
    params: Mapping[str, int] | None = None,
) -> PipelineResult:
    """Process a BGR image and return a decoded result matching the API contract."""
    _validate_color_image(img)
    resized = resize_image(img, max_side=800)
    preprocessed = preprocess_image(resized)
    hsv_img = cv2.cvtColor(preprocessed, cv2.COLOR_BGR2HSV)
    mask = segment_color(hsv_img, mode, params)
    kernel = DEFAULT_TUNER_PARAMS["kernel"] if params is None else params.get(
        "kernel", DEFAULT_TUNER_PARAMS["kernel"]
    )
    canny_low = DEFAULT_TUNER_PARAMS["canny_low"] if params is None else params.get(
        "canny_low", DEFAULT_TUNER_PARAMS["canny_low"]
    )
    canny_high = DEFAULT_TUNER_PARAMS["canny_high"] if params is None else params.get(
        "canny_high", DEFAULT_TUNER_PARAMS["canny_high"]
    )
    cleaned = clean_mask(mask, kernel=kernel)
    edges = detect_edges(cleaned, canny_low=canny_low, canny_high=canny_high)
    contour = extract_largest_contour(cleaned)
    if contour is None:
        shape = "Unknown"
        metrics = empty_metrics()
    else:
        classification = classify_shape(contour)
        shape = classification["shape"]
        metrics = classification["metrics"]
    contour_preview = draw_contour_preview(resized, contour)
    detected_color = identify_color(hsv_img, mode, params, mask)
    color, shape, instruction = decode_code(detected_color, shape)
    if instruction == "No Code Detected":
        confidence = 0.0
    else:
        confidence = calculate_confidence(
            resized.shape, cleaned, metrics, shape
        )
    api_metrics: ApiShapeMetrics = {
        "area": int(round(metrics["area"])),
        "perimeter": float(metrics["perimeter"]),
        "corners": int(metrics["corners"]),
        "circularity": float(metrics["circularity"]),
    }
    stages: StagePreviews = {
        "original": encode_image_base64(resized),
        "hsv": encode_image_base64(hsv_img),
        "mask": encode_image_base64(mask),
        "cleaned": encode_image_base64(cleaned),
        "edges": encode_image_base64(edges),
        "contour": encode_image_base64(contour_preview),
    }
    return {
        "color": color,
        "shape": shape,
        "confidence": confidence,
        "instruction": instruction,
        "stages": stages,
        "shape_metrics": api_metrics,
    }


def run_pipeline(
    img: np.ndarray,
    mode: str = "auto",
    params: Mapping[str, int] | None = None,
) -> PipelineResult:
    """Alias for the public eight-stage image-processing operation."""
    return process_image(img, mode=mode, params=params)
