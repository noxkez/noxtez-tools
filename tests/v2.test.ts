import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { tools, getTool, searchTools } from "../src/lib/catalog";
import { batchFields, batchRows, canBatch } from "../src/lib/batch-input";
import { runBatch } from "../src/engine/batch";
import {
  inspectFile,
  supportsInspectedFile,
  toolFileFormatSpec,
  validateFiles,
} from "../src/lib/files";
import { sourceFileTypes } from "../src/lib/file-format-spec";

test("every batch example returns a usable result, including table results and files", async () => {
  const supported = tools.filter(canBatch);
  assert.ok(supported.length >= 885);
  for (const tool of supported) {
    const row = Object.fromEntries(
      batchFields(tool).map((c) => [c.key, c.example]),
    );
    // Node lacks a raster canvas. Exercise PNG in the browser test.
    if (tool.id === "qr-code") row.format = "SVG";
    const source = JSON.stringify([row]);
    const output = await runBatch({
      id: tool.id,
      source,
      format: "json",
      header: true,
      values: {},
    });
    const result = output.rows?.[0];
    assert.equal(result?.Status, "OK", tool.id + " " + result?.Result);
    assert.ok(result?.Result, tool.id);
    if (tool.id === "qr-code") {
      const files = unzipSync(
        new Uint8Array(await output.files![0].blob.arrayBuffer()),
      );
      assert.match(
        new TextDecoder().decode(files["1-1-qr-code.svg"]),
        /<svg\b/,
      );
    }
  }
});

test("batch runs preserve valid rows, report failures, use form defaults, and export both data formats", async () => {
  const out = await runBatch({
    id: "percentage",
    source: "a\n25\ninvalid\n75",
    format: "comma",
    header: true,
    values: { b: "400" },
  });
  assert.deepEqual(
    out.rows?.map((r) => r.Status),
    ["OK", "Error", "OK"],
  );
  assert.match(String(out.rows![0].Result), /100/);
  assert.match(String(out.rows![2].Result), /300/);
  assert.deepEqual(JSON.parse(await out.files![1].blob.text()), out.rows);
  assert.match(await out.files![0].blob.text(), /Error/);
});
test("batch parsing validates headers, quoted data, row count, and size before executing", () => {
  const parse = (source: string) =>
    batchRows(getTool("word-count")!, {
      source,
      header: true,
      format: "comma",
    });
  assert.deepEqual(parse('Source text\n"one,two"'), [{ $text: "one,two" }]);
  assert.throws(() => parse("$text,Source text\n1,2"), /Duplicate/);
  assert.throws(() => parse("wrong\nfoo"), /Check column/);
  assert.throws(() => parse("$text\n" + "a\n".repeat(201)), /200 rows/);
  assert.throws(() => parse("$text\n" + "a".repeat(1000000)), /1 MB/);
});
test("source files open only matching formatters and binary files are rejected", async () => {
  for (const [id, types] of sourceFileTypes) {
    for (const ext of types) {
      const file = new File(
        ["const message = 'hello';"],
        "sample." + ext.toUpperCase(),
      );
      const inspected = await inspectFile(file);
      assert.equal(inspected.format, "TEXT", id);
      assert.deepEqual(
        tools
          .filter(
            (tool) =>
              tool.studio === "code" &&
              supportsInspectedFile(tool, file, inspected),
          )
          .map((tool) => tool.id),
        [id],
      );
      assert.ok(
        toolFileFormatSpec(getTool(id)!)
          .accept?.split(",")
          .includes("." + ext),
      );
      await validateFiles(getTool(id)!, [file]);
      await assert.rejects(
        validateFiles(getTool(id)!, [
          new File([new Uint8Array([0, 0, 0, 128])], "invalid." + ext),
        ]),
      );
    }
  }
  assert.equal(searchTools("shrink my PDF")[0].id, "pdf-compress");
});
