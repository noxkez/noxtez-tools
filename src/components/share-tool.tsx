"use client";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";

export function ShareTool({path,title}:{path:string;title:string}) {
  const [copied,setCopied]=useState(false);
  async function share() {
    const url=new URL(path,location.origin).href;
    if(navigator.share) {
      try { await navigator.share({title:title+" | Noxtez",url}); return; }
      catch(error){ if(error instanceof Error && error.name==="AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(()=>setCopied(false),2200);
    } catch { window.prompt("Copy tool link",url); }
  }
  const label=copied?"Link copied":"Share tool";
  return <button className="icon-button" type="button" onClick={share} aria-label={label} title={label}>
    {copied?<Check size={18}/>:<Share2 size={18}/>}
    <span className="sr-only" role="status">{copied?"Link copied":""}</span>
  </button>;
}
