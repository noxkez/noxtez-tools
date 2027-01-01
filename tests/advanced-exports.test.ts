import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import {
  exportReport,
  archiveResults,
  workbook,
} from "../src/engine/result-exports";
import { batchFields, batchRows, canBatch } from "../src/lib/batch-input";
import { tools } from "../src/lib/catalog";
import { aiffFromPcm } from "../src/engine/audio-aiff";
import { readMp4Tracks } from "../src/engine/video-transcode";
import { signatureBox } from "../src/components/studio/pdf-object-layer";

test("HTML and XML exports escape content and preserve rows",async()=>{
  for(const format of ["HTML","XML"] as const){
    const blob=await exportReport({title:"A & B",rows:[{Name:"<script>bad()</script>",Count:12}]},format);
    const doc=await blob.text();
    assert.ok(doc.includes("A &amp; B") && doc.includes("&lt;script&gt;"));
    assert.ok(!doc.includes("<script>"));
    assert.ok(doc.includes(format==="HTML"?"<td>12</td>":"<cell>12</cell>"));
  }
});

test("XLSX preserves numbers, text, formula-like strings and columns after Z", async () => {
  const file = await workbook([
    Array.from({ length: 27 }, (_, i) => i),
    ["0002", "=1+1", "<tag>\u0000 & ৳", 42],
  ]);
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const xml = strFromU8(zip["xl/worksheets/sheet1.xml"]);
  assert.match(xml, /r="AA1"><v>26/);
  assert.match(xml, /r="D2"><v>42/);
  assert.match(xml, /0002<\/t>/);
  assert.match(xml, /&lt;tag&gt; &amp; ৳/);
  assert.doesNotMatch(xml, /<f>|\u0000/);
  await assert.rejects(workbook([["a".repeat(32768)]]), /Excel limits/);
});
test("table exports use only filtered rows and preserve multiline Unicode input", async () => {
  const data = {
    title: "Test",
    text: "unfiltered",
    rows: [
      { name: "a,b", text: "é\n1" },
      { name: "B", text: "=SUM(1)" },
    ],
  };
  for (const type of ["TXT", "TSV", "JSON", "Markdown", "CSV"] as const) {
    const text = await (await exportReport(data, type)).text();
    assert.doesNotMatch(text, /unfiltered/);
    assert.match(text, /é/);
    if (type === "CSV") {
      assert.match(text, /"a,b"/);
      assert.doesNotMatch(text, /,=?=SUM\(/);
    }
  }
  assert.equal(
    await (
      await exportReport({ title: "X", text: "two\r\nlines" }, "TXT")
    ).text(),
    "two\r\nlines",
  );
  const archive = await archiveResults(
    ["../test.csv", "../test.csv"].map((name) => ({
      name,
      blob: new Blob(["data"]),
    })),
  );
  assert.deepEqual(
    Object.keys(unzipSync(new Uint8Array(await archive.arrayBuffer()))),
    ["1-.._test.csv", "2-.._test.csv"],
  );
});
test("AIFF matches actual PCM samples, frame counts and sample rate", async () => {
  const b = Buffer.alloc(48);
  b.write("RIFF");
  b.writeUInt32LE(40, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(44100, 24);
  b.writeUInt32LE(88200, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(4, 40);
  b.writeInt16LE(-3000, 44);
  b.writeInt16LE(7500, 46);
  const audio = Buffer.from(
    await (await aiffFromPcm(new Blob([b]))).arrayBuffer(),
  );
  assert.equal(audio.readUInt32BE(22), 2);
  assert.equal(audio.toString("hex", 28, 38), "400eac44000000000000");
  assert.equal(audio.readInt16BE(54), -3000);
  assert.equal(audio.readInt16BE(56), 7500);
  await assert.rejects(
    aiffFromPcm(new Blob([b.subarray(0, 45)])),
    /Invalid PCM/,
  );
});
test("MP4 accepts declared tracks in the media hierarchy and rejects malformed containers", async () => {
  function box(tag: string, data: Buffer) {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(data.length + 8);
    header.write(tag, 4);
    return Buffer.concat([header, data]);
  }
  const track = (type: string) =>
    box(
      "trak",
      box(
        "mdia",
        box("hdlr", Buffer.concat([Buffer.alloc(8), Buffer.from(type)])),
      ),
    );
  const ftyp = box("ftyp", Buffer.from("isom"));
  assert.deepEqual(
    await readMp4Tracks(
      new Blob([
        ftyp,
        box("moov", Buffer.concat([track("vide"), track("soun")])),
      ]),
    ),
    { video: 1, audio: 1 },
  );
  await assert.rejects(
    readMp4Tracks(new Blob([ftyp, track("vide")])),
    /readable MP4/,
  );
  await assert.rejects(readMp4Tracks(new Blob(["fake"])), /MP4/);
});
test("signature fits both portrait and landscape without distortion at page edges", () => {
  for (const page of [
    { width: 320, height: 900 },
    { width: 900, height: 320 },
  ])
    for (const aspect of [0.25, 1, 5])
      for (const xy of [0, 0.5, 1]) {
        const [[l, t], [r, b]] = signatureBox(
          [xy, xy],
          0.55,
          aspect,
          page,
          0.8,
        );
        assert.ok(l >= 0 && r <= 1 && t >= 0 && b <= 1 && b > t && r > l);
        assert.ok(
          Math.abs(((r - l) * page.width) / ((b - t) * page.height) - aspect) <
            1e-7,
        );
      }
});

test("every batch tool's Excel columns and example values survive a workbook round trip", async () => {
  const list = tools.filter(canBatch);
  assert.equal(list.length, 885);
  for (const tool of list) {
    const fields = batchFields(tool);
    const values = [fields.map((f) => f.key), fields.map((f) => f.example)];
    const template = await workbook(values);
    const sheet = unzipSync(new Uint8Array(await template.arrayBuffer()))[
      "xl/worksheets/sheet1.xml"
    ];
    const rows = Array.from(
      strFromU8(sheet).matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g),
      (row) =>
        Array.from(
          row[1].matchAll(/<t xml:space="preserve">([\s\S]*?)<\/t>/g),
          (cell) =>
            cell[1]
              .replaceAll("&#13;", "\r")
              .replaceAll("&lt;", "<")
              .replaceAll("&gt;", ">")
              .replaceAll("&amp;", "&"),
        ),
    );
    assert.deepEqual(rows, values, tool.id);
    const source = rows
      .map((row) =>
        row.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(","),
      )
      .join("\n");
    const input = batchRows(tool, { source, format: "comma", header: true });
    const jsonl = JSON.stringify(
      Object.fromEntries(fields.map((f) => [f.key, f.example])),
    );
    assert.deepEqual(
      batchRows(tool, {
        source: jsonl + "\r\n\n" + jsonl,
        format: "jsonl",
        header: false,
      }),
      [...input, ...input],
      tool.id,
    );
    assert.deepEqual(
      input,
      [Object.fromEntries(fields.map((f) => [f.key, f.example]))],
      tool.id,
    );
  }
});

test("OpenDocument files use a stored MIME entry and preserve numbers, text and Unicode", async () => {
  for (const format of ["ODS", "ODT"] as const) {
    const file = await exportReport(
      {
        title: "Report",
        table: [
          ["Qty", "Description"],
          [42, "=1+1"],
          ["0002", "a  b\t&<测试>"],
        ],
      },
      format,
    );
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parts = unzipSync(bytes);
    assert.equal(Object.keys(parts)[0], "mimetype");
    assert.equal(bytes[8], 0);
    assert.equal(strFromU8(parts.mimetype), file.type);
    const xml = strFromU8(parts["content.xml"]);
    assert.match(xml, /&amp;&lt;测试&gt;/);
    assert.match(xml, /<text:s text:c="2"\/>/);
    assert.match(xml, /0002/);
    assert.match(xml, /=1\+1/);
    assert.doesNotMatch(xml, /table:formula/);
    if (format === "ODS")
      assert.match(xml, /office:value-type="float" office:value="42"/);
    assert.ok(strFromU8(parts["META-INF/manifest.xml"]).includes(file.type));
  }
});
test("JSON Lines escapes embedded newlines, reports line numbers and limits row count", async () => {
  const tool = tools.find((t) => t.id === "word-count")!;
  const rows = [{ $text: "ab\nc" }, { $text: "डाटा" }];
  const source = await (
    await exportReport({ title: "Test", rows }, "JSONL")
  ).text();
  assert.deepEqual(
    batchRows(tool, { source, format: "jsonl", header: true }),
    rows,
  );
  assert.throws(
    () =>
      batchRows(tool, {
        source: source + "!bad",
        format: "jsonl",
        header: true,
      }),
    /line 3/,
  );
  assert.throws(
    () =>
      batchRows(tool, {
        source: source.repeat(101),
        format: "jsonl",
        header: false,
      }),
    /200 rows/,
  );
});
