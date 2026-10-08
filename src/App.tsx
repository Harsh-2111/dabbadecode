/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { Navbar } from './components/Navbar';
import { ToastContainer } from './components/Toast';
import { WebcamModal } from './components/WebcamModal';
import { ScanPage } from './pages/ScanPage';
import { PipelinePage } from './pages/PipelinePage';
import { TunerPage } from './pages/TunerPage';
import { CodebookPage } from './pages/CodebookPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { AboutPage } from './pages/AboutPage';
import {
  DetectedColor,
  DetectedShape,
  NavPage,
  ProcessResult,
  SampleImageItem,
  ToastMessage,
  TunerParams,
} from './types';
import {
  CODE_COLORS,
  CODE_SYMBOLS,
  DEFAULT_TUNER_PARAMS,
  PRESET_TUNER_PARAMS,
  SAMPLE_IMAGES,
  generateCVStages,
} from './utils/imagePipeline';
import { API_CONFIG, checkBackendHealth, processImage } from './api';
import { validateProjectImage } from './utils/projectImageValidation';

export default function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [currentPage, setCurrentPage] = useState<NavPage>('scan');
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);

  // Tuner parameters & Preset
  const [selectedColorPreset, setSelectedColorPreset] = useState<DetectedColor>('Blue');
  const [tunerParams, setTunerParams] = useState<TunerParams>(PRESET_TUNER_PARAMS.Blue);

  // Backend / Mock state
  const [useMockData, setUseMockData] = useState(API_CONFIG.USE_MOCK_DATA);
  const [isBackendConnected, setIsBackendConnected] = useState(false);

  // Samples
  const [samples, setSamples] = useState<SampleImageItem[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>('sample-1');

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Debounce ref for tuner
  const tunerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const finishLanding = useCallback(() => setShowLanding(false), []);

  const addToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Initialize samples and load initial sample (Sample 1: Blue Triangle)
  useEffect(() => {
    // Generate previews for the 4 samples
    const sampleItems: SampleImageItem[] = SAMPLE_IMAGES.map((s) => {
      const generated = generateCVStages(s.color, s.shape, 0.94);
      return {
        id: s.id,
        name: s.name,
        color: s.color,
        shape: s.shape,
        instruction: s.instruction,
        previewUrl: generated.stages.original,
      };
    });

    setSamples(sampleItems);

    // Initial load: Sample 1 (Blue Triangle)
    const initialSample = sampleItems[0];
    if (initialSample) {
      const initialCV = generateCVStages(
        initialSample.color,
        initialSample.shape,
        0.94,
        PRESET_TUNER_PARAMS[initialSample.color]
      );
      setCurrentImage(initialCV.stages.original);
      if (useMockData) {
        setResult({
          color: initialSample.color,
          shape: initialSample.shape,
          confidence: 0.94,
          instruction: initialCV.instruction,
          stages: initialCV.stages,
          shape_metrics: initialCV.metrics,
        });
      } else {
        setResult(null);
      }
    }

    // Check backend status if live mode is ever selected
    checkBackendHealth().then((connected) => {
      setIsBackendConnected(connected);
    });
  }, []);

  useEffect(() => {
    if (!samples.length || !currentImage || (useMockData && !result)) return;

    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setWorkspaceReady(true));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentImage, result, samples.length, useMockData]);

  // Run pipeline on active image
  async function handleRunPipeline(
    imgOverride?: string | File,
    hintOverride?: { color: DetectedColor; shape: DetectedShape },
    customOriginalDataUrl?: string,
    mode: 'auto' | 'manual' = currentPage === 'tuner' ? 'manual' : 'auto'
  ): Promise<void> {
    const targetImage = imgOverride || currentImage;
    if (!targetImage) {
      addToast('error', 'Please provide or upload an image first');
      return;
    }

    setLoading(true);
    setProcessingError(null);
    if (!useMockData) setResult(null);

    try {
      const hint = hintOverride || {
        color: (result?.color as DetectedColor) || selectedColorPreset || 'Blue',
        shape: (result?.shape as DetectedShape) || 'Triangle',
      };

      const originalDataUrl =
        customOriginalDataUrl ||
        (typeof targetImage === 'string'
          ? targetImage
          : typeof currentImage === 'string'
          ? currentImage
          : undefined);

      const res = await processImage(
        targetImage,
        tunerParams,
        hint,
        originalDataUrl,
        mode
      );
      setResult(res);

      if (res.stages?.original) {
        setCurrentImage(res.stages.original);
      }

      if (res.error) {
        setProcessingError(res.error);
        addToast('error', res.error);
      } else {
        addToast('success', `Decoded: ${res.color} + ${res.shape} → ${res.instruction}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Pipeline execution failed';
      setResult(null);
      setProcessingError(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }

  // Handle sample selection
  const handleSelectSample = (sample: SampleImageItem) => {
    setSelectedSampleId(sample.id);
    setSelectedColorPreset(sample.color);
    setTunerParams(PRESET_TUNER_PARAMS[sample.color]);

    const generated = generateCVStages(
      sample.color,
      sample.shape,
      0.94,
      PRESET_TUNER_PARAMS[sample.color]
    );
    setCurrentImage(generated.stages.original);
    if (useMockData) {
      setResult({
        color: sample.color,
        shape: sample.shape,
        confidence: 0.94,
        instruction: generated.instruction,
        stages: generated.stages,
        shape_metrics: generated.metrics,
      });
      addToast('success', `Loaded ${sample.color} ${sample.shape} (${sample.instruction})`);
    } else {
      setResult(null);
      void handleRunPipeline(
        generated.stages.original,
        { color: sample.color, shape: sample.shape },
        generated.stages.original,
        'auto'
      );
    }
  };

  // Upload image handler
  const handleUploadImage = (file: File) => {
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      const message = 'Unsupported image. Please upload a PNG or JPG photo.';
      setResult(null);
      setProcessingError(message);
      addToast('error', message);
      return;
    }

    setSelectedSampleId(null);
    const reader = new FileReader();
    reader.onerror = () => {
      const message = 'The selected image could not be read.';
      setResult(null);
      setProcessingError(message);
      addToast('error', message);
    };
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setCurrentImage(dataUrl);
      void (async () => {
        try {
          await validateProjectImage(file);
          setProcessingError(null);
          addToast('info', 'Image uploaded. Running computer-vision pipeline...');
          await handleRunPipeline(file, undefined, dataUrl);
        } catch (error: unknown) {
          const message =
            error instanceof Error ? error.message : 'The selected image could not be processed.';
          setResult(null);
          setProcessingError(message);
          addToast('error', message);
        }
      })();
    };
    reader.readAsDataURL(file);
  };

  // Webcam capture handler
  const handleWebcamCapture = (imageDataUrl: string) => {
    setSelectedSampleId(null);
    setCurrentImage(imageDataUrl);
    void (async () => {
      try {
        await validateProjectImage(imageDataUrl);
        setProcessingError(null);
        addToast('info', 'Webcam photo captured. Running pipeline...');
        await handleRunPipeline(imageDataUrl, undefined, imageDataUrl);
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'The captured image could not be processed.';
        setResult(null);
        setProcessingError(message);
        addToast('error', message);
      }
    })();
  };

  // Tuner param changes (debounced re-run)
  const handleChangeTunerParams = (newParams: TunerParams) => {
    setTunerParams(newParams);

    if (tunerTimeoutRef.current) {
      clearTimeout(tunerTimeoutRef.current);
    }

    tunerTimeoutRef.current = setTimeout(() => {
      if (currentImage) {
        handleRunPipeline(currentImage, undefined, undefined, 'manual');
      }
    }, 350);
  };

  // Reset tuner params to default
  const handleResetTunerParams = () => {
    const preset = PRESET_TUNER_PARAMS[selectedColorPreset] || DEFAULT_TUNER_PARAMS;
    setTunerParams(preset);
    addToast('info', `Reset parameters to ${selectedColorPreset} defaults`);
    if (currentImage) {
      handleRunPipeline(currentImage, undefined, undefined, 'manual');
    }
  };

  // Select color preset in tuner
  const handleSelectColorPreset = (color: DetectedColor) => {
    setSelectedColorPreset(color);
    const preset = PRESET_TUNER_PARAMS[color];
    setTunerParams(preset);
    addToast('info', `Applied ${color} preset HSV thresholds`);

    // If active result has this color, re-run
    if (currentImage) {
      const shape = (result?.shape as DetectedShape) || 'Triangle';
      handleRunPipeline(currentImage, { color, shape }, undefined, 'manual');
    }
  };

  // Codebook cell click
  const handleSelectCodebookCombination = (color: DetectedColor, shape: DetectedShape) => {
    setSelectedColorPreset(color);
    setTunerParams(PRESET_TUNER_PARAMS[color]);
    setSelectedSampleId(null);

    const generated = generateCVStages(color, shape, 0.95, PRESET_TUNER_PARAMS[color]);
    setCurrentImage(generated.stages.original);
    if (useMockData) {
      setResult({
        color,
        shape,
        confidence: 0.95,
        instruction: generated.instruction,
        stages: generated.stages,
        shape_metrics: generated.metrics,
      });
      addToast('success', `Selected ${color} + ${shape} (${generated.instruction})`);
    } else {
      setResult(null);
      void handleRunPipeline(
        generated.stages.original,
        { color, shape },
        generated.stages.original,
        'auto'
      );
    }
  };

  // Toggle Mock mode / Live backend
  const handleToggleMockMode = () => {
    const nextMock = !useMockData;
    setUseMockData(nextMock);
    API_CONFIG.USE_MOCK_DATA = nextMock;
    setProcessingError(null);

    if (!nextMock) {
      checkBackendHealth().then((connected) => {
        setIsBackendConnected(connected);
        if (connected) {
          addToast('success', 'Connected to Python/Flask backend on http://localhost:5000');
        } else {
          addToast('error', 'Flask backend offline at http://localhost:5000. Live processing will show an error until it reconnects.');
        }
      });
    } else {
      addToast('info', 'Switched to Mock mode (browser vision pipeline)');
    }
  };

  const handleCheckBackend = async () => {
    const connected = await checkBackendHealth();
    setIsBackendConnected(connected);
    if (connected) {
      addToast('success', 'Backend reachable at http://localhost:5000');
    } else {
      addToast('error', 'Backend not reachable at http://localhost:5000');
    }
  };

  return (
    <>
    <div
      aria-hidden={showLanding}
      inert={showLanding}
      className={`min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F2A44] ${
        showLanding ? 'invisible pointer-events-none' : ''
      }`}
    >
      {/* Horizontal Sticky Top Navigation Bar */}
      <Navbar
        currentPage={currentPage}
        onSelectPage={setCurrentPage}
        isBackendConnected={isBackendConnected}
        useMockData={useMockData}
        onToggleMockMode={handleToggleMockMode}
        onCheckBackend={handleCheckBackend}
      />

      {processingError && (
        <div
          className="mx-auto mt-4 w-[min(96%,72rem)] rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 shadow-sm"
          role="alert"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold">Image could not be processed</p>
              <p className="mt-1">{processingError}</p>
              {!useMockData && (
                <p className="mt-1 text-xs">No mock result was substituted. Check the backend and retry.</p>
              )}
            </div>
            <button
              type="button"
              className="rounded px-2 py-1 font-medium hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
              onClick={() => setProcessingError(null)}
              aria-label="Dismiss processing error"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="w-full min-w-0 flex-1">
        {currentPage === 'scan' && (
          <ScanPage
            currentImage={currentImage}
            result={result}
            loading={loading}
            onSelectSample={handleSelectSample}
            onUploadImage={handleUploadImage}
            onOpenWebcam={() => setIsWebcamOpen(true)}
            onRunPipeline={(mode) =>
              handleRunPipeline(undefined, undefined, undefined, mode)
            }
            samples={samples}
            selectedSampleId={selectedSampleId}
          />
        )}

        {currentPage === 'pipeline' && (
          <PipelinePage stages={result?.stages || null} loading={loading} />
        )}

        {currentPage === 'tuner' && (
          <TunerPage
            params={tunerParams}
            onChangeParams={handleChangeTunerParams}
            onResetParams={handleResetTunerParams}
            onSelectColorPreset={handleSelectColorPreset}
            selectedColorPreset={selectedColorPreset}
            stages={result?.stages || null}
            loading={loading}
          />
        )}

        {currentPage === 'codebook' && (
          <CodebookPage
            currentResult={result}
            onSelectCombination={handleSelectCodebookCombination}
          />
        )}

        {currentPage === 'evaluation' && <EvaluationPage />}

        {currentPage === 'about' && <AboutPage />}
      </main>

      {/* Webcam Capture Modal */}
      <WebcamModal
        isOpen={isWebcamOpen}
        onClose={() => setIsWebcamOpen(false)}
        onCapture={handleWebcamCapture}
      />

      {/* Toast Notification Stack */}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </div>
    {showLanding && <LandingPage appReady={workspaceReady} onComplete={finishLanding} />}
    </>
  );
}
