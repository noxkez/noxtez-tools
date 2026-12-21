import {absolute,breadcrumbs,jsonLd,pageMetadata} from "@/lib/seo";
import {categoryGuides} from "@/lib/public-pages";
import {publicCatalog} from "@/server/settings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ToolDirectory } from "@/components/discover";
import { ToolIcon } from "@/components/icons";
import { getCategory } from "@/lib/catalog";


type Props = { params:Promise<{category:string}> };
export async function generateMetadata({ params }:Props):Promise<Metadata> {
  const category = getCategory((await params).category);
  if (!category || !(await publicCatalog()).some(t=>t.category===category.id)) return {robots:{index:false}};
  const title=category.name+(category.name.endsWith("Tools")||category.name.endsWith("s")?"":" Tools");
  return pageMetadata("/categories/"+category.id,title,categoryGuides[category.id],category.name);
}
export default async function CategoryPage({ params }:Props) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  const members=(await publicCatalog()).filter(t=>t.category===category.id);
  if(!members.length)notFound();
  const path="/categories/"+category.id;
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([
      breadcrumbs([["All tools","/tools"],[category.name,path]]),
      {"@context":"https://schema.org","@type":"CollectionPage",name:category.name,url:absolute(path),description:categoryGuides[category.id],mainEntity:{"@type":"ItemList",numberOfItems:members.length,itemListElement:members.map((t,i)=>({"@type":"ListItem",position:i+1,name:t.title,url:absolute("/tools/"+t.id)}))}}
    ])}/>
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/tools">All tools</Link><ChevronRight size={14}/><b>{category.name}</b></nav>
    <header className="page-heading"><span className={"tool-icon tone-"+category.color}><ToolIcon name={category.icon} size={25}/></span><h1>{category.name}</h1><p>{categoryGuides[category.id]}</p></header>
    {category.id === "data" && <p><Link className="button button-outline" href="/workflows/csv">Find CSV tools by task</Link></p>}
    <ToolDirectory initial={category.id}/></>;
}

