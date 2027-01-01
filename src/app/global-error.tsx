"use client";
import Recovery from "@/components/recovery";
export default function GlobalError(){return <html lang="en"><head><title>Workspace unavailable</title><meta name="robots" content="noindex"/></head><body><Recovery retry={()=>location.reload()}/></body></html>}
