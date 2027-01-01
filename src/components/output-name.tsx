import { FilePenLine } from "lucide-react";
export function namedFile(value: string, original: string, index?: number) {
  const ext = original.match(/\.[a-z0-9]{1,12}$/i)?.[0] ?? "";
  const trimmed = value.normalize("NFC").trim();
  const name = (
    ext && trimmed.toLowerCase().endsWith(ext.toLowerCase())
      ? trimmed.slice(0, -ext.length)
      : trimmed
  )
    .replace(/[^\p{L}\p{M}\p{N} ()_-]/gu, "_")
    .slice(0, 80)
    .trim();
  if (!name) return original;
  return (
    (/^(?:con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? "_" : "") +
    name +
    (index === undefined ? "" : "-" + (index + 1)) +
    ext
  );
}
export function OutputName({
  value,
  set,
  example,
}: {
  value: string;
  set: (s: string) => void;
  example: string;
}) {
  return (
    <label className="nx-output-name">
      <span>
        <FilePenLine size={16} /> Save as
      </span>
      <input
        type="text"
        maxLength={80}
        placeholder={example}
        autoComplete="off"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
