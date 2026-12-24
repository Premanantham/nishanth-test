import { createWorker } from 'tesseract.js';

/**
 * Runs local Tesseract.js OCR on an image Blob, File, or Canvas.
 * Emits progress updates: { status: string, progress: number (0..1) }.
 */
export async function runLocalTesseractOcr(imageSource, onProgress = () => {}) {
  onProgress({ status: 'Initializing Tesseract OCR engine…', progress: 0.08 });
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m && typeof m.progress === 'number') {
        const label =
          m.status === 'loading tesseract core'
            ? 'Loading OCR core…'
            : m.status === 'loading language traineddata'
            ? 'Loading handwriting & text dictionary…'
            : m.status === 'initializing api'
            ? 'Preparing recognition engine…'
            : m.status === 'recognizing text'
            ? 'Reading recipe text from card…'
            : m.status || 'Processing…';
        onProgress({ status: label, progress: Math.max(0.08, Math.min(0.98, m.progress)) });
      }
    },
  });

  try {
    const result = await worker.recognize(imageSource);
    const text = (result?.data?.text || '').trim();
    const confidence =
      typeof result?.data?.confidence === 'number'
        ? Math.round(result.data.confidence * 10) / 10
        : null;
    onProgress({ status: 'OCR complete — extracting recipe fields…', progress: 1 });
    return { text, confidence, engine: 'tesseract.js' };
  } finally {
    await worker.terminate();
  }
}
