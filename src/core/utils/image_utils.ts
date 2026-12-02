/**
 * image_utils.ts
 * Shared image URL resolution and browser-side compression helpers.
 */

import { ImageSourcePropType, Platform } from 'react-native';

/** Backend base URL — matches BACKEND_BASE_URL in the Python config. */
const BACKEND_BASE = 'https://n-o-d-e-backent.onrender.com';

/** Active Cloudflare R2 media bucket host serving historical uploaded assets. */
const ACTIVE_MEDIA_BASE = 'https://nodemediafiles.crimchart.com';

const LEGACY_MEDIA_HOSTS = [
  'https://node.nexassearch.com',
  'http://node.nexassearch.com',
  'https://crown.nexassearch.com',
  'http://crown.nexassearch.com',
];

/** Bundled local category/welcome art matching the Flutter app's assets directory. */
const LOCAL_WELCOME_ASSETS: Record<string, ImageSourcePropType> = {
  '1.jpg': require('../../../assets/welcomeimages/1.jpg'),
  '1 (1).jpg': require('../../../assets/welcomeimages/1 (1).jpg'),
  '1 (2).jpg': require('../../../assets/welcomeimages/1 (2).jpg'),
  '1 (3).jpg': require('../../../assets/welcomeimages/1 (3).jpg'),
  '1 (4).jpg': require('../../../assets/welcomeimages/1 (4).jpg'),
  '1 (5).jpg': require('../../../assets/welcomeimages/1 (5).jpg'),
  '26ABTest_Computing_THUMBNAILS_300x300.png': require('../../../assets/welcomeimages/26ABTest_Computing_THUMBNAILS_300x300.png'),
  '26ABTest_Fashion_THUMBNAILS_300x300.png': require('../../../assets/welcomeimages/26ABTest_Fashion_THUMBNAILS_300x300.png'),
  '26ABTest_Jumia-Picks_THUMBNAILS_300x300.png': require('../../../assets/welcomeimages/26ABTest_Jumia-Picks_THUMBNAILS_300x300.png'),
  '26ABTest_Mens-Shoes_THUMBNAILS_300x300.png': require('../../../assets/welcomeimages/26ABTest_Mens-Shoes_THUMBNAILS_300x300.png'),
};

/** Fallback placeholder for broken or missing images. */
export const FALLBACK_IMAGE_URL =
  'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=800&auto=format&fit=crop&q=80';

function rewriteLegacyMediaUrl(trimmed: string): string {
  for (const legacyHost of LEGACY_MEDIA_HOSTS) {
    if (trimmed.startsWith(legacyHost)) {
      return `${ACTIVE_MEDIA_BASE}${trimmed.slice(legacyHost.length)}`;
    }
  }
  return trimmed;
}

/**
 * Converts any stored image URL/path into an absolute HTTP(S) URL that can be
 * passed directly to `<Image source={{ uri }}>` on both web and mobile.
 *
 * Rules:
 *  1. Null / empty / asset-relative paths  → FALLBACK_IMAGE_URL
 *  2. Legacy unreachable hosts             → remapped to ACTIVE_MEDIA_BASE
 *  3. Already absolute (http / https)      → returned as-is
 *  4. Starts with /static/                 → prefixed with BACKEND_BASE
 */
export function resolveImageUrl(url?: string | null): string {
  if (!url || url.trim() === '') return FALLBACK_IMAGE_URL;
  const trimmed = rewriteLegacyMediaUrl(url.trim().replace(/\\/g, '/'));
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('/static/')) return `${BACKEND_BASE}${trimmed}`;
  return FALLBACK_IMAGE_URL;
}

/**
 * Resolves any asset path (`assets/welcomeimages/...`) or remote URL into a
 * valid React Native `ImageSourcePropType` without replacing bundled category
 * assets with a remote placeholder.
 */
export function resolveImageSource(url?: string | null): ImageSourcePropType {
  if (!url || url.trim() === '') {
    return { uri: FALLBACK_IMAGE_URL };
  }
  const normalized = url.trim().replace(/\\/g, '/');
  if (
    normalized.startsWith('assets/welcomeimages/') ||
    normalized.startsWith('/assets/welcomeimages/')
  ) {
    const filename = normalized.split('/').pop() || '';
    if (filename && LOCAL_WELCOME_ASSETS[filename]) {
      return LOCAL_WELCOME_ASSETS[filename];
    }
    return LOCAL_WELCOME_ASSETS['1.jpg'];
  }
  return { uri: resolveImageUrl(normalized) };
}

/**
 * Compresses a File/Blob on the **web** platform using an offscreen Canvas.
 * - Scales the image down so its longest side is at most `maxDim` pixels.
 * - Re-encodes as JPEG at the given quality (0–1).
 * - Returns the original Blob unchanged on native platforms or on error.
 */
export async function compressImageWeb(
  blob: Blob,
  maxDim = 1200,
  quality = 0.78
): Promise<Blob> {
  if (Platform.OS !== 'web') return blob;
  try {
    const url = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = url;
    });
    URL.revokeObjectURL(url);

    let { naturalWidth: w, naturalHeight: h } = img;
    if (Math.max(w, h) > maxDim) {
      const scale = maxDim / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, w, h);

    return await new Promise<Blob>((res, rej) =>
      canvas.toBlob(
        (b) => (b ? res(b) : rej(new Error('Canvas toBlob failed'))),
        'image/jpeg',
        quality
      )
    );
  } catch (err) {
    console.warn('[compressImageWeb] Compression failed, using original:', err);
    return blob;
  }
}
