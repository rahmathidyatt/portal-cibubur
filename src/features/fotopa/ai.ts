/**
 * Model AI yang berjalan di browser (gratis, foto tidak dikirim ke server):
 * - MODNet (transformers.js) untuk memisahkan orang dari latar (alpha matte).
 * - MediaPipe Face Detector untuk menebak posisi dagu.
 * Pustaka dimuat dari CDN saat pertama dipakai, lalu disimpan cache oleh browser.
 */
import type { FaceBox } from './placement';

const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm';
const VISION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/+esm';
const VISION_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

let segmenter: Promise<{ model: Any; processor: Any; RawImage: Any }> | null = null;
let faceDetector: Promise<Any> | null = null;

function loadSegmenter() {
  if (!segmenter) {
    segmenter = (async () => {
      const t: Any = await import(/* @vite-ignore */ TRANSFORMERS_URL);
      t.env.allowLocalModels = false;
      const model = await t.AutoModel.from_pretrained('Xenova/modnet', { dtype: 'fp32' });
      const processor = await t.AutoProcessor.from_pretrained('Xenova/modnet');
      return { model, processor, RawImage: t.RawImage };
    })();
    segmenter.catch(() => {
      segmenter = null; // boleh dicoba lagi
    });
  }
  return segmenter;
}

function loadFaceDetector() {
  if (!faceDetector) {
    faceDetector = (async () => {
      const v: Any = await import(/* @vite-ignore */ VISION_URL);
      const files = await v.FilesetResolver.forVisionTasks(VISION_WASM);
      return v.FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: FACE_MODEL },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5
      });
    })();
    faceDetector.catch(() => {
      faceDetector = null;
    });
  }
  return faceDetector;
}

/** Siapkan kedua model (dipanggil sekali sebelum memproses). */
export async function prepareModels(): Promise<void> {
  await Promise.all([loadSegmenter(), loadFaceDetector().catch(() => null)]);
}

/** Mask alpha (0–255) seukuran kanvas, 255 = orang. */
export async function segmentPerson(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const { model, processor, RawImage } = await loadSegmenter();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png')
  );
  const url = URL.createObjectURL(blob);
  try {
    const image = await RawImage.fromURL(url);
    const { pixel_values } = await processor(image);
    const { output } = await model({ input: pixel_values });
    const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(canvas.width, canvas.height);
    return new Uint8Array(mask.data);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Kotak wajah terbesar (piksel kanvas) atau null bila tidak ada / detektor gagal dimuat. */
export async function detectFace(canvas: HTMLCanvasElement): Promise<FaceBox | null> {
  let detector: Any;
  try {
    detector = await loadFaceDetector();
  } catch {
    return null;
  }
  // Deteksi pada salinan kecil supaya cepat, lalu dikembalikan ke skala asli.
  const k = Math.min(1, 1024 / Math.max(canvas.width, canvas.height));
  const small = document.createElement('canvas');
  small.width = Math.round(canvas.width * k);
  small.height = Math.round(canvas.height * k);
  small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
  const result = detector.detect(small);
  const list: Any[] = result?.detections ?? [];
  let best: FaceBox | null = null;
  for (const d of list) {
    const b = d.boundingBox;
    if (!b) continue;
    const box = { x: b.originX / k, y: b.originY / k, width: b.width / k, height: b.height / k };
    if (!best || box.width * box.height > best.width * best.height) best = box;
  }
  return best;
}
