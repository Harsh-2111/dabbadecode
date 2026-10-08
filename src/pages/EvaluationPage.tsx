/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Sun, Moon, Sparkles } from 'lucide-react';
import { ConfusionMatrix, EvaluationResult } from '../types';
import { fetchEvaluationResults } from '../api';

type LightingCondition = 'Normal' | 'Low' | 'Bright';
const LIGHTING_CONDITIONS: LightingCondition[] = ['Normal', 'Low', 'Bright'];

const EMPTY_EVALUATION: EvaluationResult = {
  source: 'mock',
  total_images: 0,
  accuracy: { color: 0, shape: 0, end_to_end: 0 },
  lighting: {
    Normal: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
    Low: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
    Bright: { total_images: 0, color_accuracy: 0, shape_accuracy: 0, end_to_end_accuracy: 0 },
  },
  color_confusion_matrix: {
    labels: ['Red', 'Blue', 'Green', 'Yellow'],
    matrix: Object.fromEntries(
      ['Red', 'Blue', 'Green', 'Yellow'].map((label) => [
        label,
        Object.fromEntries(['Red', 'Blue', 'Green', 'Yellow'].map((item) => [item, 0])),
      ])
    ),
  },
  shape_confusion_matrix: {
    labels: ['Circle', 'Square', 'Triangle', 'Star'],
    matrix: Object.fromEntries(
      ['Circle', 'Square', 'Triangle', 'Star'].map((label) => [
        label,
        Object.fromEntries(['Circle', 'Square', 'Triangle', 'Star'].map((item) => [item, 0])),
      ])
    ),
  },
  unrecognized: { color: 0, shape: 0 },
};

const formatPercent = (value: number): string => `${(value * 100).toFixed(1)}%`;

const ConfusionMatrixTable: React.FC<{
  title: string;
  matrix: ConfusionMatrix;
}> = ({ title, matrix }) => (
  <div className="bg-white rounded-2xl p-6 border border-[#1F2A44]/10 shadow-sm">
    <div className="pb-4 border-b border-[#1F2A44]/10 mb-4">
      <h2 className="text-sm font-semibold text-[#1F2A44]">{title}</h2>
      <p className="text-xs text-[#1F2A44]/60 mt-0.5">
        Rows are actual labels; columns are predicted labels. Unrecognized predictions are excluded.
      </p>
    </div>
    <div className="grid grid-cols-1 gap-3 sm:hidden">
      {matrix.labels.map((actual) => {
        const row = matrix.matrix[actual] || {};
        const total = matrix.labels.reduce((sum, predicted) => sum + (row[predicted] || 0), 0);
        const recall = total ? ((row[actual] || 0) / total) * 100 : 0;
        return (
          <section key={actual} className="rounded-xl border border-[#1F2A44]/10 bg-[#FAF7F2] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#1F2A44]">{actual}</h3>
              <span className="text-[11px] font-mono font-semibold text-[#1F2A44]/70">
                Recall {recall.toFixed(1)}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {matrix.labels.map((predicted) => (
                <div
                  key={predicted}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[#1F2A44]/5 bg-white px-2 py-1.5 text-[11px]"
                >
                  <span className="truncate text-[#1F2A44]/70">{predicted}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#1F2A44]">
                    {row[predicted] || 0}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
    <div className="hidden sm:block">
      <table className="w-full table-fixed text-center border-collapse">
        <thead>
          <tr className="text-xs text-[#1F2A44]/60 border-b border-[#1F2A44]/10">
            <th className="w-1/5 py-2.5 px-1 text-left font-mono text-[10px] font-medium sm:px-2 sm:text-xs">Actual \ Predicted</th>
            {matrix.labels.map((label) => (
              <th key={label} className="break-words py-2.5 px-1 text-[10px] font-medium text-[#1F2A44] sm:px-2 sm:text-xs">
                {label}
              </th>
            ))}
            <th className="w-[14%] py-2.5 px-1 font-mono text-[10px] font-medium text-[#1F2A44] sm:px-2 sm:text-xs">Recall</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1F2A44]/5 text-xs font-mono">
          {matrix.labels.map((actual) => {
            const row = matrix.matrix[actual] || {};
            const total = matrix.labels.reduce((sum, predicted) => sum + (row[predicted] || 0), 0);
            const recall = total ? ((row[actual] || 0) / total) * 100 : 0;
            return (
              <tr key={actual}>
                <td className="break-words py-3 px-1 text-left font-sans text-[10px] font-medium text-[#1F2A44] sm:px-2 sm:text-xs">
                  {actual}
                </td>
                {matrix.labels.map((predicted) => {
                  const count = row[predicted] || 0;
                  const isDiagonal = actual === predicted;
                  return (
                    <td key={predicted} className="py-2.5 px-1 sm:px-2">
                      <div
                        className={`rounded-lg py-2 px-1 text-[10px] font-semibold tabular-nums sm:px-2 sm:text-xs ${
                          isDiagonal
                            ? 'bg-[#2F6FED]/15 text-[#1F2A44] border border-[#2F6FED]/30'
                            : count > 0
                              ? 'bg-amber-50 text-amber-900 border border-amber-200'
                              : 'text-[#1F2A44]/30'
                        }`}
                      >
                        {count}
                      </div>
                    </td>
                  );
                })}
                <td className="py-3 px-1 text-[10px] font-bold text-[#1F2A44] sm:px-2 sm:text-xs">{recall.toFixed(1)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);

export const EvaluationPage: React.FC = () => {
  const [selectedLighting, setSelectedLighting] = useState<LightingCondition>('Normal');
  const [evaluation, setEvaluation] = useState<EvaluationResult>(EMPTY_EVALUATION);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchEvaluationResults()
      .then((results) => {
        if (active) {
          setEvaluation(results);
          setLoadError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Evaluation data is unavailable');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedMetrics = evaluation.lighting[selectedLighting];
  const chartData = LIGHTING_CONDITIONS.map((condition) => {
    const metrics = evaluation.lighting[condition];
    return {
      condition: `${condition} (n=${metrics.total_images})`,
      Color: metrics.color_accuracy * 100,
      Shape: metrics.shape_accuracy * 100,
      'End-to-End': metrics.end_to_end_accuracy * 100,
    };
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#1F2A44]">
          Pipeline Evaluation &amp; Benchmarks
        </h1>
        <p className="text-xs text-[#1F2A44]/65 mt-1">
          Measured classical CV performance on the labeled synthetic tiffin-lid dataset.
        </p>
        <p className="text-xs text-[#1F2A44]/55 mt-1" role="status">
          {loading
            ? 'Loading evaluation results…'
            : loadError
              ? `Evaluation data unavailable: ${loadError}`
              : `${evaluation.total_images} images · source: ${evaluation.source}`}
        </p>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-[#1F2A44]/10 shadow-sm mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#1F2A44]/10 gap-3 mb-5">
          <h2 className="text-sm font-semibold text-[#1F2A44]">
            Accuracy by Lighting Condition
          </h2>
          <div className="flex items-center gap-1.5 p-1 bg-[#FAF7F2] rounded-xl border border-[#1F2A44]/10">
            {LIGHTING_CONDITIONS.map((condition) => (
              <button
                key={condition}
                onClick={() => setSelectedLighting(condition)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLighting === condition
                    ? 'bg-[#1F2A44] text-white shadow-xs'
                    : 'text-[#1F2A44]/70 hover:text-[#1F2A44]'
                }`}
              >
                {condition === 'Normal' && <Sun className="w-3.5 h-3.5" />}
                {condition === 'Low' && <Moon className="w-3.5 h-3.5" />}
                {condition === 'Bright' && <Sparkles className="w-3.5 h-3.5" />}
                {condition}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/5">
            <span className="text-[11px] font-mono uppercase text-[#1F2A44]/60">Images</span>
            <div className="text-lg font-mono font-bold text-[#1F2A44] tabular-nums mt-1">
              {selectedMetrics.total_images}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/5">
            <span className="text-[11px] font-mono uppercase text-[#1F2A44]/60">Color Accuracy</span>
            <div className="text-lg font-mono font-bold text-[#2FA66A] tabular-nums mt-1">
              {formatPercent(selectedMetrics.color_accuracy)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/5">
            <span className="text-[11px] font-mono uppercase text-[#1F2A44]/60">Shape Accuracy</span>
            <div className="text-lg font-mono font-bold text-[#2F6FED] tabular-nums mt-1">
              {formatPercent(selectedMetrics.shape_accuracy)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F2A44]/5">
            <span className="text-[11px] font-mono uppercase text-[#1F2A44]/60">Exact Code Accuracy</span>
            <div className="text-lg font-mono font-bold text-[#1F2A44] tabular-nums mt-1">
              {formatPercent(selectedMetrics.end_to_end_accuracy)}
            </div>
          </div>
        </div>
        <p className="text-xs text-[#1F2A44]/75 bg-[#FAF7F2] p-3 rounded-xl border border-[#1F2A44]/5">
          Accuracy values are calculated from the current labeled dataset. The dataset is synthetic and
          does not represent measured real-world illuminance.
        </p>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 items-start mb-8 xl:grid-cols-12 xl:gap-8">
        <div className="min-w-0 bg-white rounded-2xl p-4 sm:p-6 border border-[#1F2A44]/10 shadow-sm xl:col-span-7">
          <div className="flex items-center justify-between pb-3 border-b border-[#1F2A44]/10 mb-4">
            <h2 className="text-sm font-semibold text-[#1F2A44]">
              Accuracy per Lighting Condition (%)
            </h2>
            <span className="text-[11px] font-mono text-[#1F2A44]/50">
              N = {evaluation.total_images}
            </span>
          </div>
          <div className="h-72 w-full min-w-0 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2A44" strokeOpacity={0.08} />
                <XAxis dataKey="condition" tick={{ fontSize: 11, fill: '#1F2A44' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#1F2A44' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF7F2',
                    borderRadius: '12px',
                    borderColor: 'rgba(31, 42, 68, 0.15)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="Color" fill="#2FA66A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Shape" fill="#2F6FED" radius={[4, 4, 0, 0]} />
                <Bar dataKey="End-to-End" fill="#1F2A44" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 bg-white rounded-2xl p-4 sm:p-6 border border-[#1F2A44]/10 shadow-sm xl:col-span-5">
          <div className="pb-3 border-b border-[#1F2A44]/10 mb-4">
            <h2 className="text-sm font-semibold text-[#1F2A44]">Accuracy Summary</h2>
          </div>
          <div className="hidden xl:block">
            <table className="w-full table-fixed text-[10px] text-left">
              <thead>
                <tr className="border-b border-[#1F2A44]/10 text-[#1F2A44]/60 font-mono text-[11px]">
                  <th className="w-[30%] py-2.5">Task</th>
                  {LIGHTING_CONDITIONS.map((condition) => (
                    <th key={condition} className="py-2.5 text-right">{condition}</th>
                  ))}
                  <th className="py-2.5 text-right font-bold text-[#1F2A44]">Overall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2A44]/5 font-mono">
                {([
                  ['Color HSV', 'color_accuracy', 'color', '#2FA66A'],
                  ['Contour Shape', 'shape_accuracy', 'shape', '#2F6FED'],
                  ['Delivery Code', 'end_to_end_accuracy', 'end_to_end', '#1F2A44'],
                ] as const).map(([label, lightingKey, overallKey, color]) => (
                  <tr key={label}>
                    <td className="py-3 font-sans font-medium text-[#1F2A44]">{label}</td>
                    {LIGHTING_CONDITIONS.map((condition) => (
                      <td key={condition} className="py-3 text-right">
                        {formatPercent(evaluation.lighting[condition][lightingKey])}
                      </td>
                    ))}
                    <td className="py-3 text-right font-bold" style={{ color }}>
                      {formatPercent(evaluation.accuracy[overallKey])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 gap-3 xl:hidden">
            {([
              ['Color HSV', 'color_accuracy', 'color', '#2FA66A'],
              ['Contour Shape', 'shape_accuracy', 'shape', '#2F6FED'],
              ['Delivery Code', 'end_to_end_accuracy', 'end_to_end', '#1F2A44'],
            ] as const).map(([label, lightingKey, overallKey, color]) => (
              <section key={label} className="rounded-xl border border-[#1F2A44]/10 bg-[#FAF7F2] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#1F2A44]">{label}</h3>
                  <span className="font-mono text-xs font-bold" style={{ color }}>
                    {formatPercent(evaluation.accuracy[overallKey])}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {LIGHTING_CONDITIONS.map((condition) => (
                    <div key={condition} className="min-w-0 rounded-lg border border-[#1F2A44]/5 bg-white px-2 py-1.5">
                      <div className="text-[10px] text-[#1F2A44]/60">{condition}</div>
                      <div className="font-mono text-[11px] font-medium tabular-nums text-[#1F2A44]">
                        {formatPercent(evaluation.lighting[condition][lightingKey])}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t border-[#1F2A44]/10 flex items-center justify-between text-[11px] text-[#1F2A44]/60">
            <span>Overall exact-code accuracy:</span>
            <span className="font-mono font-bold text-sm text-[#1F2A44]">
              {formatPercent(evaluation.accuracy.end_to_end)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
        <ConfusionMatrixTable
          title="Shape Classification Confusion Matrix"
          matrix={evaluation.shape_confusion_matrix}
        />
        <ConfusionMatrixTable
          title="Color Classification Confusion Matrix"
          matrix={evaluation.color_confusion_matrix}
        />
      </div>
    </div>
  );
};
