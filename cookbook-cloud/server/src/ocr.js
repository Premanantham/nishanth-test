/**
 * Optional server-side Cloud Vision / OCR hook.
 * By default, CookbookCloud uses local Tesseract.js OCR right in the browser
 * (free, offline-friendly, zero API keys required).
 * If VISION_API_URL is configured in .env, this endpoint proxies the uploaded
 * image to the configured OCR provider expecting JSON { text, confidence }.
 */
export function getOcrStatus() {
  const cloudConfigured = Boolean(process.env.VISION_API_URL && process.env.VISION_API_URL.trim());
  return {
    defaultEngine: 'tesseract.js',
    cloudConfigured,
    cloudProvider: cloudConfigured ? new URL(process.env.VISION_API_URL).hostname : null,
  };
}

export async function runCloudOcr(imageBase64, mimeType = 'image/png') {
  const url = (process.env.VISION_API_URL || '').trim();
  if (!url) {
    const err = new Error(
      'Cloud Vision API is not configured. Set VISION_API_URL in .env or use the built-in Tesseract.js OCR engine.'
    );
    err.status = 501;
    throw err;
  }

  const headers = { 'Content-Type': 'application/json' };
  if (process.env.VISION_API_KEY) {
    headers.Authorization = `Bearer ${process.env.VISION_API_KEY}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ image: imageBase64, mimeType }),
  });

  if (!res.ok) {
    const err = new Error(`Cloud OCR provider returned status ${res.status}`);
    err.status = 502;
    throw err;
  }

  const data = await res.json();
  return {
    text: String(data.text || ''),
    confidence: typeof data.confidence === 'number' ? data.confidence : null,
    engine: 'cloud-vision',
  };
}
