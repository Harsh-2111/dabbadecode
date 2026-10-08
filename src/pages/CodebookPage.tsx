/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Circle, Square, Triangle, Sparkles, Check, ArrowRight } from 'lucide-react';
import { DetectedColor, DetectedShape, ProcessResult } from '../types';
import { CODE_COLORS, CODE_SYMBOLS } from '../utils/imagePipeline';

interface CodebookPageProps {
  currentResult: ProcessResult | null;
  onSelectCombination?: (color: DetectedColor, shape: DetectedShape) => void;
}

export const CodebookPage: React.FC<CodebookPageProps> = ({
  currentResult,
  onSelectCombination,
}) => {
  const colors: DetectedColor[] = ['Red', 'Blue', 'Green', 'Yellow'];
  const shapes: DetectedShape[] = ['Circle', 'Square', 'Triangle', 'Star'];

  const renderShapeIcon = (shape: DetectedShape, className: string = 'w-4 h-4') => {
    switch (shape) {
      case 'Circle':
        return <Circle className={className} />;
      case 'Square':
        return <Square className={className} />;
      case 'Triangle':
        return <Triangle className={className} />;
      case 'Star':
        return <Sparkles className={className} />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#1F2A44]">
          Dabbawala Codebook Matrix
        </h1>
        <p className="text-xs text-[#1F2A44]/65 mt-1">
          Mapping of 4 primary colors and 4 geometric symbols to Mumbai transit stations and destination buildings
        </p>
      </div>

      {/* Codebook 4x4 Grid Container */}
      <div className="bg-white rounded-2xl border border-[#1F2A44]/10 shadow-sm overflow-hidden p-6">
        {/* Legend Ribbon */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 mb-6 border-b border-[#1F2A44]/10 text-xs">
          <div>
            <span className="font-semibold text-[#1F2A44] block mb-2">Color Encoding (Stations)</span>
            <div className="grid grid-cols-2 gap-2">
              {colors.map((c) => (
                <div key={c} className="flex items-center gap-2 p-2 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: CODE_COLORS[c].hex }}
                  />
                  <span className="font-medium text-[#1F2A44]">{c}:</span>
                  <span className="text-[#1F2A44]/70">{CODE_COLORS[c].station}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <span className="font-semibold text-[#1F2A44] block mb-2">Symbol Encoding (Buildings)</span>
            <div className="grid grid-cols-2 gap-2">
              {shapes.map((s) => (
                <div key={s} className="flex items-center gap-2 p-2 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <span className="text-[#1F2A44]/80">
                    {renderShapeIcon(s, 'w-3.5 h-3.5')}
                  </span>
                  <span className="font-medium text-[#1F2A44]">{s}:</span>
                  <span className="text-[#1F2A44]/70">{CODE_SYMBOLS[s].building}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 16 Combinations Visual Matrix */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#1F2A44]/10 text-xs text-[#1F2A44]/60">
                <th className="py-3 px-4 font-mono font-medium">Color \ Symbol</th>
                {shapes.map((shape) => (
                  <th key={shape} className="py-3 px-4 font-medium text-center">
                    <div className="flex flex-col items-center gap-1">
                      <div className="text-[#1F2A44]">{renderShapeIcon(shape, 'w-4 h-4')}</div>
                      <span className="text-xs font-semibold text-[#1F2A44]">{shape}</span>
                      <span className="text-[10px] text-[#1F2A44]/50 font-mono">
                        {CODE_SYMBOLS[shape].building}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2A44]/5">
              {colors.map((color) => {
                const colorConfig = CODE_COLORS[color];

                return (
                  <tr key={color} className="hover:bg-[#FAF7F2]/50 transition-colors">
                    <td className="py-4 px-4 align-middle">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full shadow-xs shrink-0"
                          style={{ backgroundColor: colorConfig.hex }}
                        />
                        <div>
                          <div className="text-xs font-semibold text-[#1F2A44]">{color}</div>
                          <div className="text-[11px] text-[#1F2A44]/60">{colorConfig.station}</div>
                        </div>
                      </div>
                    </td>

                    {shapes.map((shape) => {
                      const isDetected =
                        currentResult &&
                        currentResult.color === color &&
                        currentResult.shape === shape;

                      const instruction = `${colorConfig.station} → ${CODE_SYMBOLS[shape].building}`;

                      return (
                        <td key={shape} className="py-3 px-3 text-center align-middle">
                          <div
                            onClick={() => onSelectCombination && onSelectCombination(color, shape)}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                              isDetected
                                ? 'bg-[#2F6FED]/5 border-[#2F6FED] ring-2 ring-[#2F6FED]/30 shadow-xs'
                                : 'bg-[#FAF7F2] border-[#1F2A44]/10 hover:border-[#1F2A44]/30'
                            }`}
                          >
                            {isDetected && (
                              <div className="absolute top-2 right-2 flex items-center gap-1 text-[10px] font-mono text-[#2F6FED] font-semibold bg-white px-1.5 py-0.5 rounded shadow-xs border border-[#2F6FED]/20">
                                <Check className="w-3 h-3 text-[#2F6FED]" />
                                Active
                              </div>
                            )}

                            <div className="flex items-center gap-2 mb-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: colorConfig.hex }}
                              />
                              <span style={{ color: colorConfig.hex }}>
                                {renderShapeIcon(shape, 'w-3.5 h-3.5 fill-current')}
                              </span>
                              <span className="text-[11px] font-medium text-[#1F2A44]">
                                {color} {shape}
                              </span>
                            </div>

                            <div className="text-xs font-semibold text-[#1F2A44] flex items-center gap-1 mt-1">
                              <span>{colorConfig.station}</span>
                              <ArrowRight className="w-3 h-3 text-[#1F2A44]/40" />
                              <span>{CODE_SYMBOLS[shape].building}</span>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
