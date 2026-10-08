const COLOR_RANGES = [
  { ranges: [[0, 10], [170, 179]] },
  { ranges: [[95, 130]] },
  { ranges: [[40, 85]] },
  { ranges: [[18, 35]] },
] as const;

const IMAGE_SIZE = 256;
const MINIMUM_MARK_AREA = 0.025;
const MINIMUM_MARK_DIMENSION = 0.22;
const MAXIMUM_CENTER_OFFSET = 0.12;
const MINIMUM_SATURATION = 120;

function isProjectColor(
  hue: number,
  saturation: number,
  value: number,
  ranges: readonly (readonly [number, number])[]
): boolean {
  if (saturation < MINIMUM_SATURATION || value < 18) return false;
  return ranges.some(([minimum, maximum]) => hue >= minimum && hue <= maximum);
}

function hasCenteredMark(
  mask: Uint8Array,
  width: number,
  height: number
): boolean {
  const visited = new Uint8Array(mask.length);
  const queue = new Uint32Array(mask.length);

  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || visited[start]) continue;

    let head = 0;
    let tail = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let totalX = 0;
    let totalY = 0;
    visited[start] = 1;
    queue[tail++] = start;

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      totalX += x;
      totalY += y;

      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          if (offsetX === 0 && offsetY === 0) continue;
          const nextX = x + offsetX;
          const nextY = y + offsetY;
          if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
          const next = nextY * width + nextX;
          if (!mask[next] || visited[next]) continue;
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }

    if (
      tail / (width * height) >= MINIMUM_MARK_AREA &&
      (maxX - minX + 1) / width >= MINIMUM_MARK_DIMENSION &&
      (maxY - minY + 1) / height >= MINIMUM_MARK_DIMENSION &&
      Math.abs(totalX / tail - width / 2) / width <= MAXIMUM_CENTER_OFFSET &&
      Math.abs(totalY / tail - height / 2) / height <= MAXIMUM_CENTER_OFFSET
    ) {
      return true;
    }
  }
  return false;
}

function toOpenCvHsv(
  red: number,
  green: number,
  blue: number
): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const maximum = Math.max(r, g, b);
  const minimum = Math.min(r, g, b);
  const delta = maximum - minimum;
  let hue = 0;

  if (delta > 0) {
    if (maximum === r) hue = ((g - b) / delta) % 6;
    else if (maximum === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return [
    Math.round(hue / 2) % 180,
    maximum === 0 ? 0 : Math.round((delta / maximum) * 255),
    Math.round(maximum * 255),
  ];
}

function extractPixels(
  imageData: ImageData,
  width: number,
  height: number,
  ranges: readonly (readonly [number, number])[]
): Uint8Array {
  const mask = new Uint8Array(width * height);
  const { data } = imageData;

  for (let index = 0; index < mask.length; index += 1) {
    const pixel = index * 4;
    const [hue, saturation, value] = toOpenCvHsv(
      data[pixel],
      data[pixel + 1],
      data[pixel + 2]
    );
    if (isProjectColor(hue, saturation, value, ranges)) mask[index] = 1;
  }
  return mask;
}

export async function validateProjectImage(source: Blob | string): Promise<void> {
  let blob: Blob;
  if (typeof source === 'string') {
    const response = await fetch(source);
    if (!response.ok) throw new Error('The selected image could not be opened.');
    blob = await response.blob();
  } else {
    blob = source;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new Error('The selected file is not a readable image.');
  }

  try {
    const scale = Math.min(IMAGE_SIZE / Math.max(bitmap.width, bitmap.height), 1);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Image validation is unavailable in this browser.');
    context.drawImage(bitmap, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    const foundMark = COLOR_RANGES.some(({ ranges }) =>
      hasCenteredMark(extractPixels(pixels, width, height, ranges), width, height)
    );
    if (!foundMark) {
      throw new Error(
        'Image not recognized. Upload a clear, centered tiffin-lid photo with a red, blue, green, or yellow circle, square, triangle, or star.'
      );
    }
  } finally {
    bitmap.close();
  }
}
