"use client";

import { CoffeeLogo, NoxtezArtwork } from "./brand-art";
import { CatalogContext } from "./catalog-context";
import { ProfileSettings } from "./profile";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clapperboard,
  GraduationCap,
  History,
  Mail,
  Bot,
  Settings2,
  Grid2X2,
  House,
  Menu,
  MessagesSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Bookmark,
  Star,
  Sun,
  Monitor,
  Workflow,
  X,
} from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  navigationCategories,
  searchTools,
  toolPath,
  tools as registry,
} from "@/lib/catalog";
import { usePersonal } from "@/lib/personal";
import { ActionGlyph } from "./action-glyph";
import { Mark, ToolIcon } from "./icons";
import type { TezPublicSettings } from "./tez";
import {
  languages,
  normalizedUiLanguage,
  uiLanguageCookie,
  uiMessages,
  type UiLanguage,
} from "@/lib/ui-language";
import { SupportContext, SupportDialog } from "./support-dialog";
import {
  postponeSupportReminder,
  useSupportReminder,
} from "@/lib/support-reminder";

const Tez = dynamic(() => import("./tez").then((module) => module.Tez), {
  loading: () => <p className="muted inset">Opening Tez…</p>,
});
const mainNav = [
  { href: "/", label: "home" as const, icon: House },
  { href: "/tools", label: "tools" as const, icon: Grid2X2 },
  { href: "/workbench", label: "workbench" as const, icon: Workflow },
  { href: "/recent", label: "recent" as const, icon: History },
  { href: "/saved", label: "saved" as const, icon: Bookmark },
];
export const openSearch = () =>
  window.dispatchEvent(new Event("noxtez:search"));

export function Shell({
  children,
  enabledIds,
  brand,
  tezSettings,
  initialLanguage,
  supportUrl,
}: {
  children: ReactNode;
  enabledIds: string[] | null;
  brand: string;
  tezSettings: TezPublicSettings;
  initialLanguage: UiLanguage;
  supportUrl?: string;
}) {
  const tools = useMemo(() => {
    if (enabledIds === null) return registry;
    const enabled = new Set(enabledIds);
    return registry.filter((tool) => enabled.has(tool.id));
  }, [enabledIds]);
  const { favorite, recent } = usePersonal();
  const counts = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tool of tools)
      totals.set(tool.category, (totals.get(tool.category) ?? 0) + 1);
    return totals;
  }, [tools]);
  const [language, setLanguage] = useState(initialLanguage);
  const t = uiMessages[language];
  const searchLabel = t.search.replace(
    "{count}",
    new Intl.NumberFormat(language, { useGrouping: language !== "en" }).format(
      tools.length,
    ),
  );
  function chooseLanguage(input: string) {
    const next = normalizedUiLanguage(input);
    setLanguage(next);
    document.documentElement.lang = next;
    document.cookie =
      uiLanguageCookie +
      "=" +
      next +
      "; Path=/; Max-Age=31536000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
  }
  const path = usePathname();
  const router = useRouter();
  const [collapsed, collapse] = useState(false);
  const [theme, setTheme] = useState("system");
  const supportDialog = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const supportReturn = useRef<HTMLElement | null>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const showSupport = useCallback((manual: boolean) => {
    const dialog = supportDialog.current;
    if (!dialog || dialog.open) return;
    if (menu.current?.open) {
      menu.current.close();
      supportReturn.current = menuButton.current;
      menuButton.current?.focus();
    } else {
      supportReturn.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    dialog.showModal();
    if (manual) postponeSupportReminder();
  }, []);
  const showReminder = useCallback(() => showSupport(false), [showSupport]);
  useSupportReminder(!!supportUrl, path, showReminder);
  const openSupport = supportUrl ? () => showSupport(true) : undefined;
  const search = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const tezClose = useRef<HTMLButtonElement>(null);
  const tezReturn = useRef<HTMLElement | null>(null);
  const showTez = tezSettings.enabled && path !== "/tez";
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelLoaded, setPanelLoaded] = useState(false);
  function openTez(trigger: HTMLElement) {
    const dialog = panel.current;
    if (!dialog || dialog.open) return;
    tezReturn.current = trigger;
    setPanelLoaded(true);
    setPanelOpen(true);
    dialog.show();
    tezClose.current?.focus({ preventScroll: true });
  }
  function closeTez() {
    panel.current?.close();
  }
  const [index, setIndex] = useState(0);
  const results = useMemo(() => {
    if (query.trim()) return searchTools(query, tools, 35);
    const picks = [
      ...new Set([
        ...recent,
        ...favorite,
        "pdf-merge",
        "image-compress",
        "hex-color-picker",
        "json-format",
        "photo-editor",
        "word-count",
        "qr-code",
        "pdf-split",
      ]),
    ];
    return picks
      .flatMap((id) => tools.find((t) => t.id === id) ?? [])
      .slice(0, 12);
  }, [query, tools, recent, favorite]);
  const selected = Math.min(index, results.length - 1);
  function moveSelection(delta: number) {
    if (!results.length) return;
    const next = (selected + delta + results.length) % results.length;
    setIndex(next);
    document
      .getElementById("hit-" + next)
      ?.scrollIntoView({ block: "nearest" });
  }
  useEffect(() => {
    const show = () => {
      search.current?.showModal();
      searchInput.current?.focus();
    };
    const keys = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        document.querySelector("dialog:modal")
      )
        return;
      const editable =
        event.target instanceof Element &&
        event.target.closest("textarea, input, select, [contenteditable]");
      if (
        (!editable &&
          event.key === "/" &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey) ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")
      ) {
        event.preventDefault();
        if (!search.current?.open) show();
      }
    };
    window.addEventListener("keydown", keys);
    window.addEventListener("noxtez:search", show);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("noxtez:search", show);
    };
  }, []);
  useEffect(() => {
    const sync = () => {
      try {
        document.documentElement.dataset.motion =
          localStorage.getItem("noxtez:motion") || "0";
        document.documentElement.dataset.large =
          localStorage.getItem("noxtez:large") || "0";
        setTheme(document.documentElement.dataset.theme || "system");
        collapse(localStorage.getItem("noxtez:collapsed") === "1");
      } catch {}
    };
    sync();
    window.addEventListener("noxtez:prefs", sync);
    return () => window.removeEventListener("noxtez:prefs", sync);
  }, []);
  useEffect(() => {
    if (path.startsWith("/tools/"))
      window.scrollTo({ top: 0, behavior: "instant" });
    search.current?.close();
    menu.current?.close();
    tezReturn.current = null;
    panel.current?.close();
    setPanelOpen(false);
    setPanelLoaded(false);
    supportDialog.current?.close();
  }, [path]);

  function chooseTheme(next: string) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("noxtez:theme", next);
      window.dispatchEvent(new Event("noxtez:prefs"));
    } catch {}
  }
  function handleHome(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey)
      return;
    menu.current?.close();
    panel.current?.close();
    if (path !== "/") return;
    event.preventDefault();
    if (window.location.search || window.location.hash) router.replace("/");
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("main")?.focus({ preventScroll: true });
  }
  function toggleSidebar() {
    collapse(!collapsed);
    try {
      localStorage.setItem("noxtez:collapsed", collapsed ? "0" : "1");
      window.dispatchEvent(new Event("noxtez:prefs"));
    } catch {}
  }
  function navContent(mobile = false) {
    return (
      <>
        <div className="nav-group">
          {mainNav.map(({ href, label, icon: Icon }) => (
            <Link
              className={
                "nav-link " +
                (path === href ||
                (href === "/tools" && path.startsWith("/tools/"))
                  ? "selected"
                  : "")
              }
              href={href}
              onClick={href === "/" ? handleHome : undefined}
              key={href}
              aria-label={label === "saved" ? t.saved : undefined}
              title={label === "workbench" ? "Workbench" : t[label]}
              aria-current={path === href ? "page" : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              <span>
                {label === "workbench"
                  ? "Workbench"
                  : label === "saved" && language === "en"
                    ? "Saved"
                    : t[label]}
              </span>
              {label === "tools" ? (
                <small className="nav-count" aria-hidden="true">
                  {tools.length.toLocaleString("en-US")}
                </small>
              ) : label === "saved" && favorite.length > 0 ? (
                <small className="nav-count" aria-hidden="true">
                  {
                    favorite.filter((id) => tools.some((t) => t.id === id))
                      .length
                  }
                </small>
              ) : null}
            </Link>
          ))}
          <Link
            className={
              "nav-link " + (path.startsWith("/community") ? "selected" : "")
            }
            href="/community"
            title={t.community}
          >
            <MessagesSquare size={18} />
            <span>{t.community}</span>
          </Link>
          {mobile && showTez && (
            <button
              className="nav-link"
              type="button"
              aria-haspopup="dialog"
              aria-controls="tez-quick-chat"
              aria-expanded={panelOpen}
              onClick={(event) => {
                const trigger = menuButton.current ?? event.currentTarget;
                menu.current?.close();
                openTez(trigger);
              }}
            >
              <Sparkles size={18} aria-hidden="true" />
              <span>Meet Tez</span>
            </button>
          )}
        </div>
        <div className="nav-group nav-categories">
          <span className="nav-label">
            {language === "en" ? "Studios" : t.categories}
          </span>
          {navigationCategories
            .filter((category) => counts.has(category.id))
            .map((category) => (
              <Fragment key={category.id}>
                <Link
                  prefetch={false}
                  className={
                    "nav-link nav-" +
                    category.color +
                    " " +
                    (path === "/categories/" + category.id ? "selected" : "")
                  }
                  href={"/categories/" + category.id}
                  title={category.name}
                  aria-current={
                    path === "/categories/" + category.id ? "page" : undefined
                  }
                >
                  <ToolIcon name={category.icon} size={17} />
                  <span>
                    {[
                      "pdf",
                      "design",
                      "media",
                      "calendar",
                      "validation",
                    ].includes(category.id)
                      ? category.name
                      : category.id === "data"
                        ? "Data & Sheets"
                        : category.id === "general"
                          ? "Utilities"
                          : category.id === "units"
                            ? "Converters"
                            : category.short}
                  </span>
                  <small className="nav-count" aria-hidden="true">
                    {counts.get(category.id)}
                  </small>
                </Link>
                {category.id === "developer" &&
                  (
                    [
                      ["creator-studio", "Creator Studio", Clapperboard],
                      ["study", "Study", GraduationCap],
                    ] as const
                  ).map(
                    ([id, title, Icon]) =>
                      tools.some((tool) => tool.id === id) && (
                        <Link
                          key={id}
                          className={
                            "nav-link " +
                            (path === toolPath(id) ? "selected" : "")
                          }
                          title={title}
                          href={toolPath(id)}
                          prefetch={false}
                          aria-current={
                            path === toolPath(id) ? "page" : undefined
                          }
                        >
                          <Icon size={18} />
                          <span>{title}</span>
                        </Link>
                      ),
                  )}
              </Fragment>
            ))}
        </div>
        <div className="pearl-foot">
          <Link
            href="/settings"
            className={"nav-link " + (path === "/settings" ? "selected" : "")}
            title={t.settings}
          >
            <Settings2 size={18} />
            <span>{t.settings}</span>
          </Link>
          {openSupport && (
            <button
              className="nav-link coffee-nav"
              type="button"
              aria-label={t.coffee}
              title={t.coffee}
              onClick={openSupport}
            >
              <CoffeeLogo />
              <span>{t.coffee}</span>
            </button>
          )}
        </div>
      </>
    );
  }
  const dark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  return (
    <CatalogContext.Provider value={tools}>
      <SupportContext.Provider value={{ language, openSupport }}>
        <div
          className={
            "shell nx pearl " +
            (path === "/community" ? "chat-shell " : "") +
            (collapsed ? "is-collapsed" : "")
          }
        >
          <a className="skip-link" href="#main">
            {t.skip}
          </a>
          <aside className="sidebar" aria-label="Sidebar">
            <div className="brand-row">
              <Link
                className="wordmark"
                href="/"
                onClick={handleHome}
                aria-label={brand + " home"}
              >
                <NoxtezArtwork />
              </Link>
              <button
                className="icon-button collapse-button"
                onClick={toggleSidebar}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen size={17} />
                ) : (
                  <PanelLeftClose size={17} />
                )}
              </button>
            </div>
            <nav aria-label="Primary navigation">{navContent()}</nav>
            <div className="railbottom">
              <Link
                href="/contact"
                className="icon-button"
                aria-label={t.contact}
                title={t.contact}
              >
                <Mail size={17} />
              </Link>
            </div>
          </aside>
          <header className="topbar">
            <button
              className="icon-button mobile-menu"
              ref={menuButton}
              aria-label="Open navigation"
              onClick={() => menu.current?.showModal()}
            >
              <Menu size={22} />
            </button>
            <Link
              className="wordmark mobile-brand"
              href="/"
              onClick={handleHome}
              aria-label={brand + " home"}
            >
              <NoxtezArtwork />
            </Link>
            <div className="global-search-wrap">
              <button className="global-search" onClick={openSearch}>
                <Search size={18} />
                <span>
                  {language === "en"
                    ? "Search " +
                      tools.length.toLocaleString("en-US") +
                      " tools"
                    : searchLabel}
                </span>
              </button>
              <kbd className="global-shortcut" aria-hidden="true">
                Ctrl K
              </kbd>
            </div>
            <div className="top-actions">
              {openSupport && (
                <button
                  className="coffee-nav coffee-top-v3"
                  type="button"
                  title={t.coffee}
                  aria-label={t.coffee}
                  onClick={openSupport}
                >
                  <CoffeeLogo />
                  <span>{t.coffee}</span>
                </button>
              )}
              {showTez && (
                <button
                  className="ask-tez"
                  type="button"
                  aria-label="Ask Tez"
                  aria-haspopup="dialog"
                  aria-controls="tez-quick-chat"
                  aria-expanded={panelOpen}
                  onClick={(event) =>
                    panelOpen ? closeTez() : openTez(event.currentTarget)
                  }
                >
                  <Sparkles
                    className="stars"
                    size={19}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  <span>Ask Tez</span>
                </button>
              )}
              <button
                className="icon-button theme-toggle"
                aria-label="Toggle dark mode"
                onClick={() => chooseTheme(dark ? "light" : "dark")}
              >
                <Moon size={19} />
                <Sun size={19} />
              </button>
              <ProfileSettings />
            </div>
          </header>
          <nav className="bottomnav" aria-label="Quick navigation">
            <Link
              href="/"
              onClick={handleHome}
              aria-current={path === "/" ? "page" : undefined}
            >
              <House />
              {t.home}
            </Link>
            <Link
              href="/tools"
              aria-current={path.startsWith("/tools") ? "page" : undefined}
            >
              <Grid2X2 />
              {language === "en" ? "Tools" : t.tools}
            </Link>
            <button type="button" onClick={openSearch} aria-label={searchLabel}>
              <Search />
            </button>
            <Link
              href="/saved"
              aria-current={path === "/saved" ? "page" : undefined}
            >
              <Bookmark />
              {language === "en" ? "Saved" : t.saved}
            </Link>
            <Link
              href="/recent"
              aria-current={path === "/recent" ? "page" : undefined}
            >
              <History />
              {t.recent}
            </Link>
          </nav>
          <div className="workspace">
            <main id="main" lang="en" tabIndex={-1}>
              {children}
            </main>
            <footer className="site-footer">
              <Link
                className="wordmark"
                href="/"
                onClick={handleHome}
                aria-label={brand + " home"}
              >
                <NoxtezArtwork />
              </Link>
              <nav aria-label="Site information">
                <Link href="/about">{t.about}</Link>
                <Link href="/privacy">{t.privacy}</Link>
                <Link href="/terms">{t.terms}</Link>
                <Link href="/contact">{t.contact}</Link>
              </nav>
              <label className="footer-language">
                {t.language}
                <select
                  aria-label={t.language}
                  value={language}
                  onChange={(event) => chooseLanguage(event.target.value)}
                >
                  {Object.entries(languages).map(([code, name]) => (
                    <option value={code} lang={code} key={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              {openSupport && (
                <button
                  className="button button-outline action-small coffee-footer"
                  type="button"
                  onClick={openSupport}
                >
                  <CoffeeLogo />
                  <span>{t.coffee}</span>
                </button>
              )}
              <small>
                © {new Date().getFullYear()} {brand}
              </small>
            </footer>
          </div>
          <dialog
            className="search-dialog"
            ref={search}
            onClose={() => {
              setQuery("");
              setIndex(0);
            }}
            onClick={(event) => {
              if (event.target === search.current) search.current.close();
            }}
            aria-label="Search tools"
          >
            <div className="dialog-body">
              <div className="between">
                <h2>Search tools</h2>
                <button
                  className="icon-button"
                  aria-label="Close search"
                  onClick={() => search.current?.close()}
                >
                  <X size={19} />
                </button>
              </div>
              <div className="search-input">
                <Search size={20} />
                <input
                  id="search-label"
                  ref={searchInput}
                  autoComplete="off"
                  aria-label="Find tools"
                  aria-controls="tool-results"
                  aria-activedescendant={
                    selected >= 0 ? "hit-" + selected : undefined
                  }
                  placeholder="Try “make my PDF smaller”"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIndex(0);
                    document.getElementById("tool-results")?.scrollTo(0, 0);
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      moveSelection(e.key === "ArrowDown" ? 1 : -1);
                    }
                    if (e.key === "Enter" && selected >= 0) {
                      e.preventDefault();
                      search.current?.close();
                      router.push(toolPath(results[selected].id));
                    }
                  }}
                />
              </div>
              <div className="between">
                <span className="nav-label">
                  {query ? "Matching tools" : "Recent and popular"}
                </span>
                <small>Enter to open</small>
              </div>
              <div id="tool-results" className="search-results">
                {!results.length ? (
                  <p className="muted inset">No tools match “{query}”.</p>
                ) : (
                  results.map((tool, i) => (
                    <Link
                      href={toolPath(tool.id)}
                      key={tool.id}
                      id={"hit-" + i}
                      className={i === selected ? "current" : ""}
                      prefetch={false}
                      onClick={() => search.current?.close()}
                    >
                      <ActionGlyph tool={tool} />
                      <span>
                        <b>{tool.title}</b>
                        <small>
                          {
                            navigationCategories.find(
                              (c) => c.id === tool.category,
                            )?.name
                          }
                        </small>
                      </span>
                      {favorite.includes(tool.id) && (
                        <Star size={14} aria-label="Saved" />
                      )}
                    </Link>
                  ))
                )}
              </div>
              <div className="between">
                <small>
                  {tools.length.toLocaleString("en-US")} tools in {counts.size}{" "}
                  categories
                </small>
                <Link
                  href="/tools"
                  className="button button-outline action-small"
                  onClick={() => search.current?.close()}
                >
                  <Grid2X2 size={16} />
                  {t.tools}
                </Link>
              </div>
            </div>
          </dialog>
          <dialog
            className="mobile-drawer"
            ref={menu}
            aria-labelledby="mobile-nav-title"
            onClick={(event) => {
              if (event.target === menu.current) menu.current.close();
            }}
          >
            <div className="drawer-body">
              <div className="brand-row">
                <span className="wordmark" id="mobile-nav-title">
                  <NoxtezArtwork />
                  <span className="sr-only">{brand} navigation</span>
                </span>
                <button
                  className="icon-button"
                  onClick={() => menu.current?.close()}
                  aria-label="Close navigation"
                >
                  <X size={20} />
                </button>
              </div>
              <nav aria-label="Mobile navigation">{navContent(true)}</nav>
            </div>
          </dialog>
          {showTez && (
            <button
              className="tez-orb"
              type="button"
              title="Open Tez chat"
              aria-label="Open Tez chat"
              aria-haspopup="dialog"
              aria-controls="tez-quick-chat"
              onClick={(e) => openTez(e.currentTarget)}
            >
              <Bot size={26} />
            </button>
          )}
          {showTez && (
            <>
              <dialog
                className="tez-drawer"
                id="tez-quick-chat"
                ref={panel}
                aria-label="Tez assistant"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    closeTez();
                  }
                }}
                onClose={() => {
                  setPanelOpen(false);
                  if (tezReturn.current?.isConnected)
                    tezReturn.current.focus({ preventScroll: true });
                  tezReturn.current = null;
                }}
              >
                <div className="tez-drawer-body">
                  <header>
                    <Mark assistant />
                    <div>
                      <b>Tez</b>
                      <small>Noxtez assistant</small>
                    </div>
                    <Link
                      href="/tez"
                      className="button button-outline action-small"
                      onClick={() => {
                        tezReturn.current = null;
                        closeTez();
                      }}
                    >
                      Open full page
                    </Link>
                    <button
                      className="icon-button"
                      ref={tezClose}
                      type="button"
                      onClick={closeTez}
                      aria-label="Close Tez"
                    >
                      <X size={19} />
                    </button>
                  </header>
                  {panelLoaded && (
                    <Tez
                      compact
                      initial={tezSettings}
                      activePanel={panelOpen}
                    />
                  )}
                </div>
              </dialog>
            </>
          )}
          {supportUrl && (
            <SupportDialog
              href={supportUrl}
              language={language}
              popup={supportDialog}
              dismiss={() => {
                if (supportReturn.current?.isConnected)
                  supportReturn.current.focus({ preventScroll: true });
                supportReturn.current = null;
              }}
            />
          )}
        </div>
      </SupportContext.Provider>
    </CatalogContext.Provider>
  );
}
