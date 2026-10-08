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
  const referenceMarks = [
    { code: 'VLP', label: 'Suburb', detail: 'Vile Parle', color: 'text-[#2FA66A]' },
    { code: '9EX12', label: 'Destination code', detail: 'Dabbawala destination mark', color: 'text-[#E5484D]' },
    { code: 'E', label: 'Building', detail: 'Express Towers', color: 'text-[#E5484D]' },
    { code: '12', label: 'Floor', detail: 'Floor number', color: 'text-[#E5484D]' },
    { code: 'E', label: 'Residential station', detail: 'Station code', color: 'text-[#2FA66A]' },
    { code: '3', label: 'Destination station', detail: 'Nariman Point example', color: 'text-[#2FA66A]' },
  ];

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
          An illustrative project codebook mapping colors to Mumbai service checkpoints and symbols to local destinations.
          These are not official dabbawala dispatch routes.
        </p>
      </div>

      <section
        aria-labelledby="reference-format-title"
        className="mb-6 rounded-2xl border border-[#1F2A44]/10 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4">
          <h2 id="reference-format-title" className="text-base font-semibold text-[#1F2A44]">
            Reference-style layered marking
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#1F2A44]/65">
            The reference example can be read as a sequence of location and delivery marks:
            {' '}<span className="font-mono font-semibold text-[#1F2A44]">VLP · 9EX12 · E · 12 · E · 3</span>.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {referenceMarks.map((mark, index) => (
            <div
              key={`${mark.label}-${index}`}
              className="min-w-0 rounded-xl border border-[#1F2A44]/10 bg-[#FAF7F2] p-3"
            >
              <div className={`font-mono text-lg font-bold ${mark.color}`}>{mark.code}</div>
              <div className="mt-1 text-xs font-semibold text-[#1F2A44]">{mark.label}</div>
              <div className="mt-0.5 break-words text-[11px] leading-snug text-[#1F2A44]/65">
                {mark.detail}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 rounded-lg bg-[#2F6FED]/5 px-3 py-2 text-xs leading-relaxed text-[#1F2A44]/75">
          This is an explanatory rendering of the supplied reference, not a verified operational code standard.
          The current vision pipeline detects lid color and geometric shape; it does not read letters or numbers.
          Its color-and-shape codebook below remains a separate project demonstration.
        </p>
      </section>

      {/* Codebook 4x4 Grid Container */}
      <div className="bg-white rounded-2xl border border-[#1F2A44]/10 shadow-sm overflow-hidden p-6">
        {/* Legend Ribbon */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 mb-6 border-b border-[#1F2A44]/10 text-xs">
          <div>
            <span className="font-semibold text-[#1F2A44] block mb-2">Color Encoding (Checkpoints)</span>
            <div className="grid grid-cols-2 gap-2">
              {colors.map((c) => (
                <div key={c} className="flex min-w-0 items-start gap-2 p-2 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: CODE_COLORS[c].hex }}
                  />
                  <span className="min-w-0 text-xs leading-snug text-[#1F2A44]">
                    <span className="font-medium">{c}: </span>
                    <span className="text-[#1F2A44]/70">{CODE_COLORS[c].checkpoint}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <span className="font-semibold text-[#1F2A44] block mb-2">Symbol Encoding (Destinations)</span>
            <div className="grid grid-cols-2 gap-2">
              {shapes.map((s) => (
                <div key={s} className="flex min-w-0 items-start gap-2 p-2 rounded-lg bg-[#FAF7F2] border border-[#1F2A44]/5">
                  <span className="mt-0.5 shrink-0 text-[#1F2A44]/80">
                    {renderShapeIcon(s, 'w-3.5 h-3.5')}
                  </span>
                  <span className="min-w-0 text-xs leading-snug text-[#1F2A44]">
                    <span className="font-medium">{s}: </span>
                    <span className="text-[#1F2A44]/70">{CODE_SYMBOLS[s].destination}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 16 Combinations Visual Matrix */}
        <div className="hidden lg:block">
          <table className="w-full table-fixed text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2A44]/10 text-xs text-[#1F2A44]/60">
                <th className="w-1/5 py-3 px-2 font-mono font-medium">Checkpoint \ Symbol</th>
                {shapes.map((shape) => (
                  <th key={shape} className="py-3 px-2 font-medium text-center">
                    <div className="flex flex-col items-center gap-1">
                      <div className="text-[#1F2A44]">{renderShapeIcon(shape, 'w-4 h-4')}</div>
                      <span className="text-xs font-semibold text-[#1F2A44]">{shape}</span>
                      <span className="max-w-full text-[10px] leading-tight text-[#1F2A44]/50 font-mono">
                        {CODE_SYMBOLS[shape].destination}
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
                    <td className="py-4 px-2 align-middle">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full shadow-xs shrink-0"
                          style={{ backgroundColor: colorConfig.hex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1F2A44]">{color}</div>
                          <div className="text-[10px] leading-tight text-[#1F2A44]/60">{colorConfig.checkpoint}</div>
                        </div>
                      </div>
                    </td>

                    {shapes.map((shape) => {
                      const isDetected =
                        currentResult &&
                        currentResult.color === color &&
                        currentResult.shape === shape;

                      return (
                        <td key={shape} className="py-3 px-2 text-center align-middle">
                          <button
                            type="button"
                            disabled={!onSelectCombination}
                            onClick={() => onSelectCombination?.(color, shape)}
                            className={`w-full min-w-0 p-2 rounded-xl border text-left transition-all cursor-pointer relative disabled:cursor-default ${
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
                              <span className="min-w-0 flex-1 break-words">{colorConfig.checkpoint}</span>
                              <ArrowRight className="w-3 h-3 text-[#1F2A44]/40 shrink-0" />
                              <span className="min-w-0 flex-1 break-words">{CODE_SYMBOLS[shape].destination}</span>
                            </div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
          {colors.map((color) => (
            <section
              key={color}
              className="min-w-0 rounded-xl border border-[#1F2A44]/10 bg-[#FAF7F2] p-3"
            >
              <div className="mb-3 flex min-w-0 items-start gap-2 border-b border-[#1F2A44]/10 pb-2">
                <span
                  className="mt-1 h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: CODE_COLORS[color].hex }}
                />
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-[#1F2A44]">{color}</h3>
                  <p className="break-words text-[11px] leading-snug text-[#1F2A44]/65">
                    {CODE_COLORS[color].checkpoint}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {shapes.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    disabled={!onSelectCombination}
                    onClick={() => onSelectCombination?.(color, shape)}
                    className={`min-h-11 min-w-0 rounded-lg border p-2 text-left disabled:cursor-default ${
                      currentResult?.color === color && currentResult.shape === shape
                        ? 'border-[#2F6FED] bg-white ring-1 ring-[#2F6FED]/30'
                        : 'border-[#1F2A44]/10 bg-white'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#1F2A44]">
                      {renderShapeIcon(shape, 'h-3.5 w-3.5 shrink-0')}
                      {shape}
                    </span>
                    <span className="mt-1 block break-words text-[10px] leading-snug text-[#1F2A44]/65">
                      {CODE_SYMBOLS[shape].destination}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
