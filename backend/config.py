"""Configuration values for the DabbaDecode backend."""

from __future__ import annotations

from typing import TypeAlias

HSVRange: TypeAlias = tuple[tuple[int, int, int], tuple[int, int, int]]

# Keep these thresholds separate from the manual tuner: low-light auto mode
# needs to reject weakly saturated steel/background pixels without changing
# user-controlled HSV values.
GAUSSIAN_BLUR_KERNEL_SIZE: int = 3
CLAHE_CLIP_LIMIT: float = 1.5
CLAHE_TILE_GRID_SIZE: tuple[int, int] = (8, 8)
LOW_LIGHT_MEDIAN_VALUE_THRESHOLD: int = 110
LOW_LIGHT_SATURATION_MIN: int = 100

COLOR_HSV_RANGES: dict[str, tuple[HSVRange, ...]] = {
    "Red": (
        ((0, 70, 25), (10, 255, 255)),
        ((170, 70, 25), (179, 255, 255)),
    ),
    "Blue": (((95, 70, 25), (130, 255, 255)),),
    "Green": (((40, 70, 25), (85, 255, 255)),),
    "Yellow": (((18, 70, 25), (35, 255, 255)),),
}

COLOR_INSTRUCTIONS: dict[str, str] = {
    "Red": "Hub Alpha · Bandra Kurla Complex",
    "Blue": "Checkpoint North · Andheri East",
    "Green": "Dispatch Node · Lower Parel",
    "Yellow": "Service Stop · Powai",
}

SYMBOL_INSTRUCTIONS: dict[str, str] = {
    "Circle": "Godrej One · Vikhroli East",
    "Square": "Peninsula Corporate Park · Lower Parel",
    "Triangle": "One BKC · Bandra Kurla Complex",
    "Star": "Express Towers · Nariman Point",
}

DEFAULT_TUNER_PARAMS: dict[str, int] = {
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


def get_delivery_instruction(color: str, symbol: str) -> str:
    """Return the Mumbai checkpoint and destination for a color-symbol pair."""
    try:
        checkpoint = COLOR_INSTRUCTIONS[color]
        destination = SYMBOL_INSTRUCTIONS[symbol]
    except KeyError as error:
        raise ValueError(f"Unsupported color or symbol: {error.args[0]}") from error
    return f"{checkpoint} → {destination}"
