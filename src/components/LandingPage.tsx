/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Layers3, MapPin, ScanSearch, Shapes } from 'lucide-react';

interface LandingPageProps {
  appReady: boolean;
  onComplete: () => void;
}

const MINIMUM_INTRO_MS = 3600;

const features = [
  { icon: ScanSearch, label: 'Find lid colors', number: '01' },
  { icon: Shapes, label: 'Classify shapes', number: '02' },
  { icon: Layers3, label: 'Inspect each stage', number: '03' },
  { icon: MapPin, label: 'Decode the codebook', number: '04' },
];

export const LandingPage: React.FC<LandingPageProps> = ({ appReady, onComplete }) => {
  const [logoReady, setLogoReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTime = useRef(Date.now());

  useEffect(() => {
    let transitionTimer: number | undefined;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const minimumDuration = prefersReducedMotion ? 700 : MINIMUM_INTRO_MS;

    const progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - startTime.current;
      const timedProgress = Math.min(94, Math.floor((elapsed / minimumDuration) * 94));

      if (appReady && logoReady && elapsed >= minimumDuration) {
        setProgress(100);
        window.clearInterval(progressTimer);
        transitionTimer = window.setTimeout(onComplete, prefersReducedMotion ? 0 : 360);
        return;
      }

      setProgress(Math.min(96, timedProgress));
    }, 40);

    return () => {
      window.clearInterval(progressTimer);
      if (transitionTimer) window.clearTimeout(transitionTimer);
    };
  }, [appReady, logoReady, onComplete]);

  return (
    <main
      aria-label="DabbaDecode introduction"
      aria-busy={progress < 100}
      className="landing-screen"
    >
      <div className="landing-content">
        <div className="landing-hero">
          <img
            src="/logo.png"
            alt="DabbaDecode mascot carrying a tiffin"
            className="landing-logo"
            onLoad={() => setLogoReady(true)}
            onError={() => {
              console.error('Unable to load the DabbaDecode logo from /logo.png.');
              setLogoReady(true);
            }}
          />
          <div className="landing-copy">
            <p className="landing-eyebrow">A classical computer-vision project</p>
            <h1>Every tiffin mark tells a story.</h1>
            <p className="landing-description">
              Track, analyze, and decode color-and-shape markings with explainable image processing.
            </p>
          </div>
        </div>

        <section aria-label="What you can explore" className="landing-features">
          {features.map(({ icon: Icon, label, number }) => (
            <div className="landing-feature" key={number}>
              <span className="landing-feature-number">{number}</span>
              <Icon aria-hidden="true" className="landing-feature-icon" />
              <span>{label}</span>
            </div>
          ))}
        </section>

        <div
          className="landing-loader"
          role="progressbar"
          aria-label="Loading DabbaDecode"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="landing-loader-copy">
            <span>{progress === 100 ? 'Your decoder is ready' : 'Preparing your decoder'}</span>
            <span className="landing-loader-value">{progress}%</span>
          </div>
          <div className="landing-loader-track">
            <div className="landing-loader-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="landing-loader-caption">Loading your visual workspace</p>
        </div>
      </div>
    </main>
  );
};
