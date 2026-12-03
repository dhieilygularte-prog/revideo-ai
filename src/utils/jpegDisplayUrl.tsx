import React, { useEffect, useState } from 'react';

const JPEG_CACHE_NAME = 'aurora-generated-jpeg-v1';
const resolvedCacheUrlMap = new Map<string, string>();
let swRegistered = false;

export function registerJpegServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || swRegistered) {
    return;
  }
  swRegistered = true;
  navigator.serviceWorker.register('/sw.js').catch((err) => {
    console.warn('Registro do Service Worker de imagem JPEG ignorado:', err);
  });
}

function sanitizeJpegBaseName(raw?: string): string {
  const clean = (raw || 'imagem-gerada')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return clean || 'imagem-gerada';
}

function hashStringShort(str: string): string {
  let h = 2166136261;
  const sample =
    str.length > 512 ? `${str.slice(0, 256)}:${str.length}:${str.slice(-256)}` : str;
  for (let i = 0; i < sample.length; i++) {
    h ^= sample.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function convertSourceToJpegBlob(src: string): Promise<Blob | null> {
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
    const commaIdx = src.indexOf(',');
    if (commaIdx === -1) return null;
    const b64 = src.slice(commaIdx + 1).replace(/[\r\n\s]/g, '');
    const bytes = decodeBase64ToBytes(b64);
    return new Blob([bytes.buffer as ArrayBuffer], { type: 'image/jpeg' });
  }

  if (src.startsWith('data:image/')) {
    return await new Promise<Blob | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  if (src.startsWith('http://') || src.startsWith('https://')) {
    try {
      const resp = await fetch(src, { mode: 'cors' });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (blob.type === 'image/jpeg' || blob.type === 'image/jpg') {
        return blob;
      }
      const objUrl = URL.createObjectURL(blob);
      try {
        return await convertSourceToJpegBlob(objUrl);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function waitForActiveController(timeoutMs = 1200): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  registerJpegServiceWorker();
  if (navigator.serviceWorker.controller) return true;
  return await new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(Boolean(navigator.serviceWorker.controller)), timeoutMs);
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        window.clearTimeout(timer);
        done(true);
      },
      { once: true }
    );
  });
}

export async function resolveJpegDisplayUrl(
  rawUrl?: string | null,
  suggestedName?: string
): Promise<string> {
  if (!rawUrl || typeof window === 'undefined') return rawUrl || '';
  if (!('serviceWorker' in navigator) || !('caches' in window)) return rawUrl;
  if (rawUrl.startsWith(`${window.location.origin}/generated-jpeg/`)) return rawUrl;

  const baseSlug = sanitizeJpegBaseName(suggestedName);
  const shortHash = hashStringShort(rawUrl);
  const mapKey = `${baseSlug}:${shortHash}`;
  const cachedPath = resolvedCacheUrlMap.get(mapKey);
  if (cachedPath && navigator.serviceWorker.controller) {
    return cachedPath;
  }

  const hasController = await waitForActiveController();
  if (!hasController) return rawUrl;

  const blob = await convertSourceToJpegBlob(rawUrl);
  if (!blob) return rawUrl;

  const targetUrl = `${window.location.origin}/generated-jpeg/${baseSlug}-${shortHash}.jpg`;
  try {
    const cache = await caches.open(JPEG_CACHE_NAME);
    const response = new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Disposition': `inline; filename="${baseSlug}.jpg"`,
        'Cache-Control': 'public, max-age=31536000',
      },
    });
    await cache.put(targetUrl, response);
    resolvedCacheUrlMap.set(mapKey, targetUrl);
    return targetUrl;
  } catch {
    return rawUrl;
  }
}

export function useJpegDisplayUrl(rawUrl?: string | null, suggestedName?: string): string {
  const [displayUrl, setDisplayUrl] = useState<string>(rawUrl || '');

  useEffect(() => {
    let cancelled = false;
    if (!rawUrl) {
      setDisplayUrl('');
      return;
    }
    setDisplayUrl(rawUrl);
    resolveJpegDisplayUrl(rawUrl, suggestedName).then((resolved) => {
      if (!cancelled && resolved) {
        setDisplayUrl(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [rawUrl, suggestedName]);

  return displayUrl;
}

interface JpegSafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  filenameHint?: string;
}

export const JpegSafeImage: React.FC<JpegSafeImageProps> = ({
  src,
  filenameHint,
  ...rest
}) => {
  const safeUrl = useJpegDisplayUrl(src, filenameHint);
  if (!safeUrl) return null;
  return <img src={safeUrl} {...rest} />;
};
