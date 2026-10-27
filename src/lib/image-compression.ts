export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  mimeType?: "image/jpeg" | "image/png" | "image/webp";
  maxSizeBytes?: number;
}

/**
 * Format bytes to readable string (e.g., "350 KB", "1.2 MB").
 */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Compresses an image file in the browser before upload.
 * - Scales down oversized smartphone & DSLR photos (e.g. 4000x3000 -> 1600px)
 * - Compresses JPEG/WebP with high visual fidelity while reducing file size by 80–90%
 * - Safely handles transparency for PNGs or fills white background when converting to JPEG
 * - Automatically falls back to original file if compression is unsupported or fails
 */
export async function compressImage(
  file: File,
  options: CompressOptions = {}
): Promise<File> {
  if (typeof window === "undefined" || !file) {
    return file;
  }

  // Only compress raster images; skip SVGs and animated GIFs
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  const {
    maxWidth = 1600,
    maxHeight = 1600,
    quality = 0.85,
    mimeType = file.type === "image/png" ? "image/png" : "image/jpeg",
    maxSizeBytes = 2 * 1024 * 1024,
  } = options;

  try {
    const source = await loadImage(file);
    const origWidth = source.width;
    const origHeight = source.height;

    // Calculate proportional target dimensions
    let targetWidth = origWidth;
    let targetHeight = origHeight;

    if (targetWidth > maxWidth || targetHeight > maxHeight) {
      const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
      targetWidth = Math.max(1, Math.round(targetWidth * ratio));
      targetHeight = Math.max(1, Math.round(targetHeight * ratio));
    }

    // Render to canvas
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d", { alpha: mimeType === "image/png" });
    if (!ctx) return file;

    // White background for JPEG conversion (so transparent PNG doesn't become black)
    if (mimeType === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    ctx.drawImage(source.element, 0, 0, targetWidth, targetHeight);

    // Clean up ImageBitmap if used
    if ("close" in source.element && typeof (source.element as ImageBitmap).close === "function") {
      (source.element as ImageBitmap).close();
    }

    // Export to target format
    let currentQuality = quality;
    let blob = await canvasToBlob(canvas, mimeType, currentQuality);
    if (!blob) return file;

    // If result still exceeds maxSizeBytes, iterate with lower quality steps
    if (maxSizeBytes && blob.size > maxSizeBytes && mimeType !== "image/png") {
      for (const q of [0.72, 0.6, 0.45]) {
        if (blob.size <= maxSizeBytes) break;
        const smaller = await canvasToBlob(canvas, mimeType, q);
        if (smaller) blob = smaller;
      }
    }

    // If original was already smaller and same type & dimensions, keep original
    if (file.size <= blob.size && file.type === mimeType && targetWidth === origWidth && targetHeight === origHeight) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, "");
    const ext = mimeType === "image/jpeg" ? ".jpg" : mimeType === "image/webp" ? ".webp" : ".png";
    return new File([blob], `${baseName}${ext}`, {
      type: mimeType,
      lastModified: Date.now(),
    });
  } catch (err) {
    console.warn("Client-side image compression fell back to original file:", err);
    return file;
  }
}

interface LoadedSource {
  element: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
}

async function loadImage(file: File): Promise<LoadedSource> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { element: bmp, width: bmp.width, height: bmp.height };
    } catch {
      // Fall through to HTMLImageElement
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ element: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), mimeType, quality);
  });
}
