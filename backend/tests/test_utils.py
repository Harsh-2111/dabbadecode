"""Unit tests for backend configuration and shared image utilities."""

import base64
import importlib
import io

import cv2
import numpy as np
import pytest
from werkzeug.datastructures import FileStorage

import config
from utils import (
    encode_image_base64,
    is_safe_image_format,
    is_valid_image_upload,
    resize_image,
)


def test_backend_modules_import() -> None:
    """Ensure each foundational module can be imported from the backend."""
    module_names = (
        "app",
        "pipeline",
        "shape_classifier",
        "config",
        "utils",
        "evaluate",
    )

    for module_name in module_names:
        module = importlib.import_module(module_name)
        assert module.__name__ == module_name


@pytest.mark.parametrize(
    ("shape", "expected"),
    [
        ((1600, 800, 3), (800, 400)),
        ((800, 1600), (400, 800)),
        ((1600, 1600, 3), (800, 800)),
    ],
)
def test_resize_image_scales_down_and_preserves_aspect_ratio(
    shape: tuple[int, ...], expected: tuple[int, int]
) -> None:
    image = np.zeros(shape, dtype=np.uint8)

    resized = resize_image(image)

    assert resized.shape[:2] == expected


def test_resize_image_leaves_small_image_unchanged() -> None:
    image = np.zeros((200, 100, 3), dtype=np.uint8)
    assert resize_image(image) is image


def test_resize_image_rejects_non_positive_max_side() -> None:
    with pytest.raises(ValueError, match="positive"):
        resize_image(np.zeros((2, 2), dtype=np.uint8), max_side=0)


@pytest.mark.parametrize("image", [np.zeros((8, 12), dtype=np.uint8), np.zeros((8, 12, 3), dtype=np.uint8)])
def test_encode_image_base64_returns_decodable_png(image: np.ndarray) -> None:
    encoded = encode_image_base64(image)

    assert not encoded.startswith("data:")
    decoded_bytes = base64.b64decode(encoded, validate=True)
    decoded = cv2.imdecode(np.frombuffer(decoded_bytes, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    assert decoded is not None
    assert decoded.shape[:2] == image.shape[:2]


@pytest.mark.parametrize("filename", ["lid.jpg", "lid.JPEG", "lid.png"])
def test_safe_image_formats_accept_supported_extensions(filename: str) -> None:
    assert is_safe_image_format(filename)


@pytest.mark.parametrize("filename", [None, "", "lid.gif", "lid.png.exe", "../lid.bmp"])
def test_safe_image_formats_reject_unsupported_extensions(filename: str | None) -> None:
    assert not is_safe_image_format(filename)


def test_valid_image_upload_accepts_decodable_image_and_restores_stream() -> None:
    success, encoded = cv2.imencode(".png", np.zeros((8, 8, 3), dtype=np.uint8))
    assert success
    upload = FileStorage(stream=io.BytesIO(encoded.tobytes()), filename="lid.png")
    upload.stream.seek(3)

    assert is_valid_image_upload(upload)
    assert upload.stream.tell() == 3


@pytest.mark.parametrize(
    ("filename", "content"),
    [
        ("lid.exe", b"not an image"),
        ("lid.jpg", b"not an image"),
        ("lid.jpg", b""),
    ],
)
def test_valid_image_upload_rejects_unsafe_or_invalid_content(
    filename: str, content: bytes
) -> None:
    upload = FileStorage(stream=io.BytesIO(content), filename=filename)
    assert not is_valid_image_upload(upload)


@pytest.mark.parametrize(
    ("color", "expected"),
    [
        ("Red", "Hub Alpha · Bandra Kurla Complex"),
        ("Blue", "Checkpoint North · Andheri East"),
        ("Green", "Dispatch Node · Lower Parel"),
        ("Yellow", "Service Stop · Powai"),
    ],
)
def test_color_instruction_mapping(color: str, expected: str) -> None:
    assert config.COLOR_INSTRUCTIONS[color] == expected


@pytest.mark.parametrize(
    ("symbol", "expected"),
    [
        ("Circle", "Godrej One · Vikhroli East"),
        ("Square", "Peninsula Corporate Park · Lower Parel"),
        ("Triangle", "One BKC · Bandra Kurla Complex"),
        ("Star", "Express Towers · Nariman Point"),
    ],
)
def test_symbol_instruction_mapping(symbol: str, expected: str) -> None:
    assert config.SYMBOL_INSTRUCTIONS[symbol] == expected


def test_combined_delivery_instruction() -> None:
    assert config.get_delivery_instruction("Blue", "Triangle") == (
        "Checkpoint North · Andheri East → One BKC · Bandra Kurla Complex"
    )


def test_red_hsv_range_wraps_around_hue_boundary() -> None:
    red_ranges = config.COLOR_HSV_RANGES["Red"]
    assert red_ranges[0][0][0] == 0
    assert red_ranges[0][1][0] == 10
    assert red_ranges[1][0][0] == 170
    assert red_ranges[1][1][0] == 179


def test_default_tuner_parameters_match_blue_preset() -> None:
    assert config.DEFAULT_TUNER_PARAMS == {
        "h_min": 95,
        "h_max": 130,
        "s_min": 70,
        "s_max": 255,
        "v_min": 25,
        "v_max": 255,
        "kernel": 5,
        "canny_low": 50,
        "canny_high": 150,
    }
