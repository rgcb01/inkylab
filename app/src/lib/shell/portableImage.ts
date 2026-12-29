export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DATA_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 64;
const MAX_PIXELS = 16_000_000;
export const IMAGE_WIDTHS = ["25", "50", "75", "100"] as const;

/** Solo imágenes raster embebidas. No SVG, URL remota, file:// ni blob
    persistente. Los datos deben tener un prefijo de firma conocido. */
export function isPortableImage(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_DATA_LENGTH) return false;
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  return (
    value.startsWith("data:image/png;base64,iVBORw0KGgo") ||
    value.startsWith("data:image/jpeg;base64,/9j/") ||
    value.startsWith("data:image/webp;base64,UklGR")
  );
}

export function validImageWidth(value: unknown): string {
  return typeof value === "string" && /^(?:[1-9][0-9]|100)$/.test(value) ? value : "75";
}

/**
 * Recorte de una imagen (ADR-0041): cuánto se quita de cada lado, en % de
 * la imagen original (enteros). Se guarda como `data-ink-crop="t r b l"`;
 * lo que queda visible es al menos el 10 % de cada dimensión.
 */
export type ImageCrop = { top: number; right: number; bottom: number; left: number };
export const NO_CROP: ImageCrop = { top: 0, right: 0, bottom: 0, left: 0 };
const MAX_CROP = 90;

export function clampCrop(crop: ImageCrop): ImageCrop {
  const side = (v: number) => Math.max(0, Math.min(MAX_CROP, Math.round(Number(v) || 0)));
  const top = side(crop.top);
  const left = side(crop.left);
  const right = Math.min(side(crop.right), MAX_CROP - left);
  const bottom = Math.min(side(crop.bottom), MAX_CROP - top);
  return { top, right, bottom, left };
}

export function parseCrop(value: unknown): ImageCrop {
  if (typeof value !== "string") return NO_CROP;
  const parts = value.trim().split(/\s+/);
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,2}$/.test(p))) return NO_CROP;
  const [top, right, bottom, left] = parts.map(Number);
  return clampCrop({ top, right, bottom, left });
}

export function hasCrop(crop: ImageCrop): boolean {
  return crop.top + crop.right + crop.bottom + crop.left > 0;
}

/** Texto del atributo; vacío sin recorte. */
export function cropString(crop: ImageCrop): string {
  const c = clampCrop(crop);
  return hasCrop(c) ? `${c.top} ${c.right} ${c.bottom} ${c.left}` : "";
}

/** Fracción visible del ancho y del alto. */
export function cropVisible(crop: ImageCrop): { x: number; y: number } {
  return { x: (100 - crop.left - crop.right) / 100, y: (100 - crop.top - crop.bottom) / 100 };
}

export async function readPortableImage(file: File): Promise<string> {
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error("image-size");
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw new Error("image-format");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("image-read"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  if (!isPortableImage(data)) throw new Error("image-format");
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) throw new Error("image-size");
  } finally {
    bitmap.close();
  }
  return data;
}

export function chooseLocalImage(): Promise<File | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.hidden = true;
    const finish = (file?: File) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0]), { once: true });
    input.addEventListener("cancel", () => finish(), { once: true });
    document.body.append(input);
    input.click();
  });
}
