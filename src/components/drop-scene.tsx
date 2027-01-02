"use client";
import Link from "next/link";
import { useCatalog } from "./catalog-context";
import { toolPath } from "@/lib/catalog";

export function DropScene({ decoration }: { decoration?: "tray" } = {}) {
  const tools = useCatalog();
  return (
    <div className={decoration ? "tray-art" : "drop-scene artbutton"}>
      <img
        src="/pearl-folder.webp"
        width={980}
        height={613}
        alt=""
        draggable={false}
      />
      {!decoration &&
        ["pdf-merge", "photo-editor", "hex-color-picker"].map((id) => {
          const tool = tools.find((t) => t.id === id);
          return tool ? (
            <Link
              prefetch={false}
              className={"folder-hit hit-" + id}
              key={id}
              href={toolPath(id)}
              title={tool.title}
              aria-label={"Open " + tool.title}
            />
          ) : null;
        })}
      {!decoration && (
        <Link
          className="folder-hit hit-bench"
          href="/workbench"
          title="Open Workbench"
          aria-label="Workbench"
        />
      )}
    </div>
  );
}
