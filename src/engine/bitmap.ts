// Standard 24-bit uncompressed Windows bitmap. Write in strips to avoid
// a second full-size canvas and composite transparent pixels onto white.
export function bitmapFile(
  context: Pick<CanvasRenderingContext2D, "getImageData">,
  width: number,
  height: number,
) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 32_000_000
  )
    throw Error("Use a bitmap up to 32 megapixels.");
  const stride = Math.ceil((width * 3) / 4) * 4;
  const data = new Uint8Array(54 + height * stride);
  const header = new DataView(data.buffer);
  header.setUint16(0, 0x4d42, true);
  header.setUint32(2, data.length, true);
  header.setUint32(10, 54, true);
  header.setUint32(14, 40, true);
  header.setInt32(18, width, true);
  header.setInt32(22, height, true);
  header.setUint16(26, 1, true);
  header.setUint16(28, 24, true);
  header.setUint32(34, height * stride, true);
  const step = Math.max(1, Math.floor(262144 / width));
  for (let top = 0; top < height; top += step) {
    const count = Math.min(step, height - top);
    const rgba = context.getImageData(0, top, width, count).data;
    let i = 0;
    for (let y = top; y < top + count; y++) {
      let j = 54 + (height - 1 - y) * stride;
      for (let x = 0; x < width; x++, i += 4) {
        const alpha = rgba[i + 3] / 255;
        for (let channel = 2; channel >= 0; channel--)
          data[j++] = Math.round(255 + (rgba[i + channel] - 255) * alpha);
      }
    }
  }
  return new Blob([data], { type: "image/bmp" });
}
