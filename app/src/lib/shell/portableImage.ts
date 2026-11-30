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
  return typeof value === "string" && (IMAGE_WIDTHS as readonly string[]).includes(value)
    ? value
    : "75";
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
