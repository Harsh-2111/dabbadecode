"""Verify the backend scaffold, installed dependencies, and pytest suite."""

from __future__ import annotations

import base64
import importlib
import importlib.metadata
import json
import subprocess
import sys
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parent
REQUIRED_FILES = (
    "app.py",
    "pipeline.py",
    "shape_classifier.py",
    "config.py",
    "utils.py",
    "evaluate.py",
    "requirements.txt",
    "README.md",
    ".gitignore",
    "tests/__init__.py",
    "tests/test_utils.py",
    "dataset/.gitkeep",
    "tests/test_pipeline.py",
    "tests/test_shape_classifier.py",
    "tests/test_api.py",
    "tests/test_evaluation.py",
    "labels.csv",
)
REQUIRED_DISTRIBUTIONS = {
    "flask": "3.0.2",
    "flask-cors": "4.0.0",
    "opencv-python-headless": "4.9.0.80",
    "numpy": "1.26.4",
    "pandas": "2.2.1",
    "pytest": "8.1.0",
}


def main() -> int:
    """Run setup checks and the backend pytest suite."""
    missing_files = [
        path for path in REQUIRED_FILES if not (BACKEND_DIR / path).is_file()
    ]
    if missing_files:
        raise SystemExit(f"Missing required files: {', '.join(missing_files)}")

    if not (BACKEND_DIR / "dataset").is_dir():
        raise SystemExit(f"Dataset directory not found: {BACKEND_DIR / 'dataset'}")

    for module_name in ("config", "utils", "pipeline", "shape_classifier"):
        importlib.import_module(module_name)

    evaluation_run = subprocess.run(
        [sys.executable, "evaluate.py"],
        cwd=BACKEND_DIR,
        check=False,
    )
    if evaluation_run.returncode != 0:
        raise SystemExit(
            f"Dataset evaluation failed with exit code {evaluation_run.returncode}"
        )
    results_path = BACKEND_DIR / "results.json"
    try:
        evaluation_results = json.loads(results_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise SystemExit("evaluate.py did not write valid results.json") from error
    if (
        evaluation_results.get("total_images") != 384
        or set(evaluation_results.get("lighting", {})) != {"Normal", "Low", "Bright"}
        or set(evaluation_results.get("color_confusion_matrix", {}).get("labels", []))
        != {"Red", "Blue", "Green", "Yellow"}
        or set(evaluation_results.get("shape_confusion_matrix", {}).get("labels", []))
        != {"Circle", "Square", "Triangle", "Star"}
    ):
        raise SystemExit("results.json does not contain the expected dataset metrics")
    from app import app

    with app.test_client() as client:
        response = client.get("/api/evaluation")
    if response.status_code != 200 or not response.is_json:
        raise SystemExit("GET /api/evaluation did not return HTTP 200 JSON")
    if response.get_json() != evaluation_results:
        raise SystemExit("GET /api/evaluation did not serve the generated results")

    dataset_images = BACKEND_DIR / "dataset" / "images"
    samples = sorted(
        path
        for path in dataset_images.glob("*")
        if path.is_file() and path.suffix.lower() in {".jpg", ".jpeg", ".png"}
    )
    if not samples:
        raise SystemExit(
            "No sample image found in backend/dataset/images/"
        )

    import cv2
    import numpy as np
    from pipeline import process_image

    sample_image = cv2.imread(str(samples[0]), cv2.IMREAD_COLOR)
    if sample_image is None:
        raise SystemExit(f"Could not decode dataset sample: {samples[0]}")
    previews = process_image(sample_image)
    expected_result_fields = {
        "color",
        "shape",
        "confidence",
        "instruction",
        "stages",
        "shape_metrics",
    }
    expected_stages = {"original", "hsv", "mask", "cleaned", "edges", "contour"}
    expected_metric_fields = {"area", "perimeter", "corners", "circularity"}
    if (
        set(previews) != expected_result_fields
        or "error" in previews
        or set(previews["stages"]) != expected_stages
        or set(previews["shape_metrics"]) != expected_metric_fields
        or not 0.0 <= previews["confidence"] <= 1.0
        or any(not previews["stages"][stage] for stage in expected_stages)
    ):
        raise SystemExit("Pipeline result does not match the required API contract")
    for stage in expected_stages:
        preview = previews["stages"][stage]
        try:
            preview_bytes = base64.b64decode(preview, validate=True)
        except ValueError as error:
            raise SystemExit(f"Pipeline produced invalid base64 for {stage}") from error
        if cv2.imdecode(
            np.frombuffer(preview_bytes, dtype=np.uint8), cv2.IMREAD_UNCHANGED
        ) is None:
            raise SystemExit(f"Pipeline produced an invalid PNG preview for {stage}")

    expected_shapes = {
        "blue_circle_bright_01.jpg": "Circle",
        "red_square_normal_01.jpg": "Square",
        "green_triangle_normal_01.jpg": "Triangle",
        "yellow_star_normal_01.jpg": "Star",
    }
    dataset_dir = BACKEND_DIR / "images"
    for filename, expected_shape in expected_shapes.items():
        image_path = dataset_dir / filename
        if not image_path.is_file():
            raise SystemExit(f"Required labeled shape example is missing: {image_path}")
        image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
        if image is None:
            raise SystemExit(f"Could not decode labeled shape example: {image_path}")
        result = process_image(image)
        if result["shape"] != expected_shape:
            raise SystemExit(
                f"{filename}: expected {expected_shape}, got {result['shape']}"
            )
        if not 0.0 <= result["confidence"] <= 1.0:
            raise SystemExit(f"{filename}: confidence is outside [0, 1]")
        if "error" in result:
            raise SystemExit(f"{filename}: successful result contains an error field")
        contour_data = result["stages"]["contour"]
        if not contour_data:
            raise SystemExit(f"{filename}: contour preview is empty")
        try:
            contour_png = base64.b64decode(contour_data, validate=True)
        except ValueError as error:
            raise SystemExit(f"{filename}: contour preview is not valid base64") from error
        if cv2.imdecode(
            np.frombuffer(contour_png, dtype=np.uint8), cv2.IMREAD_COLOR
        ) is None:
            raise SystemExit(f"{filename}: contour preview is not a valid image")
        if result["shape_metrics"]["area"] <= 500:
            raise SystemExit(f"{filename}: expected non-empty shape metrics")

    dependency_errors = []
    for distribution, expected_version in REQUIRED_DISTRIBUTIONS.items():
        try:
            installed_version = importlib.metadata.version(distribution)
        except importlib.metadata.PackageNotFoundError:
            dependency_errors.append(f"{distribution}=={expected_version} is not installed")
        else:
            if installed_version != expected_version:
                dependency_errors.append(
                    f"{distribution}=={expected_version} required; "
                    f"found {installed_version}"
                )

    if dependency_errors:
        details = "\n".join(f"- {error}" for error in dependency_errors)
        raise SystemExit(
            "Backend dependencies are missing or have incorrect versions:\n"
            f"{details}\nInstall them with: python -m pip install -r requirements.txt"
        )

    result = subprocess.run(
        [sys.executable, "-m", "pytest", "tests/", "-q"],
        cwd=BACKEND_DIR,
        check=False,
    )
    if result.returncode != 0:
        raise SystemExit(f"pytest failed with exit code {result.returncode}")

    print(
        "SUCCESS: 384-image evaluation generated valid results.json; API and "
        "pipeline contracts verified; all backend tests passed."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
