/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  Upload,
  Camera,
  Play,
  Loader2,
  Circle,
  Square,
  Triangle,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { DetectedColor, DetectedShape, ProcessResult, SampleImageItem } from '../types';
import { CODE_COLORS } from '../utils/imagePipeline';

interface ScanPageProps {
  currentImage: string | null;
  result: ProcessResult | null;
  loading: boolean;
  onSelectSample: (sample: SampleImageItem) => void;
  onUploadImage: (file: File) => void;
  onOpenWebcam: () => void;
  onRunPipeline: (mode: 'auto' | 'manual') => void;
  samples: SampleImageItem[];
  selectedSampleId: string | null;
}

export const ScanPage: React.FC<ScanPageProps> = ({
  currentImage,
  result,
  loading,
  onSelectSample,
  onUploadImage,
  onOpenWebcam,
  onRunPipeline,
  samples,
  selectedSampleId,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        onUploadImage(file);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUploadImage(e.target.files[0]);
    }
  };

  const renderShapeIcon = (shape: DetectedShape | string, size: string = 'w-4 h-4') => {
    switch (shape) {
      case 'Circle':
        return <Circle className={size} />;
      case 'Square':
        return <Square className={size} />;
      case 'Triangle':
        return <Triangle className={size} />;
      case 'Star':
        return <Sparkles className={size} />;
      default:
        return <Circle className={size} />;
    }
  };

  const currentColorHex =
    result && result.color && (result.color as DetectedColor) in CODE_COLORS
      ? CODE_COLORS[result.color as DetectedColor].hex
      : '#2F6FED';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 md:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left / Center Column: Circular Lid Viewport Hero */}
        <div className="lg:col-span-7 flex flex-col items-center w-full">
          {/* Circular "Tiffin Lid" Viewport: responsive sizing for mobile & desktop */}
          <div
            className={`relative h-[min(16rem,85vw)] w-[min(16rem,85vw)] sm:h-80 sm:w-80 md:h-96 md:w-96 rounded-full p-2.5 sm:p-3.5 md:p-4 bg-gradient-to-b from-[#E2E6E9] via-[#C8CCD2] to-[#8C939E] shadow-2xl transition-all duration-300 ${
              isDragging ? 'ring-4 ring-[#2F6FED] scale-102' : ''
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Outer steel bevel ring */}
            <div className="w-full h-full rounded-full p-2 sm:p-3 bg-gradient-to-tr from-[#9BA1AA] via-[#DCE1E5] to-[#737984] shadow-inner flex items-center justify-center relative overflow-hidden">
              {/* Concentric brushed metal rim */}
              <div className="absolute inset-0 rounded-full border-4 border-[#6C727D]/40 pointer-events-none" />
              <div className="absolute inset-2 sm:inset-3 rounded-full border border-white/60 pointer-events-none" />

              {/* Viewport Masked Container (Always masks image to perfect circle) */}
              <div className="w-full h-full rounded-full overflow-hidden bg-[#D8DCE0] relative shadow-inner flex items-center justify-center">
                {currentImage ? (
                  <img
                    src={currentImage}
                    alt="Tiffin lid scan viewport"
                    className="w-full h-full object-cover select-none pointer-events-none"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-center p-4 text-[#1F2A44]/60 flex flex-col items-center">
                    <Upload className="w-7 h-7 mb-2 opacity-50" />
                    <span className="text-xs font-medium">Drop tiffin photo here</span>
                  </div>
                )}

                {/* Animated Scanning Sweep when processing */}
                {loading && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-full">
                    {/* Radial sweep light */}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#2F6FED]/20 to-transparent animate-scan-sweep" />
                    {/* Laser line with glow */}
                    <div className="absolute left-0 right-0 h-1 bg-[#2F6FED] shadow-[0_0_12px_#2F6FED] animate-scan-sweep" />
                  </div>
                )}

                {/* Static reticle guide markers */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-4 h-4 sm:w-5 sm:h-5 border-t-2 border-l-2 border-[#1F2A44]/30 absolute top-6 left-6" />
                  <div className="w-4 h-4 sm:w-5 sm:h-5 border-t-2 border-r-2 border-[#1F2A44]/30 absolute top-6 right-6" />
                  <div className="w-4 h-4 sm:w-5 sm:h-5 border-b-2 border-l-2 border-[#1F2A44]/30 absolute bottom-6 left-6" />
                  <div className="w-4 h-4 sm:w-5 sm:h-5 border-b-2 border-r-2 border-[#1F2A44]/30 absolute bottom-6 right-6" />
                </div>
              </div>
            </div>
          </div>

          {/* Action Row: Upload, Webcam, Run Pipeline */}
          <div className="w-full max-w-md mt-6 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileInputChange}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="min-h-11 flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 bg-white hover:bg-white/80 border border-[#1F2A44]/15 rounded-xl text-xs font-medium text-[#1F2A44] shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
              >
                <Upload className="w-4 h-4 text-[#1F2A44]/70 shrink-0" />
                <span>Upload Photo</span>
              </button>

              <button
                onClick={onOpenWebcam}
                className="min-h-11 flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 bg-white hover:bg-white/80 border border-[#1F2A44]/15 rounded-xl text-xs font-medium text-[#1F2A44] shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
              >
                <Camera className="w-4 h-4 text-[#1F2A44]/70 shrink-0" />
                <span>Use Webcam</span>
              </button>
            </div>

            <button
              onClick={() => onRunPipeline('auto')}
              disabled={loading || !currentImage}
              className="min-h-12 w-full flex items-center justify-center gap-2 py-3 px-6 bg-[#1F2A44] text-white hover:bg-[#1F2A44]/90 disabled:opacity-50 rounded-xl text-sm font-semibold shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#2F6FED]" />
                  <span>Processing CV Pipeline...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Pipeline</span>
                </>
              )}
            </button>
          </div>

          {/* 4 Clickable Sample Images */}
          <div className="w-full max-w-md mt-6 pt-4 border-t border-[#1F2A44]/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#1F2A44]/70">Sample Tiffins</span>
              <span className="text-[11px] text-[#1F2A44]/50">Click to load</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {samples.map((sample) => {
                const isSelected = selectedSampleId === sample.id;
                const colorHex = CODE_COLORS[sample.color]?.hex || '#2F6FED';

                return (
                  <button
                    key={sample.id}
                    onClick={() => onSelectSample(sample)}
                    className={`min-h-20 min-w-0 flex flex-col items-center p-2 rounded-xl border bg-white text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44] ${
                      isSelected
                        ? 'border-[#1F2A44] shadow-xs bg-[#FAF7F2]'
                        : 'border-[#1F2A44]/10 hover:border-[#1F2A44]/30'
                    }`}
                  >
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#E5E9EC] border border-[#BAC0C8] flex items-center justify-center relative shadow-inner overflow-hidden mb-1">
                      <div
                        className="w-5 h-5 flex items-center justify-center"
                        style={{ color: colorHex }}
                      >
                        {renderShapeIcon(sample.shape, 'w-4 h-4 fill-current')}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[#1F2A44] truncate max-w-full">
                      {sample.color}
                    </span>
                    <span className="text-[10px] text-[#1F2A44]/60 truncate max-w-full">
                      {sample.shape}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Result Card & Shape Metrics */}
        <div className="lg:col-span-5 flex flex-col gap-6 w-full">
          {/* Result Card */}
          <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#1F2A44]/10 shadow-sm relative overflow-hidden">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#1F2A44]/60 mb-4">
              Pipeline Decoding Output
            </h2>

            {loading ? (
              /* Skeleton Loader */
              <div className="space-y-4 animate-pulse">
                <div className="h-7 bg-slate-100 rounded-md w-3/4" />
                <div className="h-16 bg-slate-100 rounded-xl w-full" />
              </div>
            ) : result ? (
              <div className="space-y-4">
                {/* Detected Color & Shape Chips & Confidence */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Color chip */}
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/10">
                    <span
                      className="w-3.5 h-3.5 rounded-full shadow-xs shrink-0"
                      style={{ backgroundColor: currentColorHex }}
                    />
                    <span className="text-xs font-semibold text-[#1F2A44]">
                      {result.color}
                    </span>
                  </div>

                  {/* Shape chip */}
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/10">
                    <div style={{ color: currentColorHex }}>
                      {renderShapeIcon(result.shape, 'w-3.5 h-3.5')}
                    </div>
                    <span className="text-xs font-semibold text-[#1F2A44]">
                      {result.shape}
                    </span>
                  </div>

                  {/* Confidence Score */}
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/10 ml-auto">
                    <span className="text-[11px] text-[#1F2A44]/60">Confidence:</span>
                    <span className="text-xs font-mono font-bold text-[#1F2A44] tabular-nums">
                      {(result.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>

                {/* Primary Delivery Instruction */}
                <div className="p-5 sm:p-6 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/10">
                  <div className="break-words text-xl sm:text-3xl font-bold text-[#1F2A44] tracking-tight leading-snug">
                    {result.instruction}
                  </div>
                </div>

                {result.error && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{result.error}</span>
                  </div>
                )}
              </div>
            ) : (
              /* Empty state */
              <div className="py-8 text-center text-[#1F2A44]/50">
                <p className="text-sm">No detection output yet.</p>
                <p className="text-xs text-[#1F2A44]/40 mt-1">
                  Upload an image or select a sample, then click "Run Pipeline".
                </p>
              </div>
            )}
          </div>

          {/* Small Monospace Panel: shape_metrics */}
          <div className="bg-white rounded-2xl p-5 border border-[#1F2A44]/10 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[#1F2A44]/10">
              <span className="text-xs font-mono font-medium text-[#1F2A44]/70">
                shape_metrics
              </span>
              <span className="text-[11px] font-mono text-[#1F2A44]/50">cv2.moments</span>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-3 pt-3 animate-pulse">
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
              </div>
            ) : result ? (
              <div className="grid grid-cols-2 gap-3 pt-3 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <div className="text-[10px] text-[#1F2A44]/60 uppercase">Area</div>
                  <div className="text-sm font-semibold text-[#1F2A44] tabular-nums mt-0.5 truncate">
                    {result.shape_metrics.area.toLocaleString()}{' '}
                    <span className="text-[10px] font-normal text-[#1F2A44]/50">px²</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <div className="text-[10px] text-[#1F2A44]/60 uppercase">Perimeter</div>
                  <div className="text-sm font-semibold text-[#1F2A44] tabular-nums mt-0.5 truncate">
                    {result.shape_metrics.perimeter.toLocaleString()}{' '}
                    <span className="text-[10px] font-normal text-[#1F2A44]/50">px</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <div className="text-[10px] text-[#1F2A44]/60 uppercase">Corners</div>
                  <div className="text-sm font-semibold text-[#1F2A44] tabular-nums mt-0.5">
                    {result.shape_metrics.corners}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <div className="text-[10px] text-[#1F2A44]/60 uppercase">Circularity</div>
                  <div className="text-sm font-semibold text-[#1F2A44] tabular-nums mt-0.5">
                    {result.shape_metrics.circularity.toFixed(2)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-4 text-center text-xs font-mono text-[#1F2A44]/40">
                Metrics will appear upon pipeline run
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
