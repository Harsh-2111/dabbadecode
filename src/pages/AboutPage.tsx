/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      {/* Page Title */}
      <div className="mb-8 pb-4 border-b border-[#1F2A44]/10">
        <h1 className="text-2xl font-bold tracking-tight text-[#1F2A44]">
          About DabbaDecode
        </h1>
        <p className="text-xs text-[#1F2A44]/65 mt-1">
          Automated vision system for deciphering Mumbai dabbawala tiffin lid markings
        </p>
      </div>

      <div className="space-y-8">
        {/* Project Summary */}
        <section className="bg-white rounded-2xl p-6 sm:p-7 border border-[#1F2A44]/10 shadow-sm">
          <h2 className="text-base font-semibold text-[#1F2A44] mb-3">Project Summary</h2>
          <p className="text-sm text-[#1F2A44]/80 leading-relaxed">
            The Mumbai Dabbawalas operate a legendary, world-renowned logistics network delivering over
            200,000 homemade lunches daily with Six Sigma precision. Rather than modern digital barcoding,
            each steel tiffin container lid is painted with a distinct shorthand code combining vibrant
            colors and geometric shapes. DabbaDecode applies classical computer-vision algorithms to
            photograph a tiffin lid, segment the painted mark, classify the color and geometric symbol,
            and instantly translate the pair into a structured railway station and delivery building instruction.
          </p>
        </section>

        {/* Pipeline Explained in Plain Language */}
        <section className="bg-white rounded-2xl p-6 sm:p-7 border border-[#1F2A44]/10 shadow-sm">
          <h2 className="text-base font-semibold text-[#1F2A44] mb-4">
            The Vision Pipeline in Plain Language
          </h2>

          <div className="space-y-4 text-xs sm:text-sm text-[#1F2A44]/80 leading-relaxed">
            <div>
              <h3 className="font-semibold text-[#1F2A44] mb-1">1. Color Space Conversion (RGB to HSV)</h3>
              <p>
                Standard camera photographs capture red, green, and blue light (RGB), which varies heavily
                under indoor shadows or bright sunlight. The pipeline converts the image to the Hue-Saturation-Value
                (HSV) color space, which separates the pure color pigment (Hue) from lighting fluctuations and surface reflections.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[#1F2A44] mb-1">2. Color Thresholding (Binary Mask)</h3>
              <p>
                Calibrated lower and upper HSV thresholds isolate pixels corresponding to the four designated
                transit colors (Red, Blue, Green, or Yellow). Pixels within the range turn white (value 255),
                while the stainless steel background turns black (value 0).
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[#1F2A44] mb-1">3. Morphological Cleaning</h3>
              <p>
                Stainless steel reflects ambient glints and microscopic scratches, creating speckle noise in raw masks.
                The pipeline applies morphological opening (erosion followed by dilation) to discard isolated noise specks,
                and closing to seal internal voids in the painted strokes.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[#1F2A44] mb-1">4. Edge & Contour Extraction</h3>
              <p>
                A Canny edge detector determines the precise high-gradient perimeter of the glyph. OpenCV contour
                tracing (<code className="font-mono text-xs">cv2.findContours</code>) extracts the polygon perimeter,
                computes its centroid, and measures circularity and vertex count to distinguish between circles, squares,
                triangles, and stars.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[#1F2A44] mb-1">5. Codebook Translation</h3>
              <p>
                The classified color (Station A–D) and geometry (Building 1–4) are cross-referenced with the 16-entry
                dabbawala routing codebook to generate the final human-readable delivery dispatch ticket.
              </p>
            </div>
          </div>
        </section>

        {/* Team Credits */}
        <section className="bg-white rounded-2xl p-6 sm:p-7 border border-[#1F2A44]/10 shadow-sm">
          <h2 className="text-base font-semibold text-[#1F2A44] mb-4">Project Team</h2>

          <div className="space-y-2 text-sm text-[#1F2A44]">
            <div className="font-medium">Mannkumar Butani (E233)</div>
            <div className="font-medium">Nishtha Ghatiya (E239)</div>
            <div className="font-medium">Harsh Savalia (E246)</div>
            <div className="text-xs text-[#1F2A44]/70 pt-2 border-t border-[#1F2A44]/10">
              B.Tech CS B1, Image & Video Processing Mini Project
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
