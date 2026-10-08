"""Flask API integration tests using the test client."""

import io
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pytest

from app import app
from config import DEFAULT_TUNER_PARAMS


BACKEND_DIR = Path(__file__).resolve().parents[1]
API_RESULT_KEYS = {
    "color",
    "shape",
    "confidence",
    "instruction",
    "stages",
    "shape_metrics",
}
STAGE_KEYS = {"original", "hsv", "mask", "cleaned", "edges", "contour"}
METRIC_KEYS = {"area", "perimeter", "corners", "circularity"}


@pytest.fixture()
def client():
    """Create a Flask test client with exception handling enabled."""
    app.config.update(TESTING=True)
    with app.test_client() as test_client:
        yield test_client
    app.config.update(TESTING=False)


def sample_bytes(filename: str = "blue_circle_bright_01.jpg") -> bytes:
    """Read an existing labeled sample image from the canonical dataset."""
    image_path = BACKEND_DIR / "dataset" / "images" / filename
    image_bytes = image_path.read_bytes()
    assert cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR) is not None
    return image_bytes


def assert_success_contract(data: dict[str, Any]) -> None:
    """Check successful response keys and expected JSON value types."""
    assert set(data) == API_RESULT_KEYS
    assert "error" not in data
    assert 0.0 <= data["confidence"] <= 1.0
    assert set(data["stages"]) == STAGE_KEYS
    assert all(isinstance(value, str) and value for value in data["stages"].values())
    assert set(data["shape_metrics"]) == METRIC_KEYS


def test_health_returns_ok_json(client) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.is_json
    assert response.get_json() == {"status": "ok"}


@pytest.mark.parametrize("mode", ["auto", "manual"])
def test_process_returns_frontend_contract_for_valid_sample(client, mode: str) -> None:
    form: dict[str, Any] = {
        "mode": mode,
        "image": (io.BytesIO(sample_bytes()), "sample.jpg"),
    }
    if mode == "manual":
        form.update(
            {
                key: str(value)
                for key, value in DEFAULT_TUNER_PARAMS.items()
            }
        )

    response = client.post(
        "/api/process",
        data=form,
        content_type="multipart/form-data",
    )

    assert response.status_code == 200
    assert response.is_json
    data = response.get_json()
    assert_success_contract(data)
    assert data["color"] == "Blue"
    assert data["shape"] == "Circle"
    assert data["instruction"] == (
        "Checkpoint North · Andheri East → Godrej One · Vikhroli East"
    )


@pytest.mark.parametrize(
    ("filename", "expected_color", "expected_shape"),
    [
        ("blue_circle_bright_01.jpg", "Blue", "Circle"),
        ("red_triangle_normal_01.jpg", "Red", "Triangle"),
        ("green_square_low_01.jpg", "Green", "Square"),
        ("yellow_star_bright_01.jpg", "Yellow", "Star"),
        ("blue_triangle_low_01.jpg", "Blue", "Triangle"),
        ("red_circle_bright_01.jpg", "Red", "Circle"),
    ],
)
def test_process_classifies_representative_dataset_images(
    client, filename: str, expected_color: str, expected_shape: str
) -> None:
    response = client.post(
        "/api/process",
        data={
            "mode": "auto",
            "image": (io.BytesIO(sample_bytes(filename)), filename),
        },
        content_type="multipart/form-data",
    )

    assert response.status_code == 200
    data = response.get_json()
    assert_success_contract(data)
    assert data["color"] == expected_color
    assert data["shape"] == expected_shape


def test_process_defaults_to_manual_mode(client) -> None:
    response = client.post(
        "/api/process",
        data={"image": (io.BytesIO(sample_bytes()), "sample.jpg")},
        content_type="multipart/form-data",
    )

    assert response.status_code == 200
    assert response.is_json
    assert_success_contract(response.get_json())


def test_process_rejects_missing_file_with_json(client) -> None:
    response = client.post("/api/process", data={}, content_type="multipart/form-data")

    assert response.status_code == 400
    assert response.is_json
    assert response.get_json() == {
        "message": "An image file is required in the 'image' field"
    }


@pytest.mark.parametrize(
    ("filename", "payload", "expected_status"),
    [
        ("sample.gif", b"not an image", 415),
        ("sample.jpg", b"not an image", 400),
        ("sample.png", b"", 400),
    ],
)
def test_process_rejects_invalid_upload_as_json(
    client, filename: str, payload: bytes, expected_status: int
) -> None:
    response = client.post(
        "/api/process",
        data={"image": (io.BytesIO(payload), filename)},
        content_type="multipart/form-data",
    )

    assert response.status_code == expected_status
    assert response.is_json
    assert isinstance(response.get_json()["message"], str)
    assert "error" not in response.get_json()


def test_process_rejects_invalid_mode_and_parameters_as_json(client) -> None:
    invalid_mode = client.post(
        "/api/process",
        data={
            "mode": "neural",
            "image": (io.BytesIO(sample_bytes()), "sample.jpg"),
        },
        content_type="multipart/form-data",
    )
    invalid_parameter = client.post(
        "/api/process",
        data={
            "mode": "manual",
            "h_min": "not-an-integer",
            "image": (io.BytesIO(sample_bytes()), "sample.jpg"),
        },
        content_type="multipart/form-data",
    )

    assert invalid_mode.status_code == 400
    assert invalid_mode.is_json
    assert "mode" in invalid_mode.get_json()["message"]
    assert invalid_parameter.status_code == 400
    assert invalid_parameter.is_json
    assert "h_min" in invalid_parameter.get_json()["message"]


def test_no_code_returns_json_error_status_not_success(client) -> None:
    success, encoded = cv2.imencode(
        ".png", np.full((128, 128, 3), 120, dtype=np.uint8)
    )
    assert success
    response = client.post(
        "/api/process",
        data={"mode": "auto", "image": (io.BytesIO(encoded.tobytes()), "blank.png")},
        content_type="multipart/form-data",
    )

    assert response.status_code == 422
    assert response.is_json
    assert "Image not recognized" in response.get_json()["message"]


def test_process_rejects_a_large_but_uncentered_color_mark(client) -> None:
    image = np.full((256, 256, 3), (235, 220, 190), dtype=np.uint8)
    cv2.rectangle(image, (8, 8), (150, 150), (0, 255, 255), thickness=-1)
    success, encoded = cv2.imencode(".png", image)
    assert success

    response = client.post(
        "/api/process",
        data={
            "mode": "auto",
            "image": (io.BytesIO(encoded.tobytes()), "poster.png"),
        },
        content_type="multipart/form-data",
    )

    assert response.status_code == 422
    assert response.is_json
    assert "Image not recognized" in response.get_json()["message"]


def test_api_cors_allows_vite_dev_origin(client) -> None:
    response = client.get(
        "/api/health",
        headers={"Origin": "http://localhost:3000"},
    )

    assert response.headers["Access-Control-Allow-Origin"] == "http://localhost:3000"


def test_unknown_route_uses_json_error_response(client) -> None:
    response = client.get("/api/missing")

    assert response.status_code == 404
    assert response.is_json
    assert isinstance(response.get_json()["message"], str)
