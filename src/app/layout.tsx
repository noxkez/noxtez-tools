import type { Metadata } from "next";
import { cookies } from "next/headers";
import { normalizedUiLanguage, uiLanguageCookie } from "@/lib/ui-language";
import { configuredBuyMeACoffeeUrl } from "@/lib/support-link";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";
import "./workspace.css";
import "./studio.css";
import "./refine.css";
import "./noxtez.css";
import "./editors.css";
import "./motion.css";
import "./pro.css";
import "./local-workspace.css";
import "./pearl.css";
import "./pearl-editors.css";
import "./pearl-studios.css";
import { Shell } from "@/components/shell";
import { brand,siteUrl } from "@/lib/brand";
import { tools as fullCatalog } from "@/lib/catalog";
import { publicCatalog, publicTezSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase:siteUrl,
  title:{ default:brand + " — Your everyday digital toolkit", template:"%s | " + brand },
  description:"Free browser-based PDF, image, code, data and productivity tools in one private workspace.",
  manifest:"/manifest.webmanifest",
  icons:{ icon:"/icon.svg", apple:"/app-icon-192.png" },
  applicationName:brand,
  verification:process.env.GOOGLE_SITE_VERIFICATION ? {google:process.env.GOOGLE_SITE_VERIFICATION}:undefined
};
const theme = "try{document.documentElement.dataset.theme=localStorage.getItem('noxtez:theme')||'system'}catch{}";
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [tools,tez,cookieStore] = await Promise.all([publicCatalog(),publicTezSettings(),cookies()]);
  const language = normalizedUiLanguage(cookieStore.get(uiLanguageCookie)?.value);
  // The shell already has the same full registry. Send IDs only when owner rules filter it.
  const enabledIds = tools.length === fullCatalog.length ? null : tools.map(tool => tool.id);
  return <html lang={language} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html:theme }}/></head><body><Shell enabledIds={enabledIds} brand={brand} tezSettings={tez} initialLanguage={language} supportUrl={configuredBuyMeACoffeeUrl(process.env.BUY_ME_A_COFFEE_URL)}>{children}</Shell></body></html>;
}

