"use client";
import { useState } from "react";
import { CopyPlus, Trash2 } from "lucide-react";
import { allowsGenericDraftText } from "@/lib/tool-draft-policy";
import type { Tool } from "@/lib/catalog";

type Version = { name: string; text: string; values: Record<string, string> };
export function InputVersions({
  tool,
  text,
  values,
  locked,
  apply,
}: {
  tool: Tool;
  text: string;
  values: Record<string, string>;
  locked: boolean;
  apply: (version: Version) => void;
}) {
  const [versions, set] = useState<Version[]>([]);
  const [name, label] = useState("");
  const [notice, tell] = useState("");
  const file = tool.input === "file";
  const allowed =
    text.length <= 100000 &&
    allowsGenericDraftText(tool, text) &&
    (tool.fields ?? []).every((f) =>
      allowsGenericDraftText(tool, f.label + "=" + values[f.key]),
    );
  function pin() {
    if (locked || !allowed || versions.length >= 5) return;
    const title = name.trim() || "Variant " + (versions.length + 1);
    set([...versions, { name: title, text, values: { ...values } }]);
    label("");
    tell(title + " captured.");
  }
  return (
    <details className="versions">
      <summary>Input variants · {versions.length}/5</summary>
      <p>
        Compare setups by restoring one and running again.{" "}
        {file
          ? "Only settings are captured. They apply to your current files."
          : "Inputs and settings stay in memory."}{" "}
        Leaving the tool clears these variants.
      </p>
      <div className="pro-controls">
        <input
          aria-label="Variant name"
          value={name}
          maxLength={32}
          placeholder="Name this setup"
          disabled={locked}
          onChange={(e) => label(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              pin();
            }
          }}
        />
        <button
          type="button"
          className="button button-outline"
          onClick={pin}
          disabled={locked || !allowed || versions.length >= 5}
        >
          <CopyPlus size={16} />
          Capture setup
        </button>
      </div>
      {!allowed && <small>Large or sensitive inputs cannot be captured.</small>}
      {versions.map((item, i) => (
        <div className="pro-controls" key={i}>
          <button
            type="button"
            disabled={locked}
            className="button button-outline"
            onClick={() => {
              apply(item);
              tell(item.name + " restored. Run to update the result.");
            }}
          >
            Restore {item.name}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={"Remove " + item.name}
            onClick={() => {
              set(versions.filter((v) => v !== item));
              tell("Variant removed.");
            }}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      {notice && <small role="status">{notice}</small>}
    </details>
  );
}
