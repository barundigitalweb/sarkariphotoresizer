import { createPdfFromJpeg } from './pdf-generator';

export type ResizerMode = 'photo' | 'signature' | 'document' | 'thumb';

export interface ProcessImageOptions {
  file: File;
  targetWidth: number;
  targetHeight: number;
  minKb: number;
  maxKb: number;
  mode: ResizerMode;
  addDop?: boolean;
  candidateName?: string;
  photoDate?: string;
  cleanSignatureBackground?: boolean;
  rotation?: number; // 0, 90, 180, 270
  zoom?: number; // 0.5 to 2.5
  panX?: number; // horizontal offset in px
  panY?: number; // vertical offset in px
}

export interface ProcessImageResult {
  blob: Blob;
  dataUrl: string; // Downloadable URL (JPEG or PDF)
  previewUrl: string; // Always an image/jpeg URL safe for <img> preview
  width: number;
  height: number;
  sizeBytes: number;
  sizeKb: number;
  isValid: boolean;
  format: string;
}

/**
 * Loads a File into an HTMLImageElement asynchronously
 */
export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image file. Please try a standard JPG/PNG image.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file from your device.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Clean signature/thumb/scan using block-based adaptive thresholding.
 * Eliminates smartphone shadows, yellow/grey paper tint, and boosts faint blue/black ink
 * to crisp dark ink on 100% pure white paper.
 */
function applySignatureAdaptiveThreshold(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Block size for background estimation (around 1/6th of smallest dimension)
  const blockSize = Math.max(16, Math.min(64, Math.round(Math.min(width, height) / 6)));
  const blocksX = Math.ceil(width / blockSize);
  const blocksY = Math.ceil(height / blockSize);

  const blockAvg = new Float32Array(blocksX * blocksY);
  const blockCount = new Int32Array(blocksX * blocksY);

  for (let y = 0; y < height; y++) {
    const by = Math.floor(y / blockSize);
    for (let x = 0; x < width; x++) {
      const bx = Math.floor(x / blockSize);
      const bIdx = by * blocksX + bx;
      const i = (y * width + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      blockAvg[bIdx] += lum;
      blockCount[bIdx]++;
    }
  }

  for (let b = 0; b < blockAvg.length; b++) {
    blockAvg[b] = blockCount[b] > 0 ? blockAvg[b] / blockCount[b] : 240;
  }

  for (let y = 0; y < height; y++) {
    const by = Math.min(blocksY - 1, Math.floor(y / blockSize));
    for (let x = 0; x < width; x++) {
      const bx = Math.min(blocksX - 1, Math.floor(x / blockSize));
      const localBg = blockAvg[by * blocksX + bx];
      const i = (y * width + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

      if (lum < localBg - 15 && lum < 210) {
        const factor = Math.max(0, Math.min(1, lum / Math.max(1, localBg - 15)));
        data[i] = Math.round(factor * 25);
        data[i + 1] = Math.round(factor * 25);
        data[i + 2] = Math.round(factor * 30);
      } else {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Draws Name & Date of Photo (DOP) on an official solid white footer banner.
 */
function drawDopFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  footerHeight: number,
  name?: string,
  dop?: string
) {
  if (!name && !dop) return;

  const footerY = height - footerHeight;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, footerY, width, footerHeight);

  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = Math.max(1, Math.round(width / 350));
  ctx.beginPath();
  ctx.moveTo(0, footerY);
  ctx.lineTo(width, footerY);
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontSize = Math.max(11, Math.round(footerHeight * 0.32));
  ctx.font = `bold ${fontSize}px Inter, Arial, sans-serif`;

  if (name && dop) {
    const lineSpacing = footerHeight * 0.26;
    ctx.fillText(name.toUpperCase().trim(), width / 2, footerY + lineSpacing);
    ctx.font = `600 ${Math.round(fontSize * 0.88)}px Inter, Arial, sans-serif`;
    ctx.fillText(`DOP: ${dop.trim()}`, width / 2, footerY + lineSpacing + fontSize + 4);
  } else if (name) {
    ctx.fillText(name.toUpperCase().trim(), width / 2, footerY + footerHeight / 2);
  } else if (dop) {
    ctx.fillText(`DOP: ${dop.trim()}`, width / 2, footerY + footerHeight / 2);
  }
}

/**
 * Appends standard JPEG COM (Comment) segments to reach target minimum size.
 */
function padJpegToTargetBytes(bytes: Uint8Array<ArrayBuffer>, targetBytes: number): Uint8Array<ArrayBuffer> {
  if (bytes.length >= targetBytes || bytes.length < 4) return bytes;
  if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) return bytes;

  let remaining = targetBytes - bytes.length;
  const segments: Uint8Array[] = [bytes.subarray(0, 2)];

  while (remaining >= 4) {
    const chunkLen = Math.min(remaining - 4, 65533);
    const segLen = chunkLen + 2;
    const header = new Uint8Array([0xFF, 0xFE, (segLen >> 8) & 0xFF, segLen & 0xFF]);
    const payload = new Uint8Array(chunkLen);
    payload.fill(0x20);
    segments.push(header, payload);
    remaining -= 4 + chunkLen;
  }

  segments.push(bytes.subarray(2));

  const totalLength = segments.reduce((sum, seg) => sum + seg.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const seg of segments) {
    result.set(seg, offset);
    offset += seg.length;
  }
  return result;
}

function encodeCanvasToJpeg(canvasEl: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve) => {
    canvasEl.toBlob(
      (b) => resolve(b || new Blob([], { type: 'image/jpeg' })),
      'image/jpeg',
      quality
    );
  });
}

async function binarySearchJpegBlob(
  canvasEl: HTMLCanvasElement,
  minBytes: number,
  maxBytes: number,
  idealBytes: number
): Promise<Blob | null> {
  let lowQuality = 0.08;
  let highQuality = 0.98;
  let bestBlob: Blob | null = null;

  for (let i = 0; i < 8; i++) {
    const midQuality = (lowQuality + highQuality) / 2;
    const blob = await encodeCanvasToJpeg(canvasEl, midQuality);

    if (blob.size >= minBytes && blob.size <= maxBytes) {
      bestBlob = blob;
      if (Math.abs(blob.size - idealBytes) < 2048) break;
      if (blob.size < idealBytes) {
        lowQuality = midQuality;
      } else {
        highQuality = midQuality;
      }
    } else if (blob.size > maxBytes) {
      highQuality = midQuality;
    } else {
      lowQuality = midQuality;
    }
  }

  return bestBlob;
}

/**
 * Main Image Processing & Target KB Binary Search Compressor
 */
export async function processImage(options: ProcessImageOptions): Promise<ProcessImageResult> {
  const {
    file,
    targetWidth,
    targetHeight,
    minKb,
    maxKb,
    mode,
    addDop,
    candidateName,
    photoDate,
    cleanSignatureBackground,
    rotation = 0,
    zoom = 1.0,
    panX = 0,
    panY = 0
  } = options;

  const img = await loadImageFromFile(file);

  // Guard bounds cleanly so empty inputs or swapped min/max never break canvas or sizing
  const safeMinKb = Math.max(1, Math.min(Number(minKb) || 1, Number(maxKb) || 50));
  const safeMaxKb = Math.max(safeMinKb, Number(maxKb) || safeMinKb);

  let outWidth = Math.max(50, Math.min(3000, Math.round(Number(targetWidth) || 350)));
  let outHeight = Math.max(50, Math.min(3000, Math.round(Number(targetHeight) || 450)));

  // Compute rotated source orientation
  const isSideways = rotation === 90 || rotation === 270;
  const effectiveWidth = isSideways ? img.naturalHeight : img.naturalWidth;
  const effectiveHeight = isSideways ? img.naturalWidth : img.naturalHeight;

  // For uploaded landscape certificates/documents, adapt portrait page to landscape automatically
  if (mode === 'document' && effectiveWidth > effectiveHeight && outWidth < outHeight) {
    [outWidth, outHeight] = [outHeight, outWidth];
  }

  let canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not initialize canvas context.');

  // Fill with pure white (prevents black background bug from transparent PNGs)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outWidth, outHeight);

  const footerHeight = mode === 'photo' && addDop ? Math.round(outHeight * 0.18) : 0;
  const visiblePhotoHeight = outHeight - footerHeight;

  // Passport photos fill the frame edge-to-edge (cover); documents, signatures & thumbs fit fully inside (contain)
  // so important certificate text, marks, seals, and outer signature strokes are never silently cut off.
  const baseScale =
    mode === 'photo'
      ? Math.max(outWidth / effectiveWidth, visiblePhotoHeight / effectiveHeight)
      : Math.min(outWidth / effectiveWidth, visiblePhotoHeight / effectiveHeight);

  const currentZoom = Math.max(0.5, Math.min(3.0, zoom));
  const finalScale = baseScale * currentZoom;

  const scaledDrawWidth = img.naturalWidth * finalScale;
  const scaledDrawHeight = img.naturalHeight * finalScale;

  const centerX = outWidth / 2 + panX;
  const centerY = visiblePhotoHeight / 2 + panY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, outWidth, visiblePhotoHeight);
  ctx.clip();

  ctx.translate(centerX, centerY);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  ctx.drawImage(img, -scaledDrawWidth / 2, -scaledDrawHeight / 2, scaledDrawWidth, scaledDrawHeight);
  ctx.restore();

  // Apply adaptive ink/paper enhancement in signature, thumb, or opted-in document mode
  if ((mode === 'signature' || mode === 'thumb' || mode === 'document') && cleanSignatureBackground) {
    applySignatureAdaptiveThreshold(ctx, outWidth, outHeight);
  }

  // Draw Name & Date of Photo (DOP) strip when enabled
  if (mode === 'photo' && addDop) {
    drawDopFooter(ctx, outWidth, outHeight, footerHeight, candidateName, photoDate);
  }

  // Reserve ~800 bytes in document mode so PDF container overhead stays strictly within [minKb, maxKb]
  const pdfOverhead = mode === 'document' ? 800 : 0;
  const minBytes = safeMinKb * 1024;
  const maxBytes = safeMaxKb * 1024;
  const effectiveMaxJpegBytes = Math.max(minBytes, maxBytes - pdfOverhead);
  const idealTargetBytes = Math.min(effectiveMaxJpegBytes, ((safeMinKb + safeMaxKb * 2) / 3) * 1024);

  let bestBlob = await binarySearchJpegBlob(canvas, minBytes, effectiveMaxJpegBytes, idealTargetBytes);

  if (!bestBlob) {
    bestBlob = await encodeCanvasToJpeg(canvas, 0.08);
  }

  // If even low quality exceeds effectiveMaxJpegBytes, gracefully downscale canvas dimensions
  // rather than returning a broken oversized file or unreadable 5% JPEG blocks
  for (let step = 0; step < 4 && bestBlob.size > effectiveMaxJpegBytes; step++) {
    const nextW = Math.max(180, Math.round(canvas.width * 0.84));
    const nextH = Math.max(180, Math.round(canvas.height * 0.84));
    if (nextW === canvas.width && nextH === canvas.height) break;

    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = nextW;
    scaledCanvas.height = nextH;
    const scaledCtx = scaledCanvas.getContext('2d');
    if (!scaledCtx) break;

    scaledCtx.fillStyle = '#FFFFFF';
    scaledCtx.fillRect(0, 0, nextW, nextH);
    scaledCtx.drawImage(canvas, 0, 0, nextW, nextH);

    canvas = scaledCanvas;
    outWidth = nextW;
    outHeight = nextH;

    const downscaledBest = await binarySearchJpegBlob(canvas, minBytes, effectiveMaxJpegBytes, idealTargetBytes);
    bestBlob = downscaledBest || (await encodeCanvasToJpeg(canvas, 0.08));
  }

  // Pad under-sized files with standard JPEG COM segments so strict minKB portals accept them
  if (bestBlob.size < minBytes) {
    const arrayBuffer = await bestBlob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const padded = padJpegToTargetBytes(bytes, Math.round(idealTargetBytes));
    bestBlob = new Blob([padded], { type: 'image/jpeg' });
  }

  const jpegPreviewUrl = URL.createObjectURL(bestBlob);

  // Wrap into PDF 1.4 in document mode while preserving the JPEG URL for <img> live preview
  if (mode === 'document') {
    const arrayBuffer = await bestBlob.arrayBuffer();
    const jpegBytes = new Uint8Array(arrayBuffer);
    const pdfBytes = createPdfFromJpeg(jpegBytes, outWidth, outHeight);
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const pdfSizeKb = Math.round((pdfBlob.size / 1024) * 10) / 10;
    const isPdfValid = pdfBlob.size >= minBytes && pdfBlob.size <= maxBytes;
    const pdfDataUrl = URL.createObjectURL(pdfBlob);

    return {
      blob: pdfBlob,
      dataUrl: pdfDataUrl,
      previewUrl: jpegPreviewUrl,
      width: outWidth,
      height: outHeight,
      sizeBytes: pdfBlob.size,
      sizeKb: pdfSizeKb,
      isValid: isPdfValid,
      format: 'application/pdf'
    };
  }

  const finalSizeKb = Math.round((bestBlob.size / 1024) * 10) / 10;
  const isValid = bestBlob.size >= minBytes && bestBlob.size <= maxBytes;

  return {
    blob: bestBlob,
    dataUrl: jpegPreviewUrl,
    previewUrl: jpegPreviewUrl,
    width: outWidth,
    height: outHeight,
    sizeBytes: bestBlob.size,
    sizeKb: finalSizeKb,
    isValid,
    format: 'image/jpeg'
  };
}
