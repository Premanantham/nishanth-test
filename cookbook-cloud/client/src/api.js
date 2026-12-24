import { handleStaticApi } from './utils/demoBackend.js';

export const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === 'true';

export function assetUrl(urlPath) {
  if (!urlPath) return null;
  if (/^(data:|blob:|https?:\/\/)/.test(urlPath)) return urlPath;
  if (IS_STATIC_DEMO && urlPath.startsWith('/uploads/')) {
    return `.${urlPath}`;
  }
  return urlPath;
}

export function shareUrl(token) {
  if (IS_STATIC_DEMO) {
    return `${window.location.origin}${window.location.pathname}#/share/${token}`;
  }
  return `${window.location.origin}/share/${token}`;
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, isFormData = false } = {}) {
  if (IS_STATIC_DEMO) {
    return handleStaticApi(path, { method, body, isFormData });
  }
  const opts = {
    method,
    credentials: 'include',
    headers: { ...headers },
  };
  if (body !== undefined) {
    if (isFormData) {
      opts.body = body;
    } else {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
  }
  const res = await fetch(path, opts);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const message = (data && typeof data === 'object' && data.error) || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (path) => apiRequest(path),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  del: (path) => apiRequest(path, { method: 'DELETE' }),
  upload: (path, formData) => apiRequest(path, { method: 'POST', body: formData, isFormData: true }),
};
