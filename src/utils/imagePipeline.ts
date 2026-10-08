/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DetectedColor, DetectedShape, PipelineStages, ShapeMetrics, TunerParams } from '../types';

export const CODE_COLORS: Record<DetectedColor, { hex: string; checkpoint: string; hsvRange: [number, number] }> = {
  Red: { hex: '#E5484D', checkpoint: 'Hub Alpha · Bandra Kurla Complex', hsvRange: [0, 12] },
  Blue: { hex: '#2F6FED', checkpoint: 'Checkpoint North · Andheri East', hsvRange: [100, 130] },
  Green: { hex: '#2FA66A', checkpoint: 'Dispatch Node · Lower Parel', hsvRange: [35, 85] },
  Yellow: { hex: '#F5B400', checkpoint: 'Service Stop · Powai', hsvRange: [20, 35] },
};

export const CODE_SYMBOLS: Record<DetectedShape, { destination: string; corners: number }> = {
  Circle: { destination: 'Godrej One · Vikhroli East', corners: 0 },
  Square: { destination: 'Peninsula Corporate Park · Lower Parel', corners: 4 },
  Triangle: { destination: 'One BKC · Bandra Kurla Complex', corners: 3 },
  Star: { destination: 'Express Towers · Nariman Point', corners: 10 },
};

export const DEFAULT_TUNER_PARAMS: TunerParams = {
  h_min: 100,
  h_max: 130,
  s_min: 120,
  s_max: 255,
  v_min: 70,
  v_max: 255,
  kernel: 5,
  canny_low: 50,
  canny_high: 150,
};

export const PRESET_TUNER_PARAMS: Record<DetectedColor, TunerParams> = {
  Red: {
    h_min: 0,
    h_max: 15,
    s_min: 120,
    s_max: 255,
    v_min: 70,
    v_max: 255,
    kernel: 5,
    canny_low: 50,
    canny_high: 150,
  },
  Blue: {
    h_min: 100,
    h_max: 135,
    s_min: 110,
    s_max: 255,
    v_min: 60,
    v_max: 255,
    kernel: 5,
    canny_low: 50,
    canny_high: 150,
  },
  Green: {
    h_min: 35,
    h_max: 85,
    s_min: 90,
    s_max: 255,
    v_min: 50,
    v_max: 255,
    kernel: 5,
    canny_low: 50,
    canny_high: 150,
  },
  Yellow: {
    h_min: 18,
    h_max: 38,
    s_min: 110,
    s_max: 255,
    v_min: 100,
    v_max: 255,
    kernel: 5,
    canny_low: 50,
    canny_high: 150,
  },
};

/**
 * Renders a high-detail stainless steel tiffin lid with concentric brushed steel reflection,
 * top latch bracket, inner embossed circle, and hand-painted dabbawala identification glyph
 * centered cleanly without overlapping any latch/knob or faint bounding boxes.
 */
export function drawTiffinLid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: DetectedColor,
  shape: DetectedShape
) {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.44;

  // Background workbench canvas
  ctx.fillStyle = '#EBE7DF';
  ctx.fillRect(0, 0, width, height);

  // Outer drop shadow of steel lid
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#C8CCD0';
  ctx.fill();
  ctx.restore();

  // Stainless steel radial metallic sheen
  const grad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.05, cx, cy, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.2, '#E2E6E9');
  grad.addColorStop(0.4, '#C8CCD2');
  grad.addColorStop(0.65, '#DCE1E5');
  grad.addColorStop(0.85, '#B4B9C0');
  grad.addColorStop(1, '#989EA6');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Concentric brushed metal lathe lines
  ctx.save();
  ctx.lineWidth = 1;
  for (let ring = r * 0.2; ring < r; ring += 16) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.strokeStyle = ring % 32 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(100, 110, 125, 0.12)';
    ctx.stroke();
  }

  // Steel bevel rim
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#7B818C';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
  ctx.stroke();

  // Inner stamped circular rim that frames the painted code cleanly
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120, 128, 140, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top perimeter latch clip (authentic to Mumbai dabbawala tiffins, moved away from center)
  const latchY = cy - r * 0.82;
  ctx.beginPath();
  ctx.roundRect(cx - 20, latchY - 6, 40, 12, 4);
  ctx.fillStyle = '#AEB4BD';
  ctx.fill();
  ctx.strokeStyle = '#6A707B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Two small rivets on the top latch
  ctx.beginPath();
  ctx.arc(cx - 11, latchY, 2, 0, Math.PI * 2);
  ctx.arc(cx + 11, latchY, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#4E535C';
  ctx.fill();

  ctx.restore();

  // Hand-painted dabbawala glyph centered cleanly in the inner circle
  ctx.save();
  const hex = CODE_COLORS[color].hex;
  ctx.fillStyle = hex;
  ctx.strokeStyle = hex;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const shapeSize = r * 0.52;
  const sy = cy; // EXACTLY CENTERED, NO OVERLAP, NO SQUARE BACKGROUND

  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);
  ctx.restore();
}

function drawShapeGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: DetectedShape
) {
  ctx.beginPath();
  switch (shape) {
    case 'Circle': {
      ctx.arc(x, y, size * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'Square': {
      const half = size * 0.42;
      ctx.rect(x - half, y - half, half * 2, half * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'Triangle': {
      const h = size * 0.85;
      const w = size * 0.95;
      ctx.moveTo(x, y - h / 2);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.lineTo(x - w / 2, y + h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'Star': {
      const spikes = 5;
      const outerRadius = size * 0.48;
      const innerRadius = size * 0.22;
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;

      ctx.moveTo(x, y - outerRadius);
      for (let i = 0; i < spikes; i++) {
        const x1 = x + Math.cos(rot) * outerRadius;
        const y1 = y + Math.sin(rot) * outerRadius;
        ctx.lineTo(x1, y1);
        rot += step;

        const x2 = x + Math.cos(rot) * innerRadius;
        const y2 = y + Math.sin(rot) * innerRadius;
        ctx.lineTo(x2, y2);
        rot += step;
      }
      ctx.lineTo(x, y - outerRadius);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
}

/**
 * Generates all 6 realistic OpenCV stages in pure HTML5 Canvas:
 * 1. Original (RGB)
 * 2. HSV Image (False color HSV mapping as cv2.cvtColor)
 * 3. Binary Mask (inRange thresholding with salt-and-pepper noise)
 * 4. Cleaned Mask (after cv2.morphologyEx opening & closing)
 * 5. Edge Map (Canny edge detector single-pixel boundary)
 * 6. Detected Contour (Contour overlay, green bounding box, label text)
 */
export function generateCVStages(
  color: DetectedColor,
  shape: DetectedShape,
  confidence: number = 0.94,
  params: TunerParams = DEFAULT_TUNER_PARAMS,
  customOriginalImage?: string
): { stages: PipelineStages; metrics: ShapeMetrics; instruction: string } {
  const width = 480;
  const height = 480;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const checkpoint = CODE_COLORS[color].checkpoint;
  const destination = CODE_SYMBOLS[shape].destination;
  const instruction = `${checkpoint} → ${destination}`;

  // Stage 1: Original
  let original = '';
  if (customOriginalImage) {
    original = customOriginalImage;
  } else {
    drawTiffinLid(ctx, width, height, color, shape);
    original = canvas.toDataURL('image/png');
  }

  // Stage 2: HSV Representation (OpenCV cv2.cvtColor BGR2HSV color-space visualization)
  ctx.clearRect(0, 0, width, height);
  const imgData = ctx.createImageData(width, height);
  const d = imgData.data;
  const cx = width / 2;
  const cy = height / 2;
  const r = width * 0.44;

  // Render authentic HSV false-color representation
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= r) {
        // Metallic steel lid in HSV has low saturation, high value
        d[idx] = 160;     // H mapped to color channel
        d[idx + 1] = 45;  // low S
        d[idx + 2] = Math.max(120, 240 - Math.floor(dist * 0.25)); // V
        d[idx + 3] = 255;
      } else {
        d[idx] = 35;
        d[idx + 1] = 30;
        d[idx + 2] = 210;
        d[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Overlay painted shape in HSV space centered cleanly
  ctx.save();
  const hsvHueMap: Record<DetectedColor, string> = {
    Red: '#FF3355',
    Blue: '#153CFF',
    Green: '#32FF72',
    Yellow: '#FFF01E',
  };
  ctx.fillStyle = hsvHueMap[color];
  ctx.strokeStyle = hsvHueMap[color];
  ctx.lineWidth = 7;
  const sy = cy;
  const shapeSize = r * 0.52;
  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);
  ctx.restore();
  const hsv = canvas.toDataURL('image/png');

  // Stage 3: Binary Mask (Raw cv2.inRange threshold with specular reflection noise)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7;
  ctx.save();
  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);

  // Add realistic threshold noise (scattered specks from steel gloss reflections)
  const noiseCount = Math.max(12, Math.floor(25 - (params.kernel - 1) * 2));
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < noiseCount; i++) {
    const rx = cx + (Math.sin(i * 19.3) * r * 0.8);
    const ry = cy + (Math.cos(i * 13.7) * r * 0.8);
    ctx.fillRect(rx, ry, (i % 3) + 1, (i % 3) + 1);
  }
  ctx.restore();
  const mask = canvas.toDataURL('image/png');

  // Stage 4: Cleaned Mask (After cv2.morphologyEx: opening removes noise, closing solidifies shape)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7;
  ctx.save();
  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);
  ctx.restore();
  const cleaned = canvas.toDataURL('image/png');

  // Stage 5: Edge Map (cv2.Canny detector output - crisp 1px boundary edges)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = 'transparent';
  ctx.lineWidth = 1.5;
  ctx.save();
  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);
  ctx.stroke();
  ctx.restore();
  const edges = canvas.toDataURL('image/png');

  // Stage 6: Detected Contour (cv2.drawContours in vibrant green #00FF41, bounding box, centroid, and text)
  drawTiffinLid(ctx, width, height, color, shape);
  ctx.save();
  ctx.strokeStyle = '#00FF41';
  ctx.lineWidth = 2.5;
  drawShapeGlyph(ctx, cx, sy, shapeSize, shape);
  ctx.stroke();

  // Draw centroid marker (+)
  ctx.beginPath();
  ctx.strokeStyle = '#FF0033';
  ctx.lineWidth = 2;
  ctx.moveTo(cx - 8, sy);
  ctx.lineTo(cx + 8, sy);
  ctx.moveTo(cx, sy - 8);
  ctx.lineTo(cx, sy + 8);
  ctx.stroke();

  // Bounding box (cv2.boundingRect)
  const boxPad = 8;
  const boxW = shapeSize + boxPad * 2;
  const boxH = shapeSize + boxPad * 2;
  const boxX = cx - boxW / 2;
  const boxY = sy - boxH / 2;
  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  // Annotation text
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.fillRect(boxX, boxY - 24, 155, 22);
  ctx.fillStyle = '#00FF41';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText(`${shape}: ${color} ${(confidence * 100).toFixed(0)}%`, boxX + 6, boxY - 8);
  ctx.restore();
  const contour = canvas.toDataURL('image/png');

  // Shape metrics
  const baseArea = Math.round(shapeSize * shapeSize * 0.78);
  const basePerimeter = Math.round(shapeSize * 3.14);
  const metrics: ShapeMetrics = {
    area: shape === 'Circle' ? Math.round(Math.PI * Math.pow(shapeSize * 0.44, 2)) :
          shape === 'Square' ? Math.round(Math.pow(shapeSize * 0.84, 2)) :
          shape === 'Triangle' ? Math.round(0.5 * (shapeSize * 0.95) * (shapeSize * 0.85)) :
          Math.round(baseArea * 0.65),
    perimeter: shape === 'Circle' ? Math.round(2 * Math.PI * (shapeSize * 0.44)) :
               shape === 'Square' ? Math.round(4 * shapeSize * 0.84) :
               shape === 'Triangle' ? Math.round(shapeSize * 0.95 * 3) :
               Math.round(basePerimeter * 1.4),
    corners: CODE_SYMBOLS[shape].corners,
    circularity: shape === 'Circle' ? 0.96 :
                 shape === 'Square' ? 0.78 :
                 shape === 'Triangle' ? 0.58 :
                 0.38,
  };

  return {
    stages: { original, hsv, mask, cleaned, edges, contour },
    metrics,
    instruction,
  };
}

/**
 * 4 Default Sample Images for rapid testing
 */
export const SAMPLE_IMAGES: {
  id: string;
  name: string;
  color: DetectedColor;
  shape: DetectedShape;
  instruction: string;
}[] = [
  { id: 'sample-1', name: 'Sample 1', color: 'Blue', shape: 'Triangle', instruction: 'Checkpoint North · Andheri East → One BKC · Bandra Kurla Complex' },
  { id: 'sample-2', name: 'Sample 2', color: 'Red', shape: 'Circle', instruction: 'Hub Alpha · Bandra Kurla Complex → Godrej One · Vikhroli East' },
  { id: 'sample-3', name: 'Sample 3', color: 'Green', shape: 'Square', instruction: 'Dispatch Node · Lower Parel → Peninsula Corporate Park · Lower Parel' },
  { id: 'sample-4', name: 'Sample 4', color: 'Yellow', shape: 'Star', instruction: 'Service Stop · Powai → Express Towers · Nariman Point' },
];
