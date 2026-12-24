export const DEFAULT_IMAGE_SETTINGS = {
  grayscale: false,
  contrast: 100,    // 50 - 220
  brightness: 100,  // 60 - 150
  sharpen: 0,       // 0 - 100
  threshold: 0,     // 0 = off, 60 - 220 = binarize cutoff
  rotate: 0,        // 0, 90, 180, 270
  deskew: 0,        // -15 to +15 degrees
};

export const OCR_ENHANCE_PRESET = {
  grayscale: true,
  contrast: 155,
  brightness: 108,
  sharpen: 65,
  threshold: 0,
  rotate: 0,
  deskew: 0,
};

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load recipe image.'));
    img.src = src;
  });
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyUnsharpMask(imageData, strengthPercent) {
  if (!strengthPercent || strengthPercent <= 0) return;
  const amount = (strengthPercent / 100) * 1.1;
  const { width, height, data } = imageData;
  const copy = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const neighbors =
          copy[((y - 1) * width + x) * 4 + c] +
          copy[((y + 1) * width + x) * 4 + c] +
          copy[(y * width + (x - 1)) * 4 + c] +
          copy[(y * width + (x + 1)) * 4 + c];
        const sharpened = center + amount * (center - neighbors / 4);
        data[idx + c] = clampByte(sharpened);
      }
    }
  }
}

/**
 * Renders the source image onto a target canvas with real rotation, deskew,
 * brightness, contrast, grayscale, sharpen convolution, and optional binarization.
 */
export function renderProcessedCanvas(canvas, img, settings = DEFAULT_IMAGE_SETTINGS, maxDim = 1600) {
  const s = { ...DEFAULT_IMAGE_SETTINGS, ...settings };
  const totalDeg = (s.rotate + s.deskew) % 360;
  const rad = (totalDeg * Math.PI) / 180;

  // Scale down ultra-huge camera photos to keep Canvas + OCR fast & crisp
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const srcW = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const srcH = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const outW = Math.max(1, Math.round(srcW * absCos + srcH * absSin));
  const outH = Math.max(1, Math.round(srcW * absSin + srcH * absCos));

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Clean paper background behind rotated/deskewed corners
  ctx.fillStyle = s.grayscale || s.threshold > 0 ? '#ffffff' : '#faf6ee';
  ctx.fillRect(0, 0, outW, outH);

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, outW, outH);
  const d = imgData.data;

  const brightOffset = ((s.brightness - 100) / 100) * 140;
  const contrastFactor = Math.pow(s.contrast / 100, 1.35);
  const useGray = s.grayscale || s.threshold > 0;
  const useThresh = s.threshold > 0;

  for (let i = 0; i < d.length; i += 4) {
    let r = (d[i] - 128) * contrastFactor + 128 + brightOffset;
    let g = (d[i + 1] - 128) * contrastFactor + 128 + brightOffset;
    let b = (d[i + 2] - 128) * contrastFactor + 128 + brightOffset;

    if (useGray) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (useThresh) {
        const bw = lum >= s.threshold ? 255 : 18;
        r = bw;
        g = bw;
        b = bw;
      } else {
        r = lum;
        g = lum;
        b = lum;
      }
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  if (s.sharpen > 0 && !useThresh) {
    applyUnsharpMask(imgData, s.sharpen);
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export processed image.'));
      },
      type,
      quality
    );
  });
}
