import { test } from "node:test";
import assert from "node:assert/strict";
import {
  column,
  replacePhrase,
  revisions,
  revise,
  type DeskSheet,
} from "../src/engine/desk";
import { namedFile } from "../src/components/output-name";
const report: DeskSheet = {
  name: "orders.xlsx",
  rows: [
    ["Product", "Revenue"],
    ["Cup", 30],
    ["Cake", 12],
    ["Cup", 15],
    ["Cake", ""],
    ["Cup", "n/a"],
  ],
};
const run = (id: string, inputs = [report], rule = "all") =>
  revise("excel-" + id, inputs, rule, 0, 1);
test("group summaries distinguish missing values, zeroes and numeric strings", () => {
  assert.deepEqual(run("summary").slice(1), [
    ["Cup", 3, 2, 45, 22.5],
    ["Cake", 2, 1, 12, 12],
  ]);
  assert.deepEqual(
    run("summary", [
      {
        ...report,
        rows: [
          ["Product", "Revenue"],
          ["Cup", 0],
          ["Cup", "0.1"],
          ["Cup", "0.2"],
        ],
      },
    ])[1],
    ["Cup", 3, 3, 0.3, 0.1],
  );
});
test("sheet cleanup, transpose, coordinate diff and append keep headers and source data", () => {
  const dirty = {
    name: "second.xlsx",
    rows: [
      ["Product", "Revenue"],
      [" Cup ", 30],
      ["Cup", 30],
      ["", ""],
    ],
  };
  assert.deepEqual(run("cleaner", [dirty]), [
    ["Product", "Revenue"],
    ["Cup", 30],
  ]);
  assert.equal(run("cleaner", [dirty], "duplicates").length, 4);
  assert.deepEqual(run("transpose")[1], ["Revenue", 30, 12, 15, "", "n/a"]);
  assert.equal(column(702), "AAA");
  assert.deepEqual(run("compare", [report, dirty])[1], [
    "A2",
    "Changed",
    "Cup",
    " Cup ",
  ]);
  assert.equal(run("append", [report, dirty])[6][0], dirty.name);
  assert.throws(
    () => run("append", [report, { name: "wrong", rows: [["Other"]] }]),
    /headers/,
  );
});
test("Word comparison and replacement are literal and bounded", () => {
  assert.equal(replacePhrase("x.x", ".", "$&"), "x$&x");
  assert.throws(
    () => replacePhrase("a".repeat(5000), "a", "b".repeat(999)),
    /large/,
  );
  assert.deepEqual(
    revisions("old\nsame", "new\nsame").map((p) => p.kind),
    ["Removed", "Added", "Unchanged"],
  );
});
test("exports keep the correct suffix and avoid filesystem paths", () => {
  assert.equal(namedFile("Proposal.pdf", "a.pdf"), "Proposal.pdf");
  assert.equal(namedFile("Noxtez", "file.webp", 2), "Noxtez-3.webp");
  assert.equal(namedFile("", "hello.xlsx"), "hello.xlsx");
  assert.equal(namedFile("con", "test.zip"), "_con.zip");
  assert.doesNotMatch(namedFile("../file", "a.docx"), /[\/\\]/);
});
