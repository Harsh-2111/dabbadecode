/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ProcessResult,
  TunerParams,
  DetectedColor,
  DetectedShape,
  PipelineStages,
  EvaluationResult,
} from './types';
import { DEFAULT_TUNER_PARAMS, generateCVStages } from './utils/imagePipeline';

const EVALUATION_LABELS = {
  colors: ['Red', 'Blue', 'Green', 'Yellow'],
  shapes: ['Circle', 'Square', 'Triangle', 'Star'],
} as const;

const MOCK_EVALUATION_RESULT: EvaluationResult = {
  source: 'mock',
  total_images: 0,
  accuracy: { color: 0, shape: 0, end_to_end: 0 },
  lighting: {
    Normal: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
    Low: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
    Bright: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
  },
  color_confusion_matrix: {
    labels: [...EVALUATION_LABELS.colors],
    matrix: Object.fromEntries(
      EVALUATION_LABELS.colors.map((actual) => [
        actual,
        Object.fromEntries(EVALUATION_LABELS.colors.map((predicted) => [predicted, 0])),
      ])
    ),
  },
  shape_confusion_matrix: {
    labels: [...EVALUATION_LABELS.shapes],
    matrix: Object.fromEntries(
      EVALUATION_LABELS.shapes.map((actual) => [
        actual,
        Object.fromEntries(EVALUATION_LABELS.shapes.map((predicted) => [predicted, 0])),
      ])
    ),
  },
  unrecognized: { color: 0, shape: 0 },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Normalizes stage images whether returned as raw base64 or prefixed data URI
 */
export function formatStageImage(data: string | undefined): string {
  if (!data) return '';
  const trimmed = data.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  // Raw base64 string
  return `data:image/png;base64,${trimmed}`;
}

/**
 * Backend API Configuration
 * Supports environment variables or falling back to defaults
 */
const envBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const envUseMock = import.meta.env.VITE_USE_MOCK as string | undefined;

export const API_CONFIG = {
  BASE_URL: envBaseUrl || 'http://localhost:5000',
  USE_MOCK_DATA: envUseMock !== undefined ? envUseMock !== 'false' : true,
  TIMEOUT_MS: 6000,
};

/**
 * Check if the Python / Flask backend is live and reachable
 */
export async function checkBackendHealth(): Promise<boolean> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return false;
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${API_CONFIG.BASE_URL}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}

/** Fetch measured dataset evaluation metrics from the Python backend. */
export async function fetchEvaluationResults(): Promise<EvaluationResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);
  try {
    const response = await fetch(`${API_CONFIG.BASE_URL}/api/evaluation`, {
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        result?.message || `Backend returned error ${response.status}`
      );
    }
    return result as EvaluationResult;
  } catch (error: unknown) {
    console.warn('[DabbaDecode] Evaluation endpoint unavailable; using empty fallback metrics.', error);
    return MOCK_EVALUATION_RESULT;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Process a tiffin lid image through OpenCV pipeline
 * Sends multipart/form-data to POST /api/process
 * Or runs the local CV mock when USE_MOCK_DATA is true.
 */
export async function processImage(
  imageSource: File | Blob | string,
  params: TunerParams = DEFAULT_TUNER_PARAMS,
  hint?: { color: DetectedColor; shape: DetectedShape },
  customOriginalImage?: string,
  mode: 'auto' | 'manual' = 'manual'
): Promise<ProcessResult> {
  // If Mock mode is enabled, run the local canvas-based CV pipeline
  if (API_CONFIG.USE_MOCK_DATA) {
    await new Promise((resolve) => setTimeout(resolve, 600)); // Latency simulation

    const color: DetectedColor = hint?.color || 'Blue';
    const shape: DetectedShape = hint?.shape || 'Triangle';
    const confidence = 0.94;

    const originalImg = typeof imageSource === 'string' ? imageSource : customOriginalImage;
    const { stages, metrics, instruction } = generateCVStages(
      color,
      shape,
      confidence,
      params,
      originalImg
    );

    return {
      color,
      shape,
      confidence,
      instruction,
      stages,
      shape_metrics: metrics,
    };
  }

  const formData = new FormData();

  if (typeof imageSource === 'string') {
    const imageResponse = await fetch(imageSource);
    if (!imageResponse.ok) {
      throw new Error(`Could not load image for processing (${imageResponse.status})`);
    }
    const blob = await imageResponse.blob();
    formData.append('image', blob, 'tiffin_lid.png');
  } else {
    formData.append('image', imageSource);
  }

  formData.append('mode', mode);
  formData.append('h_min', params.h_min.toString());
  formData.append('h_max', params.h_max.toString());
  formData.append('s_min', params.s_min.toString());
  formData.append('s_max', params.s_max.toString());
  formData.append('v_min', params.v_min.toString());
  formData.append('v_max', params.v_max.toString());
  formData.append('kernel', params.kernel.toString());
  formData.append('canny_low', params.canny_low.toString());
  formData.append('canny_high', params.canny_high.toString());

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);
  let response: Response;
  let responseBody: unknown;
  try {
    response = await fetch(`${API_CONFIG.BASE_URL}/api/process`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    responseBody = await response.json().catch(() => null);
  } catch (error: unknown) {
    if (controller.signal.aborted) {
      throw new Error(`Backend request timed out after ${API_CONFIG.TIMEOUT_MS} ms`);
    }
    throw new Error(
      error instanceof Error ? `Backend request failed: ${error.message}` : 'Backend request failed'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const errorData = isRecord(responseBody) ? responseBody : {};
    const message = errorData.message || errorData.error;
    throw new Error(
      typeof message === 'string' ? message : `Backend returned error ${response.status}`
    );
  }
  if (!isRecord(responseBody) || responseBody.error) {
    const errorMessage = isRecord(responseBody) ? responseBody.error : null;
    throw new Error(
      typeof errorMessage === 'string'
        ? errorMessage
        : 'Backend returned an invalid success response'
    );
  }

  const data = responseBody as unknown as Partial<ProcessResult>;
  const rawStages = data.stages as Partial<PipelineStages> | undefined;
  if (
    !rawStages ||
    !['original', 'hsv', 'mask', 'cleaned', 'edges', 'contour'].every(
      (stage) => typeof rawStages[stage as keyof PipelineStages] === 'string'
    ) ||
    typeof data.color !== 'string' ||
    typeof data.shape !== 'string' ||
    typeof data.instruction !== 'string' ||
    typeof data.confidence !== 'number' ||
    !data.shape_metrics
  ) {
    throw new Error('Backend returned an incomplete processing result');
  }
  const normalizedStages: PipelineStages = {
    original: formatStageImage(rawStages.original) || (typeof imageSource === 'string' ? imageSource : ''),
    hsv: formatStageImage(rawStages.hsv),
    mask: formatStageImage(rawStages.mask),
    cleaned: formatStageImage(rawStages.cleaned),
    edges: formatStageImage(rawStages.edges),
    contour: formatStageImage(rawStages.contour),
  };
  return {
    color: data.color,
    shape: data.shape,
    confidence: data.confidence,
    instruction: data.instruction,
    stages: normalizedStages,
    shape_metrics: data.shape_metrics,
  };
}
