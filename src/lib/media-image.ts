export function fitImageDimensions(width: number, height: number, maxSide = 2200) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || maxSide < 1)
    throw new Error("Görsel boyutları geçersiz.");
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function optimizeMediaImage(input: Blob, allowWebp = false): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(input.type)) return input;
  let source: ImageBitmap | HTMLImageElement;
  let objectUrl: string | undefined;
  if (typeof createImageBitmap === "function") {
    source = await createImageBitmap(input, { imageOrientation: "from-image" });
  } else {
    objectUrl = URL.createObjectURL(input);
    const image = new Image();
    try {
      image.src = objectUrl;
      await image.decode();
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
    source = image;
  }
  try {
    if (source.width * source.height > 80_000_000) throw new Error("Görsel çözünürlüğü çok yüksek.");
    const size = fitImageDimensions(source.width, source.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Görsel işlenemedi.");
    ctx.drawImage(source, 0, 0, size.width, size.height);
    const encode = (type: string, quality?: number) => new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Görsel dönüştürülemedi.")), type, quality));
    const originalFormat = await encode(input.type, 0.88);
    if (allowWebp && input.type !== "image/webp") {
      const webp = await encode("image/webp", 0.88);
      if (webp.type === "image/webp" && webp.size < originalFormat.size * 0.8) return webp;
    }
    return originalFormat;
  } finally {
    if ("close" in source) source.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
