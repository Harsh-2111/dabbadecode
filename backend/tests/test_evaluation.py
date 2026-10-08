"""Tests for dataset evaluation and its Flask endpoint."""

import csv
import json
from pathlib import Path

import pytest

import app as flask_app
import evaluate


def create_labeled_fixture_dataset(directory: Path) -> Path:
    """Create four small valid images and labels covering all lighting groups."""
    import cv2
    import numpy as np

    image_dir = directory / "images"
    image_dir.mkdir(parents=True)
    rows = [
        ("normal.jpg", "Blue", "Circle", "Normal"),
        ("low.jpg", "Red", "Square", "Low"),
        ("bright_shape_error.jpg", "Green", "Triangle", "Bright"),
        ("bright_unknown.jpg", "Yellow", "Star", "Bright"),
    ]
    for filename, _, _, _ in rows:
        assert cv2.imwrite(str(image_dir / filename), np.zeros((16, 16, 3), dtype=np.uint8))
    with (directory / "labels.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["filename", "true_color", "true_shape", "lighting"])
        writer.writerows(rows)
    return image_dir


def test_evaluate_dataset_aggregates_metrics_and_writes_json(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    image_dir = create_labeled_fixture_dataset(tmp_path)
    predictions = {
        "normal.jpg": ("Blue", "Circle"),
        "low.jpg": ("Blue", "Square"),
        "bright_shape_error.jpg": ("Green", "Star"),
        "bright_unknown.jpg": ("None", "Unrecognized"),
    }

    image_names = iter(predictions)

    def deterministic_process_image(image, mode: str):
        assert mode == "auto"
        filename = next(image_names)
        color, shape = predictions[filename]
        return {"color": color, "shape": shape}

    monkeypatch.setattr(evaluate, "process_image", deterministic_process_image)
    output_path = tmp_path / "results.json"
    results = evaluate.evaluate_dataset(tmp_path, output_path)

    assert results["total_images"] == 4
    assert results["accuracy"] == {
        "color": 0.5,
        "shape": 0.5,
        "end_to_end": 0.25,
    }
    assert results["lighting"]["Normal"]["end_to_end_accuracy"] == 1.0
    assert results["lighting"]["Low"]["color_accuracy"] == 0.0
    assert results["lighting"]["Bright"]["total_images"] == 2
    assert results["color_confusion_matrix"]["matrix"]["Red"]["Blue"] == 1
    assert results["shape_confusion_matrix"]["matrix"]["Triangle"]["Star"] == 1
    assert results["unrecognized"] == {"color": 1, "shape": 1}
    assert json.loads(output_path.read_text(encoding="utf-8")) == results


def test_evaluation_endpoint_returns_saved_results(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    expected = {
        "source": "synthetic_dataset",
        "total_images": 4,
        "accuracy": {"color": 1.0, "shape": 1.0, "end_to_end": 1.0},
        "lighting": {},
        "color_confusion_matrix": {"labels": [], "matrix": {}},
        "shape_confusion_matrix": {"labels": [], "matrix": {}},
        "unrecognized": {"color": 0, "shape": 0},
    }
    results_path = tmp_path / "results.json"
    results_path.write_text(json.dumps(expected), encoding="utf-8")
    monkeypatch.setattr(flask_app, "RESULTS_PATH", results_path)
    flask_app.app.config.update(TESTING=True)

    response = flask_app.app.test_client().get("/api/evaluation")

    assert response.status_code == 200
    assert response.is_json
    assert response.get_json() == expected
    flask_app.app.config.update(TESTING=False)


def test_evaluation_endpoint_generates_results_when_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    results_path = tmp_path / "results.json"
    expected = {"source": "synthetic_dataset", "total_images": 12}
    monkeypatch.setattr(flask_app, "RESULTS_PATH", results_path)

    def generate_results(*, output_path: Path):
        output_path.write_text(json.dumps(expected), encoding="utf-8")
        return expected

    monkeypatch.setattr(flask_app, "evaluate_dataset", generate_results)
    flask_app.app.config.update(TESTING=True)
    try:
        response = flask_app.app.test_client().get("/api/evaluation")
        assert response.status_code == 200
        assert response.is_json
        assert response.get_json() == expected
        assert results_path.is_file()
    finally:
        flask_app.app.config.update(TESTING=False)


def test_evaluation_endpoint_returns_empty_mock_without_dataset(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(flask_app, "RESULTS_PATH", tmp_path / "missing.json")
    monkeypatch.setattr(
        flask_app,
        "evaluate_dataset",
        lambda **kwargs: (_ for _ in ()).throw(FileNotFoundError("dataset unavailable")),
    )
    flask_app.app.config.update(TESTING=True)
    try:
        response = flask_app.app.test_client().get("/api/evaluation")
        result = response.get_json()
        assert response.status_code == 200
        assert result["source"] == "mock"
        assert result["total_images"] == 0
        assert result["accuracy"]["end_to_end"] == 0.0
    finally:
        flask_app.app.config.update(TESTING=False)
