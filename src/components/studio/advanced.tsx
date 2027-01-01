"use client";
import {OutputName,namedFile} from "../output-name";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import type { PDFDocumentProxy, PageViewport } from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import {
  apply,
  listItems,
  type Action,
  type Item,
  type Point,
} from "./pdf-actions";
import {
  bounds,
  composeAdded,
  hitObject,
  moveObject,
  signatureBox,
  resizeMark,
  objectLabel,
  type AddedObject,
  type EditorSnapshot,
} from "./pdf-object-layer";
import { textLayer, type Run } from "./pdf-text";
import { save, Color, Range, errorText, type EditorProps } from "./common";
import {
  colorDraft,
  numberDraft,
  readEditDraft,
  writeEditDraft,
} from "./edit-draft";
import { safePdfDraftMarks } from "./pdf-edit-draft";
import { PdfExport } from "./pdf-export";
import { SignaturePad, type Ink } from "./signature";
import { Pages, starterDocument } from "./pdf-pages";
import { inspectFile } from "@/lib/files";
import {
  MousePointer2,
  Type,
  Highlighter,
  Pencil,
  Shapes,
  ImagePlus,
  Eraser,
  Link2,
  BookMarked,
  Signature,
  ScanText,
  Files,
  FolderOpen,
  FilePlus2,
  Trash2,
  Download,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
const groups = [
  { title: "Select", icon: MousePointer2, options: ["Select objects"] },
  { title: "Text", icon: Type, options: ["Edit text", "Add text"] },
  {
    title: "Highlight",
    icon: Highlighter,
    options: ["Highlight", "Underline", "StrikeOut", "Note"],
  },
  { title: "Draw", icon: Pencil, options: ["Freehand"] },
  { title: "Shapes", icon: Shapes, options: ["Box", "Line", "Arrow", "Check"] },
  { title: "Image", icon: ImagePlus, options: ["Image"] },
  { title: "Whiteout", icon: Eraser, options: ["Whiteout"] },
  { title: "Link", icon: Link2, options: ["Web link"] },
  { title: "Bookmarks", icon: BookMarked, options: ["Bookmarks"] },
  { title: "Sign", icon: Signature, options: ["Image"] },
  { title: "OCR", icon: ScanText, options: ["OCR"] },
];
const modes: Record<string, string> = {
  "pdf-editor": "Add text",
  "pdf-text-editor": "Edit text",
  "pdf-annotate": "Highlight",
  "pdf-logo": "Image",
  "pdf-whiteout": "Whiteout",
  "pdf-shapes": "Freehand",
  "pdf-bookmarks": "Bookmarks",
  "pdf-links": "Web link",
  "pdf-ocr": "OCR",
};
const tools = [
  "Select objects",
  "Add text",
  "Edit text",
  "Check",
  "Highlight",
  "Underline",
  "StrikeOut",
  "Note",
  "Image",
  "Whiteout",
  "Freehand",
  "Arrow",
  "Line",
  "Box",
  "Bookmarks",
  "Web link",
  "OCR",
];
const initial = (k: string) => (k === "Highlight" ? "#ffcc00" : "#5b34bd");
const labels: Record<string, string> = {
  "Edit text": "Edit original text",
  StrikeOut: "Strikethrough",
  Image: "Image or logo",
  OCR: "Searchable PDF",
};
const directions: Record<string, string> = {
  "Select objects":
    "Select or drag something you added in this session. Use the move buttons for precise changes.",
  "Edit text":
    "Tap a text object or choose one below. Replacement uses its current font and position. Check the result for overflow.",
  "Add text": "Tap a baseline on the page to place your text.",
  Check: "Tap the page to place a check mark.",
  Note: "Enter a comment, then tap the page. Open the saved note in a PDF viewer.",
  Whiteout:
    "Drag a white rectangle. This only covers content. Use a redaction tool to remove sensitive information.",
  Image:
    "Choose an image, then drag a placement box. The image keeps its aspect ratio.",
  Freehand: "Draw on the page. Each completed stroke is saved to this copy.",
  Bookmarks:
    "Add a bookmark to the current page. Rename or remove an entry from the outline.",
  "Web link":
    "Enter an address and drag a clickable rectangle. Choose an existing link to update it.",
  OCR: "English scans only. Pages containing selectable text are skipped. Review the output for recognition errors.",
};
type DocBytes = Uint8Array;
export default function Advanced({
  id,
  files,
  editDraftId,
  openFile,
  opening,
}: EditorProps) {
  const [signing, sign] = useState(id === "pdf-sign");
  const [signature, setSignature] = useState<Ink>();
  const [signatureWidth, widthForSignature] = useState(27);
  const [font, setFont] = useState("Sans");
  const [resize, setResize] = useState(100);
  const [colorOverride, setOverride] = useState(false);
  const merge = useRef<HTMLInputElement>(null);
  const [saved] = useState(() => readEditDraft(editDraftId));
  const [mode, select] = useState(() =>
      id === "pdf-sign"
        ? "Image"
        : typeof saved.mode === "string" && tools.includes(saved.mode)
          ? saved.mode
          : !files.length && id === "pdf-editor"
            ? "Edit text"
            : modes[id] || "Add text",
    ),
    [ink, tint] = useState(() => colorDraft(saved.ink, initial(modes[id]))),
    [size, setSize] = useState(() => numberDraft(saved.size, 6, 60, 16));
  const [page, go] = useState(0),
    [pages, total] = useState(0),
    [zoom, scale] = useState(() => numberDraft(saved.zoom, 1, 3, 1));
  const [model, setModel] = useState<EditorSnapshot>(),
    [history, track] = useState<EditorSnapshot[]>([]),
    [future, redoHistory] = useState<EditorSnapshot[]>([]);
  const bytes = model?.bytes;
  const [readyOutput, setReadyOutput] = useState<{
    snapshot: EditorSnapshot;
    bytes: DocBytes;
    page: number;
  }>();
  const [loadingDetails, inspect] = useState(false);
  const cache = useRef<{ snapshot: EditorSnapshot; bytes: DocBytes }>(null);
  const nextId = useRef(1);
  const [markId, selectMark] = useState(-1);
  const [markValue, editMarkValue] = useState("");
  const [filename,rename]=useState("");
  const [findText, setFindText] = useState("");
  const moveDraft = useRef<{ id: number; start: Point }>(null);
  const pageObjects =
    model?.objects.filter((entry) => entry.page === page) ?? [];
  const selectedMark = pageObjects.find((entry) => entry.id === markId);
  const [choice, choose] = useState(-1),
    [value, write] = useState(() =>
      typeof saved.value === "string"
        ? saved.value.slice(0, 2000)
        : id === "pdf-editor"
          ? "Approved"
          : "",
    ),
    [picture, image] = useState("");
  const [items, list] = useState<Item[]>([]),
    [runs, objects] = useState<Run[]>([]);
  const [busy, working] = useState("Opening file…"),
    [issue, warn] = useState(""),
    [notice, say] = useState("");
  const [recognizedText, setRecognizedText] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<PageViewport | null>(null),
    pdf = useRef<PDFDocumentProxy | null>(null);
  const draft = useRef<Point[]>([]),
    base = useRef<HTMLCanvasElement | null>(null),
    abort = useRef<AbortController | null>(null);
  const selecting = mode === "Select objects";
  const direct = mode === "Edit text",
    book = mode === "Bookmarks",
    url = mode === "Web link",
    ocr = mode === "OCR";
  const pointMode = ["Add text", "Note", "Check"].includes(mode);
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    setRecognizedText("");
    void (
      files[0] ? files[0].arrayBuffer() : starterDocument(id === "pdf-create")
    )
      .then(async (b) => {
        if (controller.signal.aborted) return;
        const bytes = new Uint8Array(b);
        const stored = safePdfDraftMarks(saved.marks);
        const restored: AddedObject[] = [];
        if (stored.length || typeof saved.page === "number") {
          const engine = await import("pdfjs-dist");
          engine.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url,
          ).toString();
          const task = engine.getDocument({
            data: bytes.slice(),
            useSystemFonts: true,
            useWasm: false,
          });
          try {
            const doc = await task.promise;
            if (doc.numPages > 0) {
              if (
                Number.isInteger(saved.page) &&
                typeof saved.page === "number" &&
                saved.page >= 0 &&
                saved.page < doc.numPages &&
                !controller.signal.aborted
              )
                go(saved.page);
              const geometries = new Map<number, PageViewport>();
              for (const mark of stored) {
                if (controller.signal.aborted || mark.page >= doc.numPages)
                  continue;
                if (!geometries.has(mark.page)) {
                  const sheet = await doc.getPage(mark.page + 1),
                    unit = sheet.getViewport({ scale: 1 });
                  geometries.set(
                    mark.page,
                    sheet.getViewport({
                      scale: 1200 / Math.max(unit.width, unit.height),
                    }),
                  );
                }
                restored.push({
                  ...mark,
                  geometry: geometries.get(mark.page)!,
                });
              }
            }
          } catch {
            /* Open the unchanged source if an older draft cannot be recovered. */
          } finally {
            await task.destroy().catch(() => {});
          }
        }
        if (!controller.signal.aborted) {
          setModel({ bytes, objects: restored });
          track([]);
          redoHistory([]);
          selectMark(-1);
          nextId.current = Math.max(0, ...restored.map((mark) => mark.id)) + 1;
        }
      })
      .catch(() => {
        warn("Could not read the file.");
        working("");
      });
    return () => controller.abort();
  }, [files, saved]);
  useEffect(() => {
    if (model)
      writeEditDraft(editDraftId, {
        mode,
        ink,
        size,
        page: model.sourcePages?.[page] ?? page,
        zoom,
        value: ["Add text", "Note"].includes(mode) ? value : "",
        // Recovery reopens the original file. Never restore layers to another sheet.
        marks: safePdfDraftMarks(
          model.objects.map((mark) => ({
            ...mark,
            page: model.sourcePages?.[mark.page] ?? mark.page,
          })),
        ),
      });
  }, [editDraftId, mode, ink, size, page, zoom, value, model]);
  useEffect(() => {
    if (!bytes || !model) return;
    const snapshot = model;
    let closed = false,
      task: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    view.current = null;
    setReadyOutput(undefined);
    draft.current = [];
    base.current = null;
    working("Preparing page…");
    warn("");
    void (async () => {
      const engine = await import("pdfjs-dist");
      if (closed) return;
      engine.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      const prepared =
        cache.current?.snapshot === snapshot
          ? cache.current.bytes
          : await composeAdded(snapshot);
      if (closed) return;
      task = engine.getDocument({
        data: prepared.slice(),
        useSystemFonts: true,
        useWasm: false,
      });
      const doc = await task.promise;
      if (closed) return;

      pdf.current = doc;
      total(doc.numPages);
      if (page >= doc.numPages) {
        go(doc.numPages - 1);
        return;
      }
      const sheet = await doc.getPage(page + 1),
        unit = sheet.getViewport({ scale: 1 });
      const v = sheet.getViewport({
        scale: 1200 / Math.max(unit.width, unit.height),
      });
      const back = document.createElement("canvas");
      back.width = Math.round(v.width);
      back.height = Math.round(v.height);
      if (closed) return;
      await sheet.render({ canvas: back, viewport: v }).promise;
      const annotations = await sheet.getAnnotations();
      for (const a of annotations) {
        if (a.subtype === "Text" && a.rect) {
          const [x, y] = v.convertToViewportPoint(a.rect[0], a.rect[3]);
          const c = back.getContext("2d")!;
          c.fillStyle = "#ffc329";
          c.fillRect(x, y, 25, 25);
          c.fillStyle = "#33240a";
          c.font = "bold 19px Arial";
          c.fillText("≡", x + 7, y + 18);
        }
      }
      if (closed || !canvas.current) return;
      base.current = back;
      view.current = v;
      const target = canvas.current;
      target.width = back.width;
      target.height = back.height;
      target.getContext("2d")!.drawImage(back, 0, 0);
      if (!closed) setReadyOutput({ snapshot, bytes: prepared, page });
    })()
      .catch((e) => {
        if (!closed) warn(errorText(e));
      })
      .finally(() => {
        if (!closed) working("");
      });
    return () => {
      closed = true;
      pdf.current = null;
      void task?.destroy().catch(() => {});
    };
  }, [model, bytes, page]);

  // Inspector data is independent of the rendered page. Switching drawing
  // tools must never invalidate the canvas or drop a pointer stroke.
  useEffect(() => {
    let closed = false;
    choose(-1);
    setResize(100);
    setOverride(false);
    list([]);
    objects([]);
    if (!bytes || !(direct || book || url)) {
      inspect(false);
      return;
    }
    inspect(true);
    void (async () => {
      if (direct) {
        const result = await textLayer(bytes, page);
        if (closed) return;
        objects(result.runs);
        if (result.runs.length) {
          choose(result.runs[0].id);
          write(result.runs[0].text);
        } else write("");
      }
      if (book || url) {
        const doc = await PDFDocument.load(bytes);
        if (!closed) list(listItems(doc, page, book));
      }
    })()
      .catch((e) => {
        if (!closed) warn(errorText(e));
      })
      .finally(() => {
        if (!closed) inspect(false);
      });
    return () => {
      closed = true;
    };
  }, [bytes, page, direct, book, url]);
  useEffect(() => {
    const c = canvas.current,
      v = view.current;
    if (!c || !v || !base.current) return;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(base.current, 0, 0);
    if (selecting && selectedMark) {
      highlightMark(ctx, c, selectedMark);
    }
    if (!direct) return;
    for (const run of runs) {
      const [x, y] = v.convertToViewportPoint(run.bounds[0], run.bounds[1]),
        [r, t] = v.convertToViewportPoint(run.bounds[2], run.bounds[3]);
      ctx.strokeStyle = run.id === choice ? "#7532ea" : "#9172dc80";
      ctx.lineWidth = run.id === choice ? 3 : 1;
      ctx.strokeRect(x, y, r - x, t - y);
    }
  }, [direct, choice, runs, selecting, selectedMark, busy]);
  function highlightMark(
    ctx: CanvasRenderingContext2D,
    c: HTMLCanvasElement,
    mark: AddedObject,
  ) {
    const [l, t, r, b] = bounds(mark);
    ctx.save();
    ctx.strokeStyle = "#7532ea";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 3]);
    ctx.strokeRect(
      l * c.width - 5,
      t * c.height - 5,
      (r - l) * c.width + 10,
      (b - t) * c.height + 10,
    );
    ctx.restore();
  }
  function focusMark(obj?: AddedObject) {
    selectMark(obj?.id ?? -1);
    editMarkValue(obj?.action.value ?? "");
  }
  function remember(next: EditorSnapshot) {
    if (!model) return;
    track((previous) => {
      const steps = [...previous, model].slice(-8);
      const weight = () =>
        [...new Set(steps.map((step) => step.bytes))].reduce(
          (total, b) => total + b.length,
          0,
        ) +
        [
          ...new Set(
            steps.flatMap((step) =>
              step.objects.map((item) => item.action.picture).filter(Boolean),
            ),
          ),
        ].reduce((total, p) => total + (p?.length ?? 0), 0);
      while (steps.length > 1 && weight() > 70_000_000) steps.shift();
      return steps;
    });
    redoHistory([]);
    setModel(next);
  }
  async function stageObjects(objects: AddedObject[], message: string) {
    if (!model) return;
    if (objects.length > 150)
      throw Error("This session supports up to 150 added objects.");
    if (
      objects.reduce(
        (total, item) => total + (item.action.picture?.length ?? 0),
        0,
      ) > 35_000_000
    )
      throw Error("These images are too large for one editing session.");
    const next = { ...model, objects };
    const rendered = await composeAdded(next);
    if (rendered.length > Math.max(model.bytes.length + 35_000_000, 75_000_000))
      throw Error("This change adds too much data. Try a smaller image.");
    cache.current = { snapshot: next, bytes: rendered };
    remember(next);
    say(message);
  }
  async function reviseMark(
    replacement: AddedObject | undefined,
    mark: AddedObject | undefined = selectedMark,
  ) {
    if (!mark || busy || !model) return;
    working("Applying change…");
    warn("");
    try {
      const next = model.objects.flatMap((obj) =>
        obj.id !== mark.id ? [obj] : replacement ? [replacement] : [],
      );
      await stageObjects(
        next,
        replacement ? "Object updated." : "Object removed.",
      );
      focusMark(replacement);
    } catch (error) {
      warn(errorText(error));
    } finally {
      working("");
    }
  }
  function switchMode(k: string) {
    if (k === mode && !signing && k !== "Image") return;
    select(k);
    setSignature(undefined);
    sign(false);
    image("");
    choose(-1);
    write(k === "Add text" ? "Approved" : "");
    warn("");
    say("");
    tint(initial(k));
    draft.current = [];
    moveDraft.current = null;
    if (k !== "Select objects") focusMark(undefined);
  }
  function selectItem(index: number) {
    choose(index);
    setResize(100);
    setOverride(false);
    write(
      direct
        ? (runs.find((x) => x.id === index)?.text ?? "")
        : (items.find((x) => x.index === index)?.label ?? ""),
    );
  }
  async function commit(command: Action["command"], points: Point[] = []) {
    if (!bytes || !model || !pdf.current || !view.current || busy) return;
    const v = view.current,
      documentProxy = pdf.current;
    working("Applying change…");
    warn("");
    say("");
    try {
      if (!direct && !book && !url && !ocr) {
        if (signing) {
          if (!signature)
            throw Error("Draw, type or upload your signature first.");
          const [x, y] = points[0],
            [x2, y2] = points.at(-1)!;
          const custom = Math.abs(x2 - x) > 0.02 && Math.abs(y2 - y) > 0.01;
          points = signatureBox(
            [(x + x2) / 2, (y + y2) / 2],
            custom ? Math.abs(x2 - x) : signatureWidth / 100,
            signature.aspect,
            v,
            custom ? Math.abs(y2 - y) : 0.45,
          );
        }
        const entry: AddedObject = {
          id: nextId.current++,
          page,
          geometry: v,
          action: {
            kind: mode,
            points,
            value,
            ink,
            index: -1,
            command: "add",
            size,
            font,
            signature: signing,
            picture: signing
              ? signature?.data
              : mode === "Image"
                ? picture
                : undefined,
          },
        };
        await stageObjects(
          [...model.objects, entry],
          signing
            ? "Signature placed. Select it to move or resize."
            : "Object added. Use Select objects to change it.",
        );
        if (signing) focusMark(entry);
        return;
      }
      let changed: DocBytes,
        message = "";
      if (direct) {
        if (choice < 0) throw Error("Select an existing text object.");
        if (command === "edit" && !value.trim())
          throw Error("Use Delete text to remove this object.");
        const next = await textLayer(bytes, page, {
          id: choice,
          text: command === "remove" ? "" : value,
          ink: colorOverride ? ink : undefined,
          scale: resize / 100,
          anchor: runs.find((r) => r.id === choice)?.bounds,
        });
        if (command === "edit") {
          const check = await textLayer(next.bytes, page);
          if (!check.runs.some((r) => r.text.trim() === value.trim()))
            throw Error(
              "This font cannot encode the replacement. The original was kept.",
            );
        }
        changed = next.bytes;
      } else {
        const doc = await PDFDocument.load(bytes);
        if (ocr) {
          const engine = await import("./ocr");
          const signal = abort.current!.signal;
          setRecognizedText("");
          const result = await engine.recognize(
            doc,
            documentProxy,
            working,
            signal,
          );
          signal.throwIfAborted();
          setRecognizedText(result.text);
          message = result.message;
          if (!result.addedWords) {
            say(message);
            return;
          }
        } else
          await apply(doc, page, v, {
            kind: mode,
            points,
            value,
            ink,
            index: choice,
            command,
            size,
            picture,
          });
        changed = await doc.save();
      }
      const next = { ...model, bytes: changed };
      const rendered = await composeAdded(next);
      if (rendered.length > Math.max(bytes.length + 35_000_000, 75_000_000))
        throw Error("This change adds too much data. Try a smaller image.");
      cache.current = { snapshot: next, bytes: rendered };
      remember(next);
      say(message || "Change applied. Download to save your copy.");
      if (book || url) write("");
    } catch (e) {
      warn(errorText(e));
      if (base.current)
        canvas.current?.getContext("2d")?.drawImage(base.current, 0, 0);
    } finally {
      working("");
    }
  }
  async function insert(file?: File) {
    if (!file) return;
    warn("");
    image("");
    try {
      const { inspectRaster } = await import("@/engine/raster");
      await inspectRaster(file);
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas"),
        factor = Math.min(1, 1800 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * factor));
      c.height = Math.max(1, Math.round(img.height * factor));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      image(c.toDataURL("image/png"));
    } catch (e) {
      warn(errorText(e));
    }
  }
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || locked || !view.current || !base.current || book || ocr)
      return;
    const c = e.currentTarget,
      rect = c.getBoundingClientRect(),
      clamp = (a: number) => Math.min(1, Math.max(0, a));
    const p: Point = [
      clamp((e.clientX - rect.left) / rect.width),
      clamp((e.clientY - rect.top) / rect.height),
    ];
    if (selecting) {
      const ctx = c.getContext("2d")!;
      if (e.type === "pointerdown") {
        const match = hitObject(pageObjects, p);
        focusMark(match);
        if (match) {
          c.setPointerCapture(e.pointerId);
          moveDraft.current = { id: match.id, start: p };
        }
      } else if (moveDraft.current && c.hasPointerCapture(e.pointerId)) {
        const d = moveDraft.current,
          mark = pageObjects.find((obj) => obj.id === d.id);
        if (!mark) return;
        const dx = p[0] - d.start[0],
          dy = p[1] - d.start[1],
          moved = moveObject(mark, dx, dy);
        ctx.drawImage(base.current, 0, 0);
        highlightMark(ctx, c, e.type === "pointercancel" ? mark : moved);
        if (e.type === "pointerup" || e.type === "pointercancel") {
          c.releasePointerCapture(e.pointerId);
          moveDraft.current = null;
          if (e.type === "pointerup" && Math.hypot(dx, dy) > 0.002)
            void reviseMark(moved, mark);
        }
      }
      return;
    }
    if (e.type === "pointerdown") {
      if (direct) {
        const [x, y] = view.current.convertToPdfPoint(
          p[0] * c.width,
          p[1] * c.height,
        );
        const match = runs.find(
          ({ bounds: [l, b, r, t] }) =>
            x >= l - 2 && x <= r + 2 && y >= b - 2 && y <= t + 2,
        );
        if (match) selectItem(match.id);
        return;
      }
      if (url && choice !== -1) {
        warn("Select New entry before drawing another link.");
        return;
      }
      c.setPointerCapture(e.pointerId);
      draft.current = [p];
      return;
    }
    if (!draft.current.length || !c.hasPointerCapture(e.pointerId)) return;
    const ctx = c.getContext("2d")!,
      a = draft.current[0];
    ctx.drawImage(base.current, 0, 0);
    if (e.type === "pointercancel") {
      draft.current = [];
      return;
    }
    if (!pointMode) {
      if (mode === "Freehand") {
        if (draft.current.length < 1600) draft.current.push(p);
      } else draft.current = [a, p];
    }
    if (e.type === "pointerup") {
      c.releasePointerCapture(e.pointerId);
      void commit("add", draft.current);
      draft.current = [];
      return;
    }
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (["Freehand", "Line", "Arrow"].includes(mode)) {
      ctx.moveTo(a[0] * c.width, a[1] * c.height);
      for (const pt of draft.current)
        ctx.lineTo(pt[0] * c.width, pt[1] * c.height);
    } else if (!pointMode)
      ctx.rect(
        a[0] * c.width,
        a[1] * c.height,
        (p[0] - a[0]) * c.width,
        (p[1] - a[1]) * c.height,
      );
    ctx.stroke();
    ctx.restore();
  }
  async function arrangeObject(kind: "duplicate" | "front" | "back") {
    if (!selectedMark || !model || busy) return;
    working("Updating layers…");
    warn("");
    try {
      const others = model.objects.filter((o) => o.id !== selectedMark.id);
      const mark =
        kind === "duplicate"
          ? { ...moveObject(selectedMark, 0.035, 0.035), id: nextId.current++ }
          : selectedMark;
      const objects =
        kind === "duplicate"
          ? [...model.objects, mark]
          : kind === "front"
            ? [...others, mark]
            : [mark, ...others];
      await stageObjects(
        objects,
        kind === "duplicate" ? "Layer duplicated." : "Layer order updated.",
      );
      focusMark(mark);
    } catch (e) {
      warn(errorText(e));
    } finally {
      working("");
    }
  }
  async function pagesChange(
    kind: "append" | "delete" | "blank" | "copy" | "earlier" | "later",
    file?: File,
  ) {
    if (!model || !bytes || busy) return;
    if (
      kind === "delete" &&
      !window.confirm("Delete page " + (page + 1) + " from this working copy?")
    )
      return;
    working("Updating pages…");
    warn("");
    say("");
    try {
      const doc = await PDFDocument.load(bytes);
      let objects = model.objects;
      const sourcePages = model.sourcePages?.slice() ?? doc.getPageIndices();
      let target = page;
      let message = "Pages added.";
      if (kind === "append" && file) {
        if ((await inspectFile(file)).format !== "PDF")
          throw Error("Select a valid PDF.");
        const extra = await PDFDocument.load(await file.arrayBuffer());
        target = doc.getPageCount();
        const copies = await doc.copyPages(extra, extra.getPageIndices());
        copies.forEach((p) => doc.addPage(p));
        copies.forEach(() => sourcePages.push(-1));
      } else if (kind === "blank") {
        const { width, height } = doc.getPage(page).getSize();
        target = doc.getPageCount();
        doc.addPage([width, height]);
        sourcePages.push(-1);
      } else if (kind === "copy") {
        if (doc.getForm().getFields().length)
          throw Error(
            "Page duplication is unavailable for forms with shared fields.",
          );
        if (objects.length + pageObjects.length > 150)
          throw Error("Remove some added objects before duplicating the page.");
        const [copy] = await doc.copyPages(doc, [page]);
        target = page + 1;
        doc.insertPage(target, copy);
        sourcePages.splice(target, 0, -1);
        objects = [
          ...objects.map((o) =>
            o.page > page ? { ...o, page: o.page + 1 } : o,
          ),
          ...pageObjects.map((o) => ({
            ...o,
            page: target,
            id: nextId.current++,
          })),
        ];
        message = "Page and its layers duplicated.";
      } else if (kind === "earlier" || kind === "later") {
        target = page + (kind === "earlier" ? -1 : 1);
        if (target < 0 || target >= pages) return;
        const sheet = doc.getPage(page);
        doc.removePage(page);
        doc.insertPage(target, sheet);
        [sourcePages[page], sourcePages[target]] = [
          sourcePages[target],
          sourcePages[page],
        ];
        objects = objects.map((o) =>
          o.page === page
            ? { ...o, page: target }
            : o.page === target
              ? { ...o, page }
              : o,
        );
        message = "Page moved to position " + (target + 1) + ".";
      } else if (kind === "delete" && pages > 1) {
        doc.removePage(page);
        sourcePages.splice(page, 1);
        objects = objects
          .filter((o) => o.page !== page)
          .map((o) => (o.page > page ? { ...o, page: o.page - 1 } : o));
        target = Math.min(page, doc.getPageCount() - 1);
      } else return;
      remember({ bytes: await doc.save(), objects, sourcePages });
      go(target);
      focusMark(undefined);
      say(kind === "delete" ? "Page deleted. Undo to restore." : message);
    } catch (e) {
      warn(errorText(e));
    } finally {
      working("");
    }
  }
  const group = groups.find(
    (g) => g.options.includes(mode) && (g.title === "Sign") === signing,
  );
  const downloadBytes =
    readyOutput?.snapshot === model && readyOutput?.page === page
      ? readyOutput.bytes
      : undefined;
  // There can be a render between committing an edit and starting PDF.js.
  // Keep input locked until the displayed page matches this exact revision.
  const unplaced =
    !!signature &&
    !model?.objects.some(
      (o) => o.action.signature && o.action.picture === signature.data,
    );
  const unsigned =
    id === "pdf-sign" && !model?.objects.some((o) => o.action.signature);
  const pending =
    !!opening || !!busy || loadingDetails || (!issue && !downloadBytes);
  const locked = pending || !pages;
  const entries = direct
    ? runs.map((r) => ({ index: r.id, label: r.text, level: 0 }))
    : items;
  const matches =
    direct && findText.trim()
      ? runs.filter((r) =>
          r.text.toLowerCase().includes(findText.trim().toLowerCase()),
        )
      : [];
  return (
    <div className="pdf-editor lab" aria-busy={pending}>
      <div className="editor-tools" role="group" aria-label="PDF tools">
        {openFile && (
          <button className="open-doc" type="button" onClick={openFile}>
            <FolderOpen size={17} />
            Open PDF
          </button>
        )}
        {groups.map((g) => (
          <button
            type="button"
            key={g.title}
            aria-pressed={g === group}
            disabled={locked}
            onClick={() => {
              if (g.title === "Sign" && signing) return;
              switchMode(g.options[0]);
              sign(g.title === "Sign");
            }}
          >
            <g.icon size={17} />
            {g.title}
          </button>
        ))}
      </div>
      <div className="visual-row pdf-bar">
        <label className="field pdf-mode-select">
          <span className="sr-only">Editing tool</span>
          <select
            aria-label="Editing tool"
            value={signing ? "Signature" : mode}
            disabled={locked}
            onChange={(e) => {
              const k = e.target.value;
              switchMode(k === "Signature" ? "Image" : k);
              sign(k === "Signature");
            }}
          >
            <option value="Signature">Signature</option>
            {tools.map((t) => (
              <option key={t} value={t}>
                {labels[t] ?? t}
              </option>
            ))}
          </select>
        </label>
        <select
          aria-label="Page number"
          value={page}
          disabled={locked}
          onChange={(e) => {
            go(+e.target.value);
            say("");
            focusMark(undefined);
          }}
        >
          {Array.from({ length: pages }, (_, i) => (
            <option key={i} value={i}>
              Page {i + 1} / {pages}
            </option>
          ))}
        </select>
        <button
          className="icon-button"
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => scale(zoom - 0.5)}
        >
          <ZoomOut size={18} />
        </button>
        <button
          className="icon-button"
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => scale(zoom + 0.5)}
        >
          <ZoomIn size={18} />
        </button>
        <button
          className="button button-outline"
          disabled={locked || !history.length}
          onClick={() => {
            if (!model || !history.length) return;
            redoHistory([model, ...future]);
            setModel(history.at(-1));
            track(history.slice(0, -1));
            say("Change undone.");
            focusMark(undefined);
          }}
        >
          <Undo2 size={16} />
          Undo
        </button>
        <button
          className="button button-outline"
          disabled={locked || !future.length}
          onClick={() => {
            if (!model || !future.length) return;
            track([...history, model]);
            setModel(future[0]);
            redoHistory(future.slice(1));
            say("Change restored.");
            focusMark(undefined);
          }}
        >
          <Redo2 size={16} />
          Redo
        </button>
        <input
          type="file"
          aria-label="Append PDF"
          accept=".pdf"
          hidden
          ref={merge}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void pagesChange("append", f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="button button-outline append-pdf"
          disabled={locked}
          onClick={() => merge.current?.click()}
        >
          <Files size={17} />
          Merge PDF
        </button>
        <PdfExport
          filename={filename}
          doc={readyOutput ? pdf.current : null}
          page={page}
          bytes={downloadBytes}
          disabled={locked || !downloadBytes || unsigned || unplaced}
        />
        <button
          className="button button-primary"
          disabled={locked || !downloadBytes || unsigned || unplaced}
          title={
            unplaced || unsigned
              ? "Place a signature before downloading"
              : "Download the edited document"
          }
          onClick={() => {
            if (downloadBytes && !unsigned && !unplaced)
              save(
                namedFile(filename,"edited.pdf"),
                new Blob([new Uint8Array(downloadBytes)], {
                  type: "application/pdf",
                }),
              );
          }}
        >
          <Download size={16} />
          Download PDF
        </button>
      </div>
      {issue && (
        <p role="alert" className="form-error">
          {issue}
        </p>
      )}
      <div className="edit-surface">
        <Pages
          doc={readyOutput ? pdf.current : null}
          page={page}
          total={pages}
          locked={locked}
          go={(i) => {
            go(i);
            say("");
            focusMark(undefined);
          }}
        />
        <div className="page-frame" aria-busy={pending}>
          <canvas
            aria-label="PDF page preview"
            ref={canvas}
            style={{
              width: zoom === 1 ? "auto" : 100 * zoom + "%",
              maxHeight: zoom === 1 ? "100%" : "none",
              maxWidth: zoom === 1 ? "100%" : "none",
              touchAction: book || ocr || direct || pointMode ? "auto" : "none",
            }}
            onPointerDown={draw}
            onPointerMove={draw}
            onPointerUp={draw}
            onPointerCancel={draw}
          />
        </div>
        <fieldset disabled={locked} className="lab">
          <OutputName value={filename} set={rename} example="edited"/>
          <strong>{group?.title ?? mode}</strong>
          {(busy || notice) && (
            <small className="editor-status" role="status">
              {busy || notice}
            </small>
          )}
          {group && group.options.length > 1 && (
            <div className="mode-options">
              {group.options.map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={mode === k}
                  onClick={() => switchMode(k)}
                >
                  {k === "Edit text"
                    ? "Existing"
                    : k === "Add text"
                      ? "New text"
                      : (labels[k] ?? k)}
                </button>
              ))}
            </div>
          )}
          {signing && selectedMark?.action.signature && (
            <button
              type="button"
              className="button button-outline"
              onClick={() => switchMode("Select objects")}
            >
              Move or resize signature
            </button>
          )}
          {signing && (
            <SignaturePad
              dedicated={id === "pdf-sign"}
              onInk={setSignature}
              signature={signature}
              place={() =>
                void commit("add", [[0.94 - signatureWidth / 200, 0.86]])
              }
              width={signatureWidth}
              setWidth={widthForSignature}
            />
          )}
          {mode === "Add text" && (
            <label className="field">
              Font
              <select value={font} onChange={(e) => setFont(e.target.value)}>
                {["Sans", "Bold", "Serif", "Mono"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {selecting && (
            <>
              <label className="field">
                <span>Added objects on this page</span>
                <select
                  value={markId}
                  onChange={(e) =>
                    focusMark(
                      pageObjects.find((obj) => obj.id === +e.target.value),
                    )
                  }
                >
                  <option value={-1}>Choose an object</option>
                  {pageObjects.map((obj) => (
                    <option key={obj.id} value={obj.id}>
                      {objectLabel(obj)}
                    </option>
                  ))}
                </select>
              </label>
              {!pageObjects.length && <p>No added objects on this page yet.</p>}
              {selectedMark && (
                <>
                  <div className="pro-controls">
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => void arrangeObject("duplicate")}
                    >
                      Duplicate layer
                    </button>
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={selectedMark === pageObjects.at(-1)}
                      onClick={() => void arrangeObject("front")}
                    >
                      Bring forward to top
                    </button>
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={selectedMark === pageObjects[0]}
                      onClick={() => void arrangeObject("back")}
                    >
                      Send to back
                    </button>
                  </div>
                  {["Add text", "Note"].includes(selectedMark.action.kind) && (
                    <>
                      <label className="field">
                        <span>
                          {selectedMark.action.kind === "Note"
                            ? "Edit comment"
                            : "Edit added text"}
                        </span>
                        <input
                          value={markValue}
                          maxLength={2000}
                          onChange={(e) => editMarkValue(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() =>
                          void reviseMark({
                            ...selectedMark,
                            action: {
                              ...selectedMark.action,
                              value: markValue,
                            },
                          })
                        }
                      >
                        Save object text
                      </button>
                    </>
                  )}
                  {["Image", "Box", "Highlight", "Whiteout"].includes(
                    selectedMark.action.kind,
                  ) && (
                    <div className="mode-options">
                      {[0.8, 1.25].map((k) => (
                        <button
                          type="button"
                          key={k}
                          onClick={() =>
                            void reviseMark(resizeMark(selectedMark, k))
                          }
                        >
                          {k < 1 ? "Smaller" : "Larger"}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="visual-row">
                    {(
                      [
                        [0, -0.01, "up"],
                        [-0.01, 0, "left"],
                        [0.01, 0, "right"],
                        [0, 0.01, "down"],
                      ] as const
                    ).map(([dx, dy, direction]) => (
                      <button
                        type="button"
                        key={direction}
                        className="button button-outline"
                        onClick={() =>
                          void reviseMark(moveObject(selectedMark, dx, dy))
                        }
                      >
                        Move {direction}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="button destructive"
                    onClick={() => void reviseMark(undefined)}
                  >
                    Delete object
                  </button>
                </>
              )}
            </>
          )}
          {direct && runs.length > 0 && (
            <div className="pro-find">
              <label className="field">
                Find on page
                <input
                  type="search"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                />
              </label>
              {findText.trim() && (
                <div className="visual-row">
                  <small role="status">{matches.length} matching blocks</small>
                  <button
                    className="button button-outline"
                    type="button"
                    disabled={!matches.length}
                    onClick={() =>
                      selectItem(
                        matches[
                          (matches.findIndex((r) => r.id === choice) + 1) %
                            matches.length
                        ].id,
                      )
                    }
                  >
                    Next match
                  </button>
                </div>
              )}
            </div>
          )}
          {(book || url || direct) && (
            <label className="field">
              {direct
                ? "Text on page"
                : book
                  ? "Document outline"
                  : "Links on this page"}
              <select
                value={choice}
                onChange={(e) => selectItem(+e.target.value)}
              >
                {!direct && <option value={-1}>New entry</option>}
                {entries.map((item) => (
                  <option key={item.index} value={item.index}>
                    {"· ".repeat(item.level)}
                    {item.label.slice(0, 90)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {direct && !entries.length && !pending && (
            <p>No editable page text found. Use OCR on image-only scans.</p>
          )}
          {(direct ||
            book ||
            url ||
            mode === "Add text" ||
            mode === "Note") && (
            <label className="field">
              {direct
                ? "Replacement"
                : book
                  ? "Bookmark title"
                  : url
                    ? "Web address"
                    : mode === "Note"
                      ? "Comment"
                      : "New text"}
              <textarea
                rows={direct ? 3 : 2}
                value={value}
                disabled={direct && choice === -1}
                placeholder={url ? "https://example.com" : ""}
                maxLength={2000}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          )}
          {mode === "Image" && !signing && (
            <>
              <label className="field">
                Logo or image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void insert(e.target.files?.[0])}
                />
              </label>
              {picture && (
                <img
                  src={picture}
                  alt="Selected logo"
                  style={{ maxHeight: 65, maxWidth: "100%" }}
                />
              )}
            </>
          )}
          {mode === "Add text" ||
          ["Freehand", "Box", "Line", "Arrow"].includes(mode) ? (
            <Range
              name={mode === "Add text" ? "Font size" : "Stroke weight"}
              min={6}
              max={60}
              value={size}
              onChange={setSize}
            />
          ) : null}
          {!book &&
            !direct &&
            !ocr &&
            !["Image", "Whiteout", "Note", "Select objects"].includes(mode) && (
              <Color name="Color" value={ink} onChange={tint} />
            )}
          {direct && entries.length > 0 && (
            <Range
              name="Text scale"
              value={resize}
              onChange={setResize}
              min={50}
              max={300}
              unit="%"
            />
          )}
          {(direct ||
            [
              "Add text",
              "Freehand",
              "Highlight",
              "Line",
              "Box",
              "Arrow",
            ].includes(mode)) && (
            <div className="ink-colors">
              {[
                "#6747eb",
                "#e8729a",
                "#ffbe38",
                "#12ba9c",
                "#202333",
                "#ffffff",
              ].map((c) => (
                <button
                  type="button"
                  key={c}
                  style={{ background: c }}
                  aria-label={"Set color " + c}
                  aria-pressed={ink === c && (!direct || colorOverride)}
                  onClick={() => {
                    tint(c);
                    setOverride(true);
                  }}
                />
              ))}
            </div>
          )}
          {book && choice < 0 && (
            <button
              className="button button-primary"
              onClick={() => void commit("add")}
            >
              Add bookmark
            </button>
          )}
          {(book || direct || url) && choice >= 0 && (
            <div className="visual-row">
              <button
                className="button button-primary"
                onClick={() => void commit("edit")}
              >
                {direct
                  ? "Replace text"
                  : book
                    ? "Rename bookmark"
                    : "Update link"}
              </button>
              <button
                className="button destructive"
                onClick={() => void commit("remove")}
              >
                {direct
                  ? "Delete text"
                  : book
                    ? "Remove branch"
                    : "Remove link"}
              </button>
            </div>
          )}
          {ocr && (
            <div className="visual-row">
              <button
                className="button button-primary"
                onClick={() => void commit("add")}
              >
                Recognize English text
              </button>
              {recognizedText && (
                <button
                  className="button button-outline"
                  onClick={() =>
                    save(
                      "recognized-text.txt",
                      new Blob([recognizedText], {
                        type: "text/plain;charset=utf-8",
                      }),
                    )
                  }
                >
                  Download recognized text
                </button>
              )}
            </div>
          )}
          {!signing && (
            <small>
              {directions[mode] ??
                "Drag from one corner to the other to mark a region."}
            </small>
          )}
          <div className="document-actions">
            <strong>Document</strong>
            <small>
              {files[0]?.name ??
                (id === "pdf-create"
                  ? "New document"
                  : "Project brief · Editable example")}{" "}
              · {pages} {pages === 1 ? "page" : "pages"}
            </small>
            <button
              type="button"
              className="button button-outline"
              onClick={() => void pagesChange("blank")}
            >
              <FilePlus2 size={16} />
              Add blank page
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={() => void pagesChange("copy")}
            >
              Duplicate page
            </button>
            <div className="pro-controls">
              <button
                type="button"
                className="button button-outline"
                disabled={!page}
                onClick={() => void pagesChange("earlier")}
              >
                Move page earlier
              </button>
              <button
                type="button"
                className="button button-outline"
                disabled={page + 1 >= pages}
                onClick={() => void pagesChange("later")}
              >
                Move page later
              </button>
            </div>
            <button
              type="button"
              className="button destructive"
              disabled={pages <= 1}
              onClick={() => void pagesChange("delete")}
            >
              <Trash2 size={16} />
              Delete page
            </button>
          </div>
        </fieldset>
      </div>
    </div>
  );
}
