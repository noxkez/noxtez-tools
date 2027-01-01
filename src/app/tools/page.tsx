import {destinationMetadata} from "@/lib/seo";
import Link from "next/link";
import { ChevronRight, Grid2X2 } from "lucide-react";
import { ToolDirectory } from "@/components/discover";
import { absolute, breadcrumbs, jsonLd } from "@/lib/seo";
import { categories } from "@/lib/catalog";
import { publicCatalog } from "@/server/settings";


export const metadata = destinationMetadata("/tools");
export default async function Tools() {
  const tools = await publicCatalog();
  const active = new Set(tools.map(tool=>tool.category));
  const collections = categories.filter(category=>active.has(category.id));
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([
      breadcrumbs([["Home","/"],["All tools","/tools"]]),
      {"@context":"https://schema.org","@type":"CollectionPage",url:absolute("/tools"),name:"All tools",
        description:metadata.description,mainEntity:{"@type":"ItemList",numberOfItems:collections.length,
          itemListElement:collections.map((category,i)=>({"@type":"ListItem",position:i+1,name:category.name,url:absolute("/categories/"+category.id)}))}}
    ])}/>
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Workspace</Link><ChevronRight size={14}/><b>All tools</b></nav>
    <header className="page-heading"><span className="tool-icon tone-violet"><Grid2X2 size={24}/></span><h1>All tools</h1><p>Search the catalog or explore by category.</p></header>
    <ToolDirectory/></>;
}

