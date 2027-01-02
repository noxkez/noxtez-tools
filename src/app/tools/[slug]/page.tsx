import {absolute,breadcrumbs,jsonLd,relatedTools,toolMetadata} from "@/lib/seo";
import {cardPath} from "@/lib/public-pages";
import { Studio } from "@/components/studio";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, ShieldCheck, LayoutGrid } from "lucide-react";
import { getCategory,toolPath } from "@/lib/catalog";
import { toolInputDescription } from "@/lib/file-format-spec";
import { publicCatalog } from "@/server/settings";
import {ActionGlyph} from "@/components/action-glyph";
import {FocusMode} from "@/components/focus-mode";
import {ToolKit} from "@/components/tool-kit";
import { ShareTool } from "@/components/share-tool";
import { FavoriteButton,ToolWorkspace } from "@/components/tool-workspace";
import { ToolCard } from "@/components/tool-card";

type Props = { params:Promise<{ slug:string }> };
export async function generateMetadata({ params }:Props): Promise<Metadata> {
  const { slug } = await params;
  const tool = (await publicCatalog()).find(item => item.id === slug);
  return tool ? toolMetadata(tool) : { title:"Tool unavailable", robots:{ index:false,follow:true } };
}
export default async function ToolPage({ params }:Props) {
  const { slug } = await params;
  const tools = await publicCatalog();
  const tool = tools.find(item => item.id === slug);
  if (!tool) notFound();
  const category = getCategory(tool.category)!;
  const path=toolPath(tool.id);
  const related = relatedTools(tool, tools);
  const instructions = tool.guide.startsWith(tool.description)
    ? tool.guide.slice(tool.description.length).trim()
    : tool.guide;
  const schema = {url:absolute(path),image:absolute(cardPath(path)),browserRequirements:"Requires JavaScript",isAccessibleForFree:true, "@context":"https://schema.org","@type":"WebApplication",name:tool.title,description:tool.description,applicationCategory:"UtilitiesApplication",operatingSystem:"Web browser",offers:{"@type":"Offer",price:"0",priceCurrency:"USD"} };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([schema,breadcrumbs([["All tools","/tools"],[category.name,"/categories/"+category.id],[tool.title,path]])])}/>
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/tools">All tools</Link><ChevronRight size={14}/><Link href={"/categories/"+category.id}>{category.name}</Link><ChevronRight size={14}/><b>{tool.title}</b></nav>
    <header className="page-heading tool-heading"><div><ActionGlyph tool={tool}/><h1>{tool.title}</h1><p className="editor-category">{category.name}</p></div><div className="tool-actions"><ToolKit key={"kit-"+tool.id} id={tool.id}/><ShareTool key={path} path={path} title={tool.title}/><FavoriteButton id={tool.id}/><FocusMode key={tool.id}/><Link className="button button-outline category-button" title="Category" aria-label="Category" href={"/categories/"+tool.category}><LayoutGrid size={17}/>Category</Link></div></header>
    {tool.studio?<Studio tool={tool} key={tool.id}/>:<ToolWorkspace tool={tool} key={tool.id}/>}
    <section className="home-section panel info-panel">
      <div>
        <h2>How to use {tool.title}</h2>
        <p>{tool.description}</p>
        {instructions && <p>{instructions}</p>}
        {!!tool.fields?.length && <p>Fields: {tool.fields.map(field => field.label).join(", ")}</p>}
      </div>
      <dl>
        <div><dt>Input</dt><dd>{toolInputDescription(tool)}</dd></div>
        <div><dt>Output</dt><dd>{tool.output ?? "Text or result table"}</dd></div>
        <div><dt>Processing</dt><dd><ShieldCheck size={15}/> On this device</dd></div>
      </dl>
    </section>
    {!!related.length && <section className="home-section">
      <div className="section-head"><h2>Related tools</h2></div>
      <div className="tool-grid">{related.map(item => <ToolCard key={item.id} tool={item}/>)}</div>
    </section>}
  </>;
}

