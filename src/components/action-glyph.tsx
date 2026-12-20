import type { CSSProperties } from "react";
import {
  Files,Clapperboard,ImagePlus,Signature,Brush,BookMarked,
  Scissors,
  FileDown,
  Pipette,
  SlidersHorizontal,
  Minimize2,
  WholeWord,
  Braces,
  KeyRound,
  Table2,
  FileArchive,
  QrCode,
  FilePen,
  type LucideIcon,
} from "lucide-react";
import { getCategory, type Tool } from "@/lib/catalog";
import { ToolIcon } from "./icons";

const paints: Record<string, [LucideIcon, string, string]> = {
  "video-editor":[Clapperboard,"#14dca3","#048086"],
  "image-collage":[ImagePlus,"#9d93ff","#5f39cd"],
  "pdf-sign":[Signature,"#ff8f98","#d92046"],
  "pdf-annotate":[Brush,"#fb795d","#e23157"],
  "pdf-bookmarks":[BookMarked,"#ff8677","#d83657"],
  "pdf-merge": [Files, "#ff8874", "#ed3255"],
  "pdf-split": [Scissors, "#fb917c", "#e03a4a"],
  "pdf-compress": [FileDown, "#ff868f", "#d73356"],
  "hex-color-picker": [Pipette, "#d07bff", "#783add"],
  "photo-editor": [SlidersHorizontal, "#44e6cf", "#02987c"],
  "image-compress": [Minimize2, "#69b6ff", "#335bed"],
  "word-count": [WholeWord, "#ffc258", "#e17914"],
  "json-format": [Braces, "#a596ff", "#6943d9"],
  password: [KeyRound, "#fb92d4", "#d93d8a"],
  "csv-studio": [Table2, "#53d592", "#019c61"],
  "zip-create": [FileArchive, "#ffc84b", "#d98516"],
  "qr-code": [QrCode, "#65d1fa", "#1681c8"],
  "pdf-editor": [FilePen, "#ff827b", "#d83449"],
};

export function ActionGlyph({ tool }: { tool: Tool }) {
  const [Symbol, from, to] = paints[tool.id] ?? [];
  const colors:Record<string,number>={pdf:349,image:249,design:317,developer:219,media:165,data:149,business:30,security:187,text:41,general:235,calendar:12,units:198,validation:176,math:260,statistics:210,maps:122,barcodes:284};
  const hue=colors[tool.category]??215;
  const category = getCategory(tool.category);
  return (
    <span
      aria-hidden="true"
      className={"actionglyph g-" + tool.id + " tone-" + category?.color}
      style={{ "--ic1": from??"hsl("+(hue+10)+" 89% 65%)", "--ic2": to??"hsl("+hue+" 78% 40%)" } as CSSProperties}
    >
      {Symbol ? (
        <Symbol size={22} />
      ) : (
        <ToolIcon name={tool.icon ?? category?.icon ?? "grid"} />
      )}
    </span>
  );
}
