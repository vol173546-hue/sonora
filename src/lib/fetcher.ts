'use client';

export class ApiClientError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* pas de corps */
  }
  if (!res.ok) {
    throw new ApiClientError(data?.error || `Erreur ${res.status}`, res.status, data?.code || 'error');
  }
  return data as T;
}

export const apiGet = <T,>(path: string): Promise<T> => request<T>(path);
export const apiPost = <T,>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiPatch = <T,>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiDelete = <T,>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, { method: 'DELETE', body: body !== undefined ? JSON.stringify(body) : undefined });
export const apiPostForm = <T,>(path: string, form: FormData): Promise<T> =>
  request<T>(path, { method: 'POST', body: form });

/** Upload avec barre de progression (XHR — fetch n'expose pas la progression d'envoi). */
export function uploadWithProgress<T = any>(path: string, form: FormData, onProgress?: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', path);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data: any = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* vide */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else reject(new ApiClientError(data?.error || `Erreur ${xhr.status}`, xhr.status, data?.code || 'error'));
    };
    xhr.onerror = () => reject(new ApiClientError('Erreur réseau pendant l’envoi.', 0, 'network'));
    xhr.send(form);
  });
}
