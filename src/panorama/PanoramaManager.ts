import * as THREE from 'three';

/**
 * Progressive 360° equirectangular panorama loader, LRU byte-capped cache,
 * and 16-strip GPU uploader for future Cycles offline renders (4096×2048 masters + 1024×512 previews).
 *
 * When offline Cycles panoramas are exported to `/public/assets/panoramas/`,
 * register them in the manifest below and the room viewer blends seamlessly into them.
 */
export interface PanoramaManifestEntry {
  key: string; // e.g. 'B-living-19-45'
  previewUrl: string;
  masterUrl: string;
  maskUrl?: string;
}

export const PANORAMA_MANIFEST: Readonly<Record<string, PanoramaManifestEntry>> = {
  // Populated automatically after running `pipeline/blender/render_panoramas.py`.
  // Empty in this repo because Blender is not installed in the current environment;
  // rooms render in genuine real-time 3D at the exact same manifest eye poses.
};

interface CachedEntry {
  key: string;
  texture: THREE.Texture;
  byteSize: number;
  lastUsed: number;
}

const MAX_CACHE_BYTES = 128 * 1024 * 1024; // 128 MiB GPU budget

export class PanoramaManager {
  private cache = new Map<string, CachedEntry>();
  private inFlight = new Map<string, AbortController>();
  private totalBytes = 0;

  hasEntry(key: string): boolean {
    return key in PANORAMA_MANIFEST;
  }

  getCached(key: string): THREE.Texture | null {
    const hit = this.cache.get(key);
    if (!hit) return null;
    hit.lastUsed = performance.now();
    return hit.texture;
  }

  /**
   * Load an image off-thread via ImageBitmap and upload it to a DataTexture/CanvasTexture
   * in 16 horizontal strips (one strip per animation frame) to prevent frame hitches during drag.
   */
  async loadInStrips(
    gl: THREE.WebGLRenderer,
    url: string,
    key: string,
    onProgress?: (fraction: number) => void,
    signal?: AbortSignal,
  ): Promise<THREE.Texture> {
    const cached = this.getCached(key);
    if (cached) return cached;

    this.inFlight.get(key)?.abort();
    const controller = new AbortController();
    this.inFlight.set(key, controller);
    if (signal) {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Failed to fetch panorama ${url}: ${res.status}`);
    const blob = await res.blob();
    const bitmap = await createImageBitmap(blob);

    const w = bitmap.width;
    const h = bitmap.height;
    const stripCount = 16;
    const stripH = Math.ceil(h / stripCount);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;

    for (let s = 0; s < stripCount; s++) {
      if (controller.signal.aborted) {
        bitmap.close();
        tex.dispose();
        throw new DOMException('Panorama upload aborted', 'AbortError');
      }
      const sy = s * stripH;
      const sh = Math.min(stripH, h - sy);
      ctx.drawImage(bitmap, 0, sy, w, sh, 0, sy, w, sh);
      tex.needsUpdate = true;
      // Ensure texture handle is initialized smoothly on WebGL renderer
      gl.initTexture(tex);
      onProgress?.((s + 1) / stripCount);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }

    bitmap.close();
    this.inFlight.delete(key);

    const byteSize = w * h * 4;
    this.evictIfNeeded(byteSize);
    this.cache.set(key, { key, texture: tex, byteSize, lastUsed: performance.now() });
    this.totalBytes += byteSize;
    return tex;
  }

  private evictIfNeeded(needed: number) {
    if (this.totalBytes + needed <= MAX_CACHE_BYTES) return;
    const sorted = Array.from(this.cache.values()).sort((a, b) => a.lastUsed - b.lastUsed);
    for (const entry of sorted) {
      if (this.totalBytes + needed <= MAX_CACHE_BYTES) break;
      entry.texture.dispose();
      this.cache.delete(entry.key);
      this.totalBytes -= entry.byteSize;
    }
  }

  dispose() {
    this.inFlight.forEach((c) => c.abort());
    this.inFlight.clear();
    this.cache.forEach((e) => e.texture.dispose());
    this.cache.clear();
    this.totalBytes = 0;
  }
}

export const panoramaManager = new PanoramaManager();
