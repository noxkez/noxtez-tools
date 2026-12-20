// Render through the browser's text shaper so reports also work for non-Latin input.
export async function reportPdf(title: string, raw: string) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d")!;
  let y = 0;
  function start() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1240, 1754);
    ctx.fillStyle = "#284bad";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(title, 75, 96, 1090);
    ctx.fillStyle = "#1a2034";
    ctx.font = "25px monospace";
    y = 165;
  }
  async function flush() {
    if (doc.getPageCount() >= 80)
      throw Error("Choose TXT or XLSX for reports longer than 80 pages.");
    ctx.font = "22px sans-serif";
    ctx.fillText("Noxtez     /     " + (doc.getPageCount() + 1), 75, 1680);
    const jpeg = await new Promise<Blob>((yes, no) =>
      canvas.toBlob(
        (b) => (b ? yes(b) : no(Error("Page export failed."))),
        "image/jpeg",
        0.94,
      ),
    );
    const image = await doc.embedJpg(await jpeg.arrayBuffer());
    doc
      .addPage([595, 842])
      .drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
    start();
  }
  start();
  for (const paragraph of raw.replaceAll("\t", "    ").split(/\r\n|\n|\r/)) {
    let line = "";
    for (const ch of paragraph) {
      if (
        line &&
        (line.length > 500 || ctx.measureText(line + ch).width > 1090)
      ) {
        ctx.fillText(line, 75, y);
        y += 35;
        line = "";
        if (y > 1600) await flush();
      }
      line += ch;
    }
    ctx.fillText(line, 75, y);
    y += 35;
    if (y > 1600) await flush();
  }
  if (y > 165 || !doc.getPageCount()) await flush();
  canvas.width = canvas.height = 0;
  return new Blob([new Uint8Array(await doc.save())], {
    type: "application/pdf",
  });
}
