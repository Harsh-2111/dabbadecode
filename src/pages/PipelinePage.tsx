/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Maximize2, ArrowRight } from 'lucide-react';
import { PipelineStages } from '../types';
import { ImageModal } from '../components/ImageModal';

interface PipelinePageProps {
  stages: PipelineStages | null;
  loading: boolean;
}

interface StageDefinition {
  key: keyof PipelineStages;
  step: number;
  title: string;
  technique: string;
  cvFunction: string;
}

const STAGE_DEFINITIONS: StageDefinition[] = [
  {
    key: 'original',
    step: 1,
    title: 'Original Image',
    technique: 'RGB photographic capture of stainless steel tiffin lid.',
    cvFunction: 'cv2.imread()',
  },
  {
    key: 'hsv',
    step: 2,
    title: 'HSV Image',
    technique: 'Decouples chromaticity from illumination using cv2.cvtColor(BGR2HSV).',
    cvFunction: 'cv2.cvtColor()',
  },
  {
    key: 'mask',
    step: 3,
    title: 'Binary Mask',
    technique: 'In-range color thresholding isolating the target pigment hues.',
    cvFunction: 'cv2.inRange()',
  },
  {
    key: 'cleaned',
    step: 4,
    title: 'Cleaned Mask',
    technique: 'Opening to eliminate specular noise and closing to seal boundary voids.',
    cvFunction: 'cv2.morphologyEx()',
  },
  {
    key: 'edges',
    step: 5,
    title: 'Edge Map',
    technique: 'Multi-stage edge detection computing sharp intensity gradient boundaries.',
    cvFunction: 'cv2.Canny()',
  },
  {
    key: 'contour',
    step: 6,
    title: 'Detected Contour',
    technique: 'Extracts contour hierarchy, bounding box, polygon corners, and centroid.',
    cvFunction: 'cv2.findContours()',
  },
];

export const PipelinePage: React.FC<PipelinePageProps> = ({ stages, loading }) => {
  const [activeModalStage, setActiveModalStage] = useState<StageDefinition | null>(null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2A44]">
            Computer Vision Pipeline
          </h1>
          <p className="text-xs text-[#1F2A44]/65 mt-1">
            Step-by-step transformation from raw steel surface to decoded delivery instruction
          </p>
        </div>
      </div>

      {/* Horizontal Stepper */}
      <div className="mb-8 overflow-x-auto pb-2">
        <div className="flex items-center min-w-[640px] gap-2 p-2 bg-white rounded-2xl border border-[#1F2A44]/10 shadow-xs">
          {STAGE_DEFINITIONS.map((stage, idx) => (
            <React.Fragment key={stage.key}>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/5 flex-1 min-w-[100px]">
                <span className="w-5 h-5 rounded-full bg-[#1F2A44] text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                  {stage.step}
                </span>
                <span className="text-xs font-medium text-[#1F2A44] truncate">{stage.title}</span>
              </div>
              {idx < STAGE_DEFINITIONS.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[#1F2A44]/30 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 6 Stage Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {STAGE_DEFINITIONS.map((def, index) => {
          const imgUrl = stages ? stages[def.key] : null;

          return (
            <div
              key={def.key}
              style={{ animationDelay: `${index * 80}ms` }}
              className="bg-white rounded-2xl border border-[#1F2A44]/10 shadow-sm overflow-hidden flex flex-col transition-all hover:shadow-md hover:border-[#1F2A44]/20 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              {/* Card Header */}
              <div className="p-4 border-b border-[#1F2A44]/10 flex items-center justify-between bg-[#FAF7F2]">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#1F2A44] text-white flex items-center justify-center text-[10px] font-mono font-bold">
                    {def.step}
                  </span>
                  <h3 className="text-sm font-semibold text-[#1F2A44]">{def.title}</h3>
                </div>
                <span className="text-[11px] font-mono text-[#1F2A44]/55 bg-white px-2 py-0.5 rounded border border-[#1F2A44]/10">
                  {def.cvFunction}
                </span>
              </div>

              {/* Card Visual / Image */}
              <div className="relative aspect-square w-full bg-[#EAECEF] overflow-hidden group">
                {loading ? (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 animate-pulse">
                    <span className="text-xs font-mono text-[#1F2A44]/40">Processing stage...</span>
                  </div>
                ) : imgUrl ? (
                  <>
                    <img
                      src={imgUrl}
                      alt={def.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      onClick={() => setActiveModalStage(def)}
                      className="absolute bottom-3 right-3 p-2 rounded-lg bg-white/90 hover:bg-white text-[#1F2A44] shadow-md border border-[#1F2A44]/10 opacity-0 group-hover:opacity-100 transition-opacity focus-visible:opacity-100"
                      title="Click to zoom image"
                      aria-label={`Zoom ${def.title}`}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#1F2A44]/40">
                    No stage data
                  </div>
                )}
              </div>

              {/* Card Explanation */}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <p className="text-xs text-[#1F2A44]/75 leading-relaxed">{def.technique}</p>
                <div className="mt-3 pt-2.5 border-t border-[#1F2A44]/5 flex items-center justify-between">
                  <button
                    onClick={() => imgUrl && setActiveModalStage(def)}
                    disabled={!imgUrl || loading}
                    className="text-xs font-medium text-[#2F6FED] hover:underline disabled:opacity-40"
                  >
                    Click to zoom
                  </button>
                  <span className="text-[11px] text-[#1F2A44]/40 font-mono">Stage {def.step}/6</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Click-to-Zoom Modal */}
      {activeModalStage && stages && (
        <ImageModal
          isOpen={!!activeModalStage}
          onClose={() => setActiveModalStage(null)}
          imageUrl={stages[activeModalStage.key]}
          title={`Stage ${activeModalStage.step}: ${activeModalStage.title}`}
          subtitle={activeModalStage.technique}
        />
      )}
    </div>
  );
};
