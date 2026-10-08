"""Shared utility helpers for the DabbaDecode backend."""

from __future__ import annotations

import base64
from pathlib import Path
from typing import BinaryIO, Protocol

import cv2
import numpy as np


ALLOWED_IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png"})


class ImageUpload(Protocol):
    """Minimal upload interface used by Flask's uploaded file objects."""

    filename: str | None
    stream: BinaryIO


def resize_image(img: np.ndarray, max_side: int = 800) -> np.ndarray:
    """Scale an image down to max_side while preserving its aspect ratio."""
    if max_side <= 0:
        raise ValueError("max_side must be a positive integer")
    if img.size == 0 or img.ndim not in (2, 3):
        raise ValueError("img must be a non-empty grayscale or color image")

    height, width = img.shape[:2]
    largest_side = max(height, width)
    if largest_side <= max_side:
        return img

    scale = max_side / largest_side
    resized_width = max(1, round(width * scale))
    resized_height = max(1, round(height * scale))
    return cv2.resize(img, (resized_width, resized_height), interpolation=cv2.INTER_AREA)


def encode_image_base64(img: np.ndarray) -> str:
    """Encode a BGR or grayscale image as a raw base64 PNG string."""
    if img.size == 0 or img.ndim not in (2, 3):
        raise ValueError("img must be a non-empty grayscale or color image")

    success, encoded = cv2.imencode(".png", img)
    if not success:
        raise ValueError("OpenCV could not encode the image as PNG")
    return base64.b64encode(encoded).decode("ascii")


def is_safe_image_format(filename: str | None) -> bool:
    """Return whether a filename has an allowed raster-image extension."""
    return bool(filename and Path(filename).suffix.lower() in ALLOWED_IMAGE_EXTENSIONS)


def is_valid_image_upload(upload: ImageUpload | None) -> bool:
    """Check an upload's extension and confirm its bytes decode as an image."""
    if upload is None or not is_safe_image_format(upload.filename):
        return False

    stream = upload.stream
    position = stream.tell()
    try:
        stream.seek(0)
        image_bytes = stream.read()
    finally:
        stream.seek(position)

    if not image_bytes:
        return False

    try:
        decoded = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    except cv2.error:
        return False
    return decoded is not None
