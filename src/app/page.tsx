import {destinationMetadata,absolute,jsonLd} from "@/lib/seo";
import {brand} from "@/lib/brand";
import {HomeCoffee} from "@/components/home-support";
import {RecentPanel} from "@/components/preferences";
import Link from "next/link";
import { MessagesSquare,Workflow } from "lucide-react";
import { CategoryGrid, UniversalDrop } from "@/components/discover";
import { QuickTools } from "@/components/quick-tools";
import { SponsorBoardView } from "@/components/sponsor";
import { publicBoard } from "@/server/sponsors";
import { publicCatalog, featuredTools } from "@/server/settings";

export const metadata=destinationMetadata("/");
export default async function Home() {
  const [tools,featured,board] = await Promise.all([publicCatalog(),featuredTools(),publicBoard()]);
  return <div className="desk">
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
      "@context":"https://schema.org","@type":"WebSite",name:brand,url:absolute("/"),description:metadata.description,inLanguage:"en"
    })}/>
    <div className="home-file-region entry"><HomeCoffee/><UniversalDrop/></div>
    <QuickTools featured={featured.map(t=>t.id)}/>
    <SponsorBoardView {...board}/>
    <div className="extras">
      <RecentPanel/>
      <section className="home-section" aria-labelledby="categories-title">
        <div className="section-head"><h2 id="categories-title">Browse by category</h2><Link href="/tools" className="button button-outline action-small">Browse all tools</Link></div>
        <p className="muted">Explore {tools.length.toLocaleString("en-US")} browser tools. Edit a PDF, convert photos, clean up a spreadsheet or calculate costs on your device.</p>
        <CategoryGrid/>
      </section>
      <section className="home-section supplemental" aria-label="Workflows and community">
        {tools.some(tool => tool.id === "csv-dedupe") && tools.some(tool => tool.id === "csv-to-json") && <Link href="/workflows/csv-cleanup" className="info-card"><span className="tool-icon tone-green"><Workflow size={22}/></span><h2>Clean CSV to JSON</h2><p>Remove duplicate rows and convert a spreadsheet into JSON in one run.</p></Link>}
        <Link href="/community" className="info-card"><span className="tool-icon tone-blue"><MessagesSquare size={22}/></span><h2>Community rooms</h2><p>Share a workflow, ask a question or request a new tool.</p></Link>
      </section>
    </div>

  </div>;
}
