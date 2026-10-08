"""Flask REST API for the DabbaDecode classical computer-vision pipeline."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from config import DEFAULT_TUNER_PARAMS
from evaluate import evaluate_dataset
from pipeline import is_supported_project_image, process_image
from utils import is_safe_image_format


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024
CORS(app, resources={r"/api/*": {"origins": "http://localhost:3000"}})
RESULTS_PATH = Path(__file__).resolve().parent / "results.json"
UNSUPPORTED_PROJECT_IMAGE_MESSAGE = (
    "Image not recognized. Upload a clear, centered tiffin-lid photo with "
    "a red, blue, green, or yellow circle, square, triangle, or star."
)

PARAMETER_LIMITS = {
    "h_min": 179,
    "h_max": 179,
    "s_min": 255,
    "s_max": 255,
    "v_min": 255,
    "v_max": 255,
    "kernel": 31,
    "canny_low": 255,
    "canny_high": 255,
}


def _error_response(message: str, status: int) -> tuple[Response, int]:
    """Build a JSON-only client/server error response."""
    return jsonify({"message": message}), status


def _empty_evaluation() -> dict[str, object]:
    """Return an explicitly empty fallback when no evaluation dataset exists."""
    colors = ["Red", "Blue", "Green", "Yellow"]
    shapes = ["Circle", "Square", "Triangle", "Star"]
    return {
        "source": "mock",
        "total_images": 0,
        "accuracy": {"color": 0.0, "shape": 0.0, "end_to_end": 0.0},
        "lighting": {
            condition: {
                "total_images": 0,
                "color_accuracy": 0.0,
                "shape_accuracy": 0.0,
                "end_to_end_accuracy": 0.0,
            }
            for condition in ("Normal", "Low", "Bright")
        },
        "color_confusion_matrix": {
            "labels": colors,
            "matrix": {
                actual: {predicted: 0 for predicted in colors}
                for actual in colors
            },
        },
        "shape_confusion_matrix": {
            "labels": shapes,
            "matrix": {
                actual: {predicted: 0 for predicted in shapes}
                for actual in shapes
            },
        },
        "unrecognized": {"color": 0, "shape": 0},
    }


def _parse_mode() -> str:
    """Read and validate the requested processing mode."""
    mode = request.form.get("mode", "manual").strip().lower()
    if mode not in {"auto", "manual"}:
        raise ValueError("mode must be either 'auto' or 'manual'")
    return mode


def _parse_parameters() -> dict[str, int]:
    """Parse optional tuner values, supplying configured defaults."""
    params: dict[str, int] = {}
    for name, maximum in PARAMETER_LIMITS.items():
        raw_value = request.form.get(name)
        if raw_value is None or raw_value == "":
            params[name] = DEFAULT_TUNER_PARAMS[name]
            continue
        try:
            value = int(raw_value)
        except ValueError as error:
            raise ValueError(f"{name} must be an integer") from error
        if not 0 <= value <= maximum:
            raise ValueError(f"{name} must be between 0 and {maximum}")
        params[name] = value

    if params["s_min"] > params["s_max"] or params["v_min"] > params["v_max"]:
        raise ValueError("s_min and v_min must not exceed their maximums")
    if params["kernel"] == 0:
        raise ValueError("kernel must be a positive integer")
    if params["canny_low"] > params["canny_high"]:
        raise ValueError("canny_low must not exceed canny_high")
    return params


@app.errorhandler(HTTPException)
def handle_http_error(error: HTTPException) -> tuple[Response, int]:
    """Keep Flask routing and request-limit errors in JSON format."""
    return _error_response(error.description, error.code or 500)


@app.errorhandler(Exception)
def handle_unexpected_error(error: Exception) -> tuple[Response, int]:
    """Return a generic JSON response for unexpected request failures."""
    app.logger.exception("Unhandled API error", exc_info=error)
    return _error_response("Image processing failed", 500)


@app.get("/api/health")
def health() -> Response:
    """Report API liveness."""
    return jsonify({"status": "ok"})


@app.get("/api/evaluation")
def evaluation() -> Response | tuple[Response, int]:
    """Return saved evaluation results or generate them from the dataset."""
    if RESULTS_PATH.is_file():
        try:
            results = json.loads(RESULTS_PATH.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            app.logger.exception("Could not read saved evaluation results", exc_info=error)
            return _error_response("Saved evaluation results are invalid", 500)
        if not isinstance(results, dict):
            return _error_response("Saved evaluation results are invalid", 500)
        return jsonify(results)

    try:
        return jsonify(evaluate_dataset(output_path=RESULTS_PATH))
    except FileNotFoundError:
        return jsonify(_empty_evaluation())
    except (OSError, ValueError) as error:
        app.logger.exception("Could not generate evaluation results", exc_info=error)
        return _error_response("Evaluation could not be generated", 500)


@app.post("/api/process")
def process() -> Response | tuple[Response, int]:
    """Validate an uploaded image, run the CV pipeline, and return API JSON."""
    upload = request.files.get("image")
    if upload is None or not upload.filename:
        return _error_response("An image file is required in the 'image' field", 400)
    if not is_safe_image_format(upload.filename):
        return _error_response("Unsupported image format; use JPG or PNG", 415)

    image_bytes = upload.read()
    if not image_bytes:
        return _error_response("The uploaded image is empty", 400)
    try:
        image = cv2.imdecode(
            np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR
        )
    except cv2.error:
        image = None
    if image is None:
        return _error_response("The uploaded file is not a valid image", 400)
    if not is_supported_project_image(image):
        return _error_response(UNSUPPORTED_PROJECT_IMAGE_MESSAGE, 422)

    try:
        mode = _parse_mode()
        params = _parse_parameters()
        result = process_image(
            image,
            mode=mode,
            params=params,
        )
    except ValueError as error:
        return _error_response(str(error), 400)
    except (cv2.error, OSError) as error:
        app.logger.exception("Image processing failed", exc_info=error)
        return _error_response("Image processing failed", 500)

    if result["instruction"] == "No Code Detected":
        return _error_response(UNSUPPORTED_PROJECT_IMAGE_MESSAGE, 422)

    return jsonify(result), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
