/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, RefreshCw, AlertCircle } from 'lucide-react';

interface WebcamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string) => void;
}

export const WebcamModal: React.FC<WebcamModalProps> = ({ isOpen, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setError(null);
    setLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 640 },
          facingMode: 'environment',
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setLoading(false);
        };
      }
    } catch (err: unknown) {
      setLoading(false);
      const msg = err instanceof Error ? err.message : 'Camera access denied or unavailable';
      setError(msg);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleCapture = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Crop center square
    const sx = ((video.videoWidth || size) - size) / 2;
    const sy = ((video.videoHeight || size) - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);

    const dataUrl = canvas.toDataURL('image/png');
    onCapture(dataUrl);
    stopCamera();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2A44]/80 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Webcam capture"
    >
      <div
        className="relative max-h-[calc(100dvh-2rem)] max-w-md w-full overflow-y-auto bg-white rounded-2xl shadow-2xl border border-[#1F2A44]/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1F2A44]/10 bg-[#FAF7F2]">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#1F2A44]" />
            <h3 className="text-sm font-semibold text-[#1F2A44]">Live Tiffin Capture</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#1F2A44]/60 hover:text-[#1F2A44]"
            aria-label="Close webcam"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-slate-950 flex flex-col items-center">
          <div className="relative w-[min(18rem,75vw,45dvh)] aspect-square rounded-full overflow-hidden border-4 border-slate-700 shadow-inner bg-slate-900 flex items-center justify-center">
            {error ? (
              <div className="p-4 text-center text-xs text-rose-300 flex flex-col items-center gap-2">
                <AlertCircle className="w-6 h-6 text-rose-400" />
                <span>{error}</span>
                <button
                  onClick={startCamera}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${loading ? 'opacity-0' : 'opacity-100'}`}
                />
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                    Initializing camera...
                  </div>
                )}
                {/* Visual reticle overlay */}
                <div className="absolute inset-0 border border-white/20 rounded-full pointer-events-none" />
                <div className="absolute w-12 h-12 border border-dashed border-white/40 rounded-full pointer-events-none" />
              </>
            )}
          </div>
        </div>

        <div className="p-4 bg-[#FAF7F2] flex items-center justify-between gap-3 border-t border-[#1F2A44]/10">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#1F2A44]/70 hover:bg-[#1F2A44]/10 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCapture}
            disabled={!!error || loading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F2A44] text-white hover:bg-[#1F2A44]/90 disabled:opacity-50 text-xs font-medium transition-colors shadow-xs"
          >
            <Camera className="w-4 h-4" />
            Capture Photo
          </button>
        </div>
      </div>
    </div>
  );
};
