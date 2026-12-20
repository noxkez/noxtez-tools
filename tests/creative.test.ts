import test from "node:test";
import assert from "node:assert/strict";
import { frameBounds, initialLook } from "../src/engine/creative";
import { getTool } from "../src/lib/catalog";
import { inspectFile, supportsInspectedFile, validateFiles } from "../src/lib/files";

test("preview and export geometry respect the final aspect ratio after rotation", () => {
  const rotated = frameBounds(1920, 1080, { ...initialLook, angle: 90 });
  assert.deepEqual([rotated.width, rotated.height], [1080, 1920]);
  const square = frameBounds(1920, 1080, { ...initialLook, ratio: 1, panX: 100 });
  assert.deepEqual([square.sx, square.width, square.height], [840, 1080, 1080]);
  const portrait = frameBounds(1920, 1080, { ...initialLook, angle: 270, ratio: 9/16, zoom: 200 });
  assert.deepEqual(portrait, {sw:960,sh:540,sx:480,sy:270,width:540,height:960});
});

test("local editor routing allows larger media and still checks type and parser constraints",async()=>{
  // Header-only samples exercise routing, not the format decoders.
  const padding = new Blob([new Uint8Array(26_000_000)]);
  const files = [
    ["pdf-editor",new File(["%PDF-1.7\n",padding],"document.pdf")],
    ["photo-editor",new File([new Uint8Array([137,80,78,71,13,10,26,10]),padding],"photo.png")],
    ["video-editor",new File([new Uint8Array([26,69,223,163]),"webm V_VP9",padding],"movie.webm")],
  ] as const;
  for(const [id,file] of files){
    const tool=getTool(id)!;
    assert.ok(supportsInspectedFile(tool,file,await inspectFile(file)),id);
    await validateFiles(tool,[file]);
  }
  await validateFiles(getTool("pdf-merge")!,[files[0][1],files[0][1],files[0][1]]);
  await assert.rejects(validateFiles(getTool("pdf-editor")!,[files[1][1]]));
  await validateFiles(getTool("video-extract-audio")!,[files[2][1]]);
  await assert.rejects(validateFiles(getTool("video-extract-audio")!,[files[1][1]]));
});
