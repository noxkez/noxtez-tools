"use client";
import {CoffeeLogo} from "./brand-art";
import { ShieldCheck } from "lucide-react";
import { useContext } from "react";
import { uiMessages } from "@/lib/ui-language";
import { SupportContext } from "./support-dialog";

export function HomeSupport() {
  const { language } = useContext(SupportContext);
  const trust = uiMessages[language].homeTrust;
  return (
    <div className="assurance home-drop-support" lang={language} title={trust}>
      <ShieldCheck size={16} aria-hidden="true" />
      {language === "en" ? "Files stay on this device" : trust}
    </div>
  );
}
export function HomeCoffee(){
 const {language,openSupport}=useContext(SupportContext);
 return openSupport?<div className="coffee-strip"><button type="button" className="coffee-nav" onClick={openSupport}><CoffeeLogo/>{uiMessages[language].coffee}</button></div>:null
}
