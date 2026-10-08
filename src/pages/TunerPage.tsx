/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RotateCcw, Sliders, Eye } from 'lucide-react';
import { DetectedColor, PipelineStages, TunerParams } from '../types';
import { CODE_COLORS, DEFAULT_TUNER_PARAMS, PRESET_TUNER_PARAMS } from '../utils/imagePipeline';

interface TunerPageProps {
  params: TunerParams;
  onChangeParams: (newParams: TunerParams) => void;
  onResetParams: () => void;
  onSelectColorPreset: (color: DetectedColor) => void;
  selectedColorPreset: DetectedColor;
  stages: PipelineStages | null;
  loading: boolean;
}

export const TunerPage: React.FC<TunerPageProps> = ({
  params,
  onChangeParams,
  onResetParams,
  onSelectColorPreset,
  selectedColorPreset,
  stages,
  loading,
}) => {
  const handleSliderChange = (key: keyof TunerParams, value: number) => {
    onChangeParams({
      ...params,
      [key]: value,
    });
  };

  const colorPresets: DetectedColor[] = ['Blue', 'Red', 'Green', 'Yellow'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2A44]">
            OpenCV Pipeline Tuner
          </h1>
          <p className="text-xs text-[#1F2A44]/65 mt-1">
            Calibrate HSV thresholds, morphological kernels, and Canny hysteresis boundaries
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* Preset Selector */}
          <div className="flex min-w-0 items-center justify-between gap-2 bg-white px-3 py-1.5 rounded-xl border border-[#1F2A44]/15 shadow-xs">
            <span className="text-xs font-medium text-[#1F2A44]/70">Preset:</span>
            <select
              value={selectedColorPreset}
              onChange={(e) => onSelectColorPreset(e.target.value as DetectedColor)}
              className="w-3/4 min-w-0 max-w-full truncate text-xs font-semibold text-[#1F2A44] bg-transparent focus:outline-none cursor-pointer sm:w-auto"
            >
              {colorPresets.map((c) => (
                <option key={c} value={c}>
                  {c} ({CODE_COLORS[c].checkpoint})
                </option>
              ))}
            </select>
          </div>

          {/* Reset button */}
          <button
            onClick={onResetParams}
            className="flex min-h-11 items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#FAF7F2] border border-[#1F2A44]/15 text-[#1F2A44] text-xs font-medium rounded-xl shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* HSV Ranges Panel */}
          <div className="min-w-0 bg-white rounded-2xl p-4 sm:p-6 border border-[#1F2A44]/10 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1F2A44]/10 mb-5">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#1F2A44]" />
                <h2 className="text-sm font-semibold text-[#1F2A44]">
                  HSV In-Range Thresholds
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[#1F2A44]/50">cv2.inRange()</span>
            </div>

            <div className="space-y-5">
              {/* Hue Range */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1F2A44]">
                    Hue Range (H) [0 - 180]
                  </span>
                  <span className="font-mono text-[#1F2A44]/70">
                    {params.h_min} – {params.h_max}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">H Min</label>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      value={params.h_min}
                      onChange={(e) => handleSliderChange('h_min', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">H Max</label>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      value={params.h_max}
                      onChange={(e) => handleSliderChange('h_max', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Saturation Range */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1F2A44]">
                    Saturation Range (S) [0 - 255]
                  </span>
                  <span className="font-mono text-[#1F2A44]/70">
                    {params.s_min} – {params.s_max}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">S Min</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.s_min}
                      onChange={(e) => handleSliderChange('s_min', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">S Max</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.s_max}
                      onChange={(e) => handleSliderChange('s_max', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Value / Brightness Range */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1F2A44]">
                    Value Range (V) [0 - 255]
                  </span>
                  <span className="font-mono text-[#1F2A44]/70">
                    {params.v_min} – {params.v_max}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">V Min</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.v_min}
                      onChange={(e) => handleSliderChange('v_min', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">V Max</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.v_max}
                      onChange={(e) => handleSliderChange('v_max', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Morphology & Edge Detection Panel */}
          <div className="min-w-0 bg-white rounded-2xl p-4 sm:p-6 border border-[#1F2A44]/10 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1F2A44]/10 mb-5">
              <h2 className="text-sm font-semibold text-[#1F2A44]">
                Morphology & Edge Parameters
              </h2>
              <span className="text-[11px] font-mono text-[#1F2A44]/50">
                cv2.morphologyEx & cv2.Canny
              </span>
            </div>

            <div className="space-y-5">
              {/* Morphology Kernel Size Slider */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1F2A44]">
                    Structuring Element Kernel Size
                  </span>
                  <span className="font-mono text-[#1F2A44]/70">
                    {params.kernel} × {params.kernel}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={2}
                  value={params.kernel}
                  onChange={(e) => handleSliderChange('kernel', Number(e.target.value))}
                  className="w-full accent-[#1F2A44] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#1F2A44]/50 mt-1 font-mono">
                  <span>1×1</span>
                  <span>3×3</span>
                  <span>5×5</span>
                  <span>7×7</span>
                  <span>9×9</span>
                  <span>11×11</span>
                  <span>13×13</span>
                  <span>15×15</span>
                </div>
              </div>

              {/* Canny Low & High Thresholds */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1F2A44]">
                    Canny Hysteresis Thresholds
                  </span>
                  <span className="font-mono text-[#1F2A44]/70">
                    Low: {params.canny_low} / High: {params.canny_high}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">Canny Low</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.canny_low}
                      onChange={(e) => handleSliderChange('canny_low', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#1F2A44]/60">Canny High</label>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={params.canny_high}
                      onChange={(e) => handleSliderChange('canny_high', Number(e.target.value))}
                      className="w-full accent-[#1F2A44] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Mask Preview */}
        <div className="lg:col-span-5 space-y-6">
          <div className="min-w-0 bg-white rounded-2xl p-4 sm:p-6 border border-[#1F2A44]/10 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[#1F2A44]/10 mb-4">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#1F2A44]" />
                <h2 className="text-sm font-semibold text-[#1F2A44]">Live Mask Preview</h2>
              </div>
              {loading && (
                <span className="text-[11px] font-mono text-[#2F6FED] animate-pulse">
                  Updating...
                </span>
              )}
            </div>

            <div className="space-y-4">
              {/* Mask Preview Image */}
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black border border-[#1F2A44]/10 flex items-center justify-center">
                {stages?.cleaned ? (
                  <img
                    src={stages.cleaned}
                    alt="Live Cleaned Mask"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Run pipeline to preview mask</span>
                )}

                <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono">
                  Cleaned Mask (Morphology Output)
                </div>
              </div>

              {/* Edge Map Preview */}
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black border border-[#1F2A44]/10 flex items-center justify-center">
                {stages?.edges ? (
                  <img
                    src={stages.edges}
                    alt="Live Canny Edge Map"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Run pipeline to preview edges</span>
                )}

                <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono">
                  Canny Edges (Gradient Hysteresis)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
