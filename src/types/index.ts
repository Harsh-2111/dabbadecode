/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DetectedColor = 'Red' | 'Blue' | 'Green' | 'Yellow';
export type DetectedShape = 'Circle' | 'Square' | 'Triangle' | 'Star';

export interface ShapeMetrics {
  area: number;
  perimeter: number;
  corners: number;
  circularity: number;
}

export interface PipelineStages {
  original: string;
  hsv: string;
  mask: string;
  cleaned: string;
  edges: string;
  contour: string;
}

export interface ProcessResult {
  color: DetectedColor | string;
  shape: DetectedShape | string;
  confidence: number;
  instruction: string;
  stages: PipelineStages;
  shape_metrics: ShapeMetrics;
  error?: string;
}

export interface LightingEvaluation {
  total_images: number;
  color_accuracy: number;
  shape_accuracy: number;
  end_to_end_accuracy: number;
}

export interface ConfusionMatrix {
  labels: string[];
  matrix: Record<string, Record<string, number>>;
}

export interface EvaluationResult {
  source: string;
  total_images: number;
  accuracy: {
    color: number;
    shape: number;
    end_to_end: number;
  };
  lighting: Record<'Normal' | 'Low' | 'Bright', LightingEvaluation>;
  color_confusion_matrix: ConfusionMatrix;
  shape_confusion_matrix: ConfusionMatrix;
  unrecognized: {
    color: number;
    shape: number;
  };
}

export interface TunerParams {
  h_min: number;
  h_max: number;
  s_min: number;
  s_max: number;
  v_min: number;
  v_max: number;
  kernel: number;
  canny_low: number;
  canny_high: number;
}

export interface SampleImageItem {
  id: string;
  name: string;
  color: DetectedColor;
  shape: DetectedShape;
  instruction: string;
  previewUrl: string;
}

export type NavPage = 'scan' | 'pipeline' | 'tuner' | 'codebook' | 'evaluation' | 'about';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
