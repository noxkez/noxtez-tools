"use client";
import Link from "next/link";
import { memo } from "react";
import { Star } from "lucide-react";
import { toolPath,type Tool } from "@/lib/catalog";
import { toggleFavorite,usePersonal } from "@/lib/personal";
import {ActionGlyph} from "./action-glyph";

export function ToolCard({ tool }: { tool: Tool }) {
  const saved = usePersonal().favorite.includes(tool.id);
  return <ToolCardView tool={tool} saved={saved}/>;
}

export const ToolCardView = memo(function ToolCardView({ tool, saved }: { tool: Tool; saved: boolean }) {

  return <article className="tool-card">
    <Link href={toolPath(tool.id)} prefetch={false}>
      <ActionGlyph tool={tool}/>
      <strong>{tool.title}</strong><p>{tool.description}</p>
    </Link>
    <button className="star-toggle icon-button" aria-pressed={saved} aria-label={(saved ? "Unsave " : "Save ")+tool.title}
      onClick={() => toggleFavorite(tool.id)}><Star size={17} fill={saved ? "currentColor" : "none"}/></button>
  </article>;
});
