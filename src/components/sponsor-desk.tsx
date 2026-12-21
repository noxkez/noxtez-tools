"use client";
import { useEffect, useRef, useState } from "react";
import {
  BadgePlus,
  CalendarDays,
  Check,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Inbox,
  MousePointerClick,
  Pencil,
  Percent,
  LayoutGrid,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { State, Submit } from "./owner";
import type { Placement } from "@/server/sponsors";
import { isHomeSlotCount } from "@/lib/owner-save";
import {
  prepareSponsorLogo,
  SPONSOR_LOGO_ACCEPT,
  SPONSOR_LOGO_SOURCE_BYTES,
} from "@/lib/sponsor-logo";
import {
  DEFAULT_SPONSOR_DAYS,
  SPONSOR_DAY_MS,
  localSponsorTime,
  toSponsorUtc,
  validSponsorDuration,
  type SponsorPublicationMode,
} from "@/lib/sponsor-publication";
import { save as download } from "./studio/common";

type Campaign = State["sponsors"][number];
type Booking = {
  campaign?: Campaign;
  copy?: Campaign;
  request?: State["inquiries"][number];
  slot?: number;
};
const placements: Record<Placement, string> = {
  home: "Homepage",
  category: "Categories",
  tool: "Tool pages",
  community: "Community",
};
const slotName = (n: number) => "Slot " + String(n).padStart(2, "0");
const number = (n: number | string) => Number(n).toLocaleString();
const date = (s: string) =>
  new Date(s).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function status(c: Campaign, now: number) {
  return !c.active
    ? "Paused"
    : Date.parse(c.ends_at) <= now
      ? "Ended"
      : Date.parse(c.starts_at) > now
        ? "Scheduled"
        : "Live";
}
function dates(c: Campaign) {
  return date(c.starts_at) + " – " + date(c.ends_at);
}
function Logo({
  name,
  src,
  preview = false,
}: {
  name: string;
  src: string;
  preview?: boolean;
}) {
  return (
    <span className="ad-mark">
      {src ? (
        <img src={src} alt={preview ? "Sponsor logo preview" : ""} />
      ) : name.trim() ? (
        Array.from(name.trim())[0].toUpperCase()
      ) : (
        <ImagePlus />
      )}
    </span>
  );
}
function rate(clicks: number, views: number) {
  return views ? ((clicks * 100) / views).toFixed(2) + "%" : "—";
}

export function SponsorDesk({
  state,
  submit,
  busy,
}: {
  state: State;
  submit: Submit;
  busy: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);
  const inventory = useRef<HTMLElement>(null);
  const [editing, open] = useState<Booking>();
  const [query, find] = useState(""),
    [place, filter] = useState("all"),
    [phase, show] = useState("all");
  const [problem, warn] = useState("");
  const [format, choose] = useState<"CSV" | "XLSX" | "JSON" | "ODS" | "JSONL">(
    "CSV",
  );
  const { homeSlots, sponsors, inquiries } = state;
  const home = sponsors.filter((c) => c.placement === "home");
  const slots = Array.from({ length: homeSlots }, (_, i) => {
    const n = i + 1,
      rows = home.filter((c) => c.slot === n);
    return {
      n,
      live: rows.find((c) => status(c, now) === "Live"),
      next: rows
        .filter((c) => status(c, now) === "Scheduled")
        .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0],
    };
  });
  const liveCount = slots.filter((s) => s.live).length;
  const openSlot =
    slots.find((s) => !s.live && !s.next) ?? slots.find((s) => !s.live);
  const visible = sponsors.filter(
    (c) =>
      (place === "all" || c.placement === place) &&
      (phase === "all" || status(c, now) === phase) &&
      [c.name, c.description, c.destination]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const views = visible.reduce((n, c) => n + Number(c.impressions), 0),
    clicks = visible.reduce((n, c) => n + Number(c.clicks), 0);
  function changeEditor(item?: Booking) {
    warn("");
    setNow(Date.now());
    open(item);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function exportAds() {
    warn("");
    try {
      const { exportReport } = await import("@/engine/result-exports");
      const rows = visible.map((c) => ({
        Sponsor: c.name,
        Placement: placements[c.placement],
        Slot: c.slot ?? "",
        Status: status(c, now),
        Start: new Date(c.starts_at).toISOString(),
        End: new Date(c.ends_at).toISOString(),
        Views: Number(c.impressions),
        Clicks: Number(c.clicks),
        CTR: rate(Number(c.clicks), Number(c.impressions)),
        Destination: c.destination,
        Description: c.description,
      }));
      download(
        "campaigns." + format.toLowerCase(),
        await exportReport({ title: "Campaigns", rows }, format),
      );
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not export this report.");
    }
  }
  async function capacity(count: number) {
    if (!isHomeSlotCount(count)) return warn("Enter a number from 0 to 24.");
    warn("");
    await submit({ action: "home-slots", count });
  }
  if (editing)
    return (
      <CampaignForm
        booking={editing}
        capacity={homeSlots}
        slots={slots}
        busy={busy}
        close={() => changeEditor()}
        submit={async (data) => {
          const ok = await submit(data);
          if (ok) {
            find("");
            show("all");
            filter("all");
            changeEditor();
          }
          return ok;
        }}
      />
    );
  return (
    <div className="ad-desk">
      <div className="ad-heading">
        <h2>Ad manager</h2>
        {visible.length > 1 && (
          <button
            type="button"
            className="button button-outline ad-jump"
            onClick={() => {
              inventory.current?.focus({ preventScroll: true });
              inventory.current?.scrollIntoView({ block: "start" });
            }}
          >
            <LayoutGrid size={16} />
            Slots
          </button>
        )}
        <button
          type="button"
          className="button button-primary"
          onClick={() => changeEditor({ slot: openSlot?.n })}
        >
          <Plus size={18} />
          New campaign
        </button>
      </div>
      <div className="ad-layout">
        <section className="ad-campaigns" aria-label="Sponsor campaigns">
          <div className="ad-stats">
            <div>
              <span>
                <Eye size={16} />
                Views
              </span>
              <b>{number(views)}</b>
            </div>
            <div>
              <span>
                <MousePointerClick size={16} />
                Clicks
              </span>
              <b>{number(clicks)}</b>
            </div>
            <div>
              <span>
                <Percent size={16} />
                Click rate
              </span>
              <b>{rate(clicks, views)}</b>
            </div>
          </div>
          <div className="ad-heading">
            <h3>Campaigns · {visible.length}</h3>
            {!!sponsors.length && (
              <div className="ad-report">
                <select
                  aria-label="Campaign report format"
                  value={format}
                  onChange={(e) => choose(e.target.value as typeof format)}
                >
                  <option>CSV</option>
                  <option>XLSX</option>
                  <option>JSON</option>
                  <option>JSONL</option>
                  <option>ODS</option>
                </select>
                <button
                  type="button"
                  className="button button-outline"
                  disabled={!visible.length}
                  onClick={() => void exportAds()}
                >
                  <Download size={16} />
                  Export
                </button>
              </div>
            )}
          </div>
          {!!sponsors.length && (
            <div className="ad-search">
              <label>
                <Search size={16} />
                <input
                  aria-label="Search campaigns"
                  placeholder="Find a sponsor"
                  type="search"
                  value={query}
                  onChange={(e) => find(e.target.value)}
                />
              </label>
              <select
                value={place}
                aria-label="Filter placement"
                onChange={(e) => filter(e.target.value)}
              >
                <option value="all">All pages</option>
                {Object.entries(placements).map(([id, title]) => (
                  <option value={id} key={id}>
                    {title}
                  </option>
                ))}
              </select>
              <select
                value={phase}
                aria-label="Filter status"
                onChange={(e) => show(e.target.value)}
              >
                <option value="all">All statuses</option>
                {["Live", "Scheduled", "Paused", "Ended"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
          )}
          {!visible.length && (
            <p className="ad-panel muted">
              {sponsors.length
                ? "No campaigns match these filters."
                : "No campaigns yet. Create one or book an open homepage slot."}
            </p>
          )}
          {visible.map((c) => (
            <article
              className="ad-panel ad-record"
              aria-label={c.name}
              key={c.id}
            >
              <div className="ad-identity">
                <Logo name={c.name} src={c.logo} />
                <div>
                  <h4>{c.name}</h4>
                  <small>
                    {placements[c.placement]}
                    {c.slot ? " · " + slotName(c.slot) : ""}
                  </small>
                </div>
                <span className="ad-chip" data-state={status(c, now)}>
                  {status(c, now)}
                </span>
              </div>
              {c.description && <p>{c.description}</p>}
              <small>
                <CalendarDays size={15} /> {dates(c)}
              </small>
              <div className="ad-totals">
                {number(c.impressions)}{" "}
                {Number(c.impressions) === 1 ? "view" : "views"} ·{" "}
                {number(c.clicks)} {Number(c.clicks) === 1 ? "click" : "clicks"}{" "}
                · {rate(Number(c.clicks), Number(c.impressions))} CTR
              </div>
              <div className="ad-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => changeEditor({ campaign: c })}
                >
                  <Pencil size={16} />
                  Edit ad
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => changeEditor({ copy: c, slot: openSlot?.n })}
                >
                  <Copy size={16} />
                  Duplicate
                </button>
                {c.active && (
                  <button
                    type="button"
                    className="button destructive"
                    onClick={() => {
                      if (
                        confirm(
                          'Remove "' +
                            c.name +
                            '" from public placements? The slot and campaign history will be kept. You can publish it again later.',
                        )
                      )
                        void submit({ action: "unpublish-sponsor", id: c.id });
                    }}
                  >
                    <Trash2 size={16} />
                    Remove sponsor
                  </button>
                )}
              </div>
            </article>
          ))}
          {sponsors.length >= 100 && (
            <small>
              Includes the latest 100 campaigns plus current and upcoming
              homepage bookings. Counts and downloads reflect the filtered list.
            </small>
          )}
        </section>
        <section
          className="ad-inventory ad-panel"
          aria-label="Homepage inventory"
          ref={inventory}
          tabIndex={-1}
        >
          <div className="ad-heading">
            <h3>Homepage slots</h3>
            <span className="ad-chip" data-state={liveCount ? "Live" : "Off"}>
              {liveCount} live
            </span>
          </div>
          <div
            className="ad-meter"
            role="img"
            aria-label={liveCount + " of " + homeSlots + " slots live"}
          >
            {slots.map((s) => (
              <i
                key={s.n}
                data-status={s.live ? "live" : s.next ? "next" : "open"}
              />
            ))}
          </div>
          <form
            className="ad-capacity"
            aria-label="Homepage ad slots"
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem(
                "count",
              ) as HTMLInputElement;
              void capacity(input.valueAsNumber);
            }}
          >
            <label>
              <span className="sr-only">Homepage slots (0–24)</span>
              <input
                key={homeSlots}
                aria-label="Homepage slots (0–24)"
                name="count"
                type="number"
                inputMode="numeric"
                defaultValue={homeSlots}
                min={0}
                max={24}
                step={1}
                required
              />
            </label>
            <button
              className="button button-outline"
              type="submit"
              aria-label="Update slots"
            >
              Set total
            </button>
            <button
              className="button button-primary"
              type="button"
              disabled={busy || homeSlots >= 24}
              onClick={() => void capacity(homeSlots + 1)}
              aria-label="Add ad slot"
            >
              <BadgePlus size={17} />
              Add slot
            </button>
            <small>
              {homeSlots} {homeSlots === 1 ? "slot" : "slots"} on the homepage.
              Choose 1–24, or 0 to hide the board.
            </small>
          </form>
          <div className="slot-list">
            {slots.map(({ n, live, next }) => (
              <div key={n} className="slot-line">
                <span className="slot-digit">{String(n).padStart(2, "0")}</span>
                <div>
                  <strong>
                    {live?.name ?? (next ? "Scheduled" : "Available")}
                  </strong>
                  <small>
                    {n === 1 ? "Featured · " : ""}
                    {next
                      ? "Next · " + next.name + " · " + date(next.starts_at)
                      : live
                        ? "Until " + date(live.ends_at)
                        : "Open for booking"}
                  </small>
                </div>
                <button
                  type="button"
                  className="button button-outline"
                  aria-label={(live || next ? "Edit " : "Book ") + slotName(n)}
                  onClick={() =>
                    changeEditor({ slot: n, campaign: live ?? next })
                  }
                >
                  {live || next ? "Edit" : "Book"}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      {problem && (
        <p role="alert" className="form-error">
          {problem}
        </p>
      )}
      <section className="ad-panel ad-mail">
        <h3>
          <Inbox size={18} /> Sponsorship inbox · {inquiries.length}
        </h3>
        {!inquiries.length && <small>No new inquiries.</small>}
        {inquiries.map((item) => (
          <article key={item.id}>
            <strong>{item.email}</strong>
            <small>
              {item.placement}
              {item.slot && " · " + slotName(item.slot)} ·{" "}
              {date(item.created_at)}
            </small>
            {item.requested_from && (
              <p>
                {item.requested_from} to {item.requested_until} UTC
              </p>
            )}
            <p>{item.message}</p>
            <div className="ad-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={() => changeEditor({ request: item })}
              >
                Prepare booking
              </button>
              <button
                type="button"
                className="button destructive"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Permanently remove this inquiry?"))
                    void submit({ action: "delete-inquiry", id: item.id });
                }}
              >
                Delete inquiry
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function CampaignForm({
  booking,
  capacity,
  slots,
  busy,
  close,
  submit,
}: {
  booking: Booking;
  capacity: number;
  slots: { n: number; live?: Campaign; next?: Campaign }[];
  busy: boolean;
  close: () => void;
  submit: Submit;
}) {
  const { campaign, request, copy } = booking;
  const initial = campaign ?? copy;
  const [place, setPlace] = useState(
    initial?.placement ??
      request?.placement ??
      (capacity ? "home" : "category"),
  );
  const [slot, chooseSlot] = useState(
    campaign?.slot ?? booking.slot ?? request?.slot ?? 1,
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [description, describe] = useState(initial?.description ?? "");
  const [destination, setUrl] = useState(initial?.destination ?? "");
  const selected = slots.find((s) => s.n === slot);
  const unavailable = place === "home" && !selected;
  const occupied =
    selected?.live && selected.live.id !== campaign?.id ? selected.live : null;
  const next =
    selected?.next && selected.next.id !== campaign?.id ? selected.next : null;
  const heading = campaign
    ? "Edit campaign"
    : copy
      ? "Duplicate campaign"
      : "New campaign";
  let hostname = "Your destination";
  try {
    hostname = new URL(destination).hostname || hostname;
  } catch {}
  const [mode, setMode] = useState<SponsorPublicationMode>(
    campaign ? "keep" : "now",
  );
  const [logo, setLogo] = useState(initial?.logo ?? "");
  const [issue, setIssue] = useState("");
  const [processing, setProcessing] = useState(false);
  const logoBusy = useRef(false);
  async function selectLogo(file: File | undefined) {
    if (!file || logoBusy.current) return;
    logoBusy.current = true;
    setProcessing(true);
    setIssue("");
    try {
      setLogo(await prepareSponsorLogo(file));
    } catch (error) {
      setIssue(
        error instanceof Error ? error.message : "Couldn’t prepare this logo.",
      );
    } finally {
      logoBusy.current = false;
      setProcessing(false);
    }
  }
  const previousDays = campaign
    ? Math.ceil(
        (Date.parse(campaign.ends_at) - Date.parse(campaign.starts_at)) /
          SPONSOR_DAY_MS,
      )
    : 0;
  const publishDays = validSponsorDuration(previousDays)
    ? previousDays
    : DEFAULT_SPONSOR_DAYS;
  const durations = [...new Set([1, 3, 7, 14, 30, 90, publishDays])].sort(
    (a, b) => a - b,
  );
  const actionLabel =
    mode === "now"
      ? "Publish now"
      : mode === "schedule"
        ? "Schedule campaign"
        : mode === "paused"
          ? "Save paused"
          : "Save changes";
  function save(data: FormData) {
    if (logoBusy.current) return;
    setIssue("");
    const payload: Record<string, unknown> = {
      action: "sponsor",
      id: campaign?.id,
      name: data.get("name"),
      description: data.get("description"),
      destination: data.get("destination"),
      slot: Number(data.get("slot")),
      placement: place,
      publication: mode,
      logo,
    };
    try {
      if (mode === "now")
        payload.duration_days = Number(data.get("duration_days"));
      if (mode === "schedule") {
        payload.starts_at = toSponsorUtc(data.get("starts_at"));
        payload.ends_at = toSponsorUtc(data.get("ends_at"));
      }
      void submit(payload);
    } catch (issue) {
      setIssue(
        issue instanceof Error ? issue.message : "Check the campaign dates.",
      );
    }
  }

  return (
    <form
      className="ad-desk"
      aria-label="Campaign editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !processing) save(new FormData(e.currentTarget));
      }}
    >
      <div className="ad-heading">
        <h2>{heading}</h2>
        <button type="button" className="button button-outline" onClick={close}>
          <X size={16} />
          Cancel
        </button>
      </div>
      <div className="ad-layout ad-compose">
        <aside className="ad-panel ad-preview" aria-label="Ad preview">
          <small>
            Sponsored · {placements[place as Placement]}{" "}
            {place === "home" && " · " + slotName(slot)}
          </small>
          <div className="ad-identity">
            <Logo src={logo} name={name} preview />
            <div>
              <h4>{name.trim() || "Sponsor name"}</h4>
              <small>{hostname}</small>
            </div>
          </div>
          {description && <p>{description}</p>}
          {campaign && (
            <small>
              Current status · {status(campaign, Date.now())} ·{" "}
              {dates(campaign)}
            </small>
          )}
        </aside>
        <div className="ad-panel ad-fields">
          <label className="field">
            <span>Sponsor name</span>
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
          </label>
          <label className="field">
            <span>HTTPS destination</span>
            <input
              type="url"
              name="destination"
              value={destination}
              placeholder="https://example.com"
              onChange={(e) => setUrl(e.target.value)}
              required
              maxLength={500}
            />
          </label>
          <label className="field ad-wide">
            <span>Description</span>
            <textarea
              name="description"
              value={description}
              maxLength={220}
              rows={3}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
          <div className="ad-wide ad-upload">
            <label className="button button-outline">
              <ImagePlus size={17} />
              {logo ? "Replace logo" : "Upload logo"}
              <input
                className="sr-only"
                type="file"
                aria-label="Optional logo"
                accept={SPONSOR_LOGO_ACCEPT}
                disabled={processing}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  void selectLogo(file);
                }}
              />
            </label>
            {logo && (
              <button
                type="button"
                className="button destructive"
                disabled={processing}
                onClick={() => {
                  setLogo("");
                  setIssue("");
                }}
              >
                Remove logo
              </button>
            )}
            <small>
              PNG, JPEG or WebP up to {SPONSOR_LOGO_SOURCE_BYTES / 1e6} MB and
              16 megapixels. Only the resized JPEG is saved.
            </small>
            {processing && <span role="status">Resizing logo…</span>}
          </div>
          <label className="field">
            <span>Placement</span>
            <select
              value={place}
              name="placement"
              onChange={(e) => setPlace(e.target.value)}
            >
              {Object.entries(placements).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {place === "home" && (
            <label className="field">
              <span>Homepage slot</span>
              <select
                value={slot}
                name="slot"
                required
                onChange={(e) => chooseSlot(+e.target.value)}
              >
                {unavailable && (
                  <option value={slot} disabled>
                    {slotName(slot)} · unavailable
                  </option>
                )}
                {slots.map((s) => (
                  <option key={s.n} value={s.n}>
                    {slotName(s.n)}
                    {s.n === 1 ? " · Featured" : ""} ·{" "}
                    {s.live?.name ?? (s.next ? "Scheduled" : "Available")}
                  </option>
                ))}
              </select>
            </label>
          )}
          {unavailable && (
            <small className="ad-wide">
              Choose an available slot, add a slot in Ad manager, or select
              another placement.
            </small>
          )}
          {place === "home" && (occupied || next) && (
            <div className="ad-reserved ad-wide">
              {occupied && (
                <p>
                  {occupied.name} runs until{" "}
                  {new Date(occupied.ends_at).toLocaleString()}.
                </p>
              )}
              {next && (
                <p>
                  {next.name} starts {new Date(next.starts_at).toLocaleString()}
                  .
                </p>
              )}
              Choose a different slot or schedule outside the booked time.
            </div>
          )}
          <label className="field">
            <span>Publishing</span>
            <select
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as SponsorPublicationMode)
              }
            >
              {campaign && (
                <option value="keep">Keep current status and dates</option>
              )}
              <option value="now">Publish now</option>
              <option value="schedule">Schedule</option>
              <option value="paused">Save paused</option>
            </select>
          </label>
          {mode === "now" && (
            <label className="field">
              <span>Show for</span>
              <select name="duration_days" defaultValue={publishDays}>
                {durations.map((days) => (
                  <option value={days} key={days}>
                    {days} {days === 1 ? "day" : "days"}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode === "schedule" && (
            <>
              <small className="ad-wide">
                Times use {Intl.DateTimeFormat().resolvedOptions().timeZone} and
                are saved in UTC.
              </small>
              <label className="field">
                <span>Start (your local time)</span>
                <input
                  type="datetime-local"
                  name="starts_at"
                  required
                  defaultValue={localSponsorTime(
                    campaign?.active
                      ? campaign.starts_at
                      : request?.requested_from,
                  )}
                />
              </label>
              <label className="field">
                <span>End (your local time)</span>
                <input
                  type="datetime-local"
                  name="ends_at"
                  required
                  defaultValue={localSponsorTime(
                    campaign?.active
                      ? campaign.ends_at
                      : request?.requested_until,
                  )}
                />
              </label>
            </>
          )}
          {mode === "paused" && (
            <small className="ad-wide">
              This ad stays private until you publish it.
            </small>
          )}
          {issue && (
            <p role="alert" className="form-error ad-wide">
              {issue}
            </p>
          )}
          <div className="ad-actions ad-wide">
            <button
              className="button button-primary"
              disabled={
                busy ||
                processing ||
                (unavailable && mode !== "paused") ||
                (!!occupied && mode === "now" && place === "home")
              }
              type="submit"
            >
              <Check size={17} />
              {actionLabel}
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={close}
            >
              Discard
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
