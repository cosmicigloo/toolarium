"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Highlighter,
  Loader2,
  Lock,
  MousePointer2,
  PenLine,
  Redo2,
  Signature,
  SquarePen,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { PdfWebPromo } from "@/components/tools/pdf-web-promo";
import { Busy, Notice } from "@/components/tools/ui";
import { canvasToBlob, createCanvas, get2dContext } from "@/lib/image";
import { destroyPdf, isPdfPasswordError, loadPdf, type PdfDocumentProxy } from "@/lib/pdfjs";
import { loadPdfLib, pdfBlob, savePdfBytes } from "@/lib/pdf-lib";
import { clamp, downloadBlob, errorMessage, isPdfFile, outputFilename } from "@/lib/utils";

type Pt = { x: number; y: number };

type TextAnn = { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; color: string };
type HighlightAnn = { id: string; type: "highlight"; x: number; y: number; width: number; height: number; color: string };
type PenAnn = { id: string; type: "pen"; points: Pt[]; color: string; width: number };
type SignatureAnn = { id: string; type: "signature"; x: number; y: number; width: number; height: number; dataUrl: string };
type Annotation = TextAnn | HighlightAnn | PenAnn | SignatureAnn;

type PageAnnotations = Record<number, Annotation[]>;

type EditorState = { present: PageAnnotations; past: PageAnnotations[]; future: PageAnnotations[] };
type EditorAction =
  | { type: "commit"; next: PageAnnotations }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset" };

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "commit":
      return { present: action.next, past: [...state.past.slice(-59), state.present], future: [] };
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return { present: previous, past: state.past.slice(0, -1), future: [state.present, ...state.future] };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return { present: next, past: [...state.past, state.present], future: rest };
    }
    case "reset":
      return { present: {}, past: [], future: [] };
    default:
      return state;
  }
}

type Tool = "select" | "text" | "highlight" | "pen" | "signature";

type DragState =
  | { mode: "move"; id: string; start: Pt; current: Pt; base: Annotation }
  | { mode: "draw-highlight"; start: Pt; current: Pt }
  | { mode: "draw-pen"; start: Pt; current: Pt; points: Pt[] };

const TOOL_COLORS: Record<Exclude<Tool, "select" | "signature">, string[]> = {
  text: ["#111827", "#6B4BFF", "#DC2626", "#047857", "#1D4ED8"],
  highlight: ["#FDE047", "#86EFAC", "#93C5FD", "#F9A8D4", "#FDBA74"],
  pen: ["#111827", "#6B4BFF", "#DC2626", "#047857", "#1D4ED8"],
};

const DEFAULT_COLOR: Record<Exclude<Tool, "select" | "signature">, string> = {
  text: "#111827",
  highlight: "#FDE047",
  pen: "#6B4BFF",
};

function makeId(): string {
  return `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function pathFromPoints(points: Pt[]): string {
  if (points.length === 0) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(5)} ${point.y.toFixed(5)}`).join(" ");
}

function shiftAnnotation(ann: Annotation, dx: number, dy: number): Annotation {
  switch (ann.type) {
    case "text":
      return { ...ann, x: clamp(ann.x + dx, 0, 0.98), y: clamp(ann.y + dy, 0, 0.97) };
    case "highlight":
      return {
        ...ann,
        x: clamp(ann.x + dx, 0, Math.max(0, 1 - ann.width)),
        y: clamp(ann.y + dy, 0, Math.max(0, 1 - ann.height)),
      };
    case "signature":
      return {
        ...ann,
        x: clamp(ann.x + dx, 0, Math.max(0, 1 - ann.width)),
        y: clamp(ann.y + dy, 0, Math.max(0, 1 - ann.height)),
      };
    case "pen":
      return {
        ...ann,
        points: ann.points.map((point) => ({ x: clamp(point.x + dx, 0, 1), y: clamp(point.y + dy, 0, 1) })),
      };
    default:
      return ann;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A signature image could not be loaded."));
    image.src = src;
  });
}

async function drawAnnotations(
  context: CanvasRenderingContext2D,
  annotations: Annotation[],
  width: number,
  height: number,
  images: Map<string, HTMLImageElement>,
): Promise<void> {
  for (const ann of annotations) {
    if (ann.type === "highlight") {
      context.save();
      context.globalAlpha = 0.38;
      context.fillStyle = ann.color;
      context.fillRect(ann.x * width, ann.y * height, ann.width * width, ann.height * height);
      context.restore();
    } else if (ann.type === "text") {
      context.save();
      context.fillStyle = ann.color;
      context.textBaseline = "top";
      context.font = `600 ${Math.max(8, ann.fontSize * height)}px Arial, Helvetica, sans-serif`;
      const lines = ann.text.split("\n");
      const lineHeight = ann.fontSize * height * 1.18;
      lines.forEach((line, index) => {
        context.fillText(line, ann.x * width, ann.y * height + index * lineHeight);
      });
      context.restore();
    } else if (ann.type === "pen") {
      if (ann.points.length < 2) continue;
      context.save();
      context.strokeStyle = ann.color;
      context.lineWidth = Math.max(1, ann.width * width);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      ann.points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x * width, point.y * height);
        else context.lineTo(point.x * width, point.y * height);
      });
      context.stroke();
      context.restore();
    } else if (ann.type === "signature") {
      const image = images.get(ann.dataUrl);
      if (image) {
        context.drawImage(image, ann.x * width, ann.y * height, ann.width * width, ann.height * height);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Signature pad                                                      */
/* ------------------------------------------------------------------ */

function SignaturePad({ onSave }: { onSave: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<Pt | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setup = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 720;
    canvas.height = 240;
    const ctx = get2dContext(canvas);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  }, []);

  useEffect(() => {
    setup();
  }, [setup]);

  function pos(event: React.PointerEvent<HTMLCanvasElement>): Pt {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function down(event: React.PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const point = pos(event);
    lastRef.current = point;
    const ctx = get2dContext(canvas);
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
    setHasInk(true);
    setError(null);
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const last = lastRef.current;
    if (!canvas || !last) return;
    const point = pos(event);
    const ctx = get2dContext(canvas);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastRef.current = point;
  }

  function up() {
    drawingRef.current = false;
    lastRef.current = null;
  }

  function saveDrawn() {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) {
      setError("Draw your signature first.");
      return;
    }
    onSave(canvas.toDataURL("image/png"));
  }

  function saveTyped() {
    const name = typed.trim();
    if (!name) {
      setError("Type your name first.");
      return;
    }
    const canvas = createCanvas(720, 240);
    const ctx = get2dContext(canvas);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let fontSize = 108;
    do {
      ctx.font = `italic 600 ${fontSize}px "Segoe Script", "Brush Script MT", "Comic Sans MS", cursive`;
      if (ctx.measureText(name).width <= canvas.width - 60) break;
      fontSize -= 6;
    } while (fontSize > 36);
    ctx.fillText(name, canvas.width / 2, canvas.height / 2 + 6, canvas.width - 40);
    onSave(canvas.toDataURL("image/png"));
  }

  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-ink">Draw your signature</p>
        <button type="button" onClick={setup} className="btn btn-ghost btn-sm">
          Clear pad
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="mt-2 block aspect-[3/1] w-full touch-none cursor-crosshair rounded-xl border border-dashed border-line-strong bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        aria-label="Signature drawing pad"
        data-testid="signature-pad"
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={saveDrawn} className="btn btn-cosmic btn-sm" disabled={!hasInk}>
          <Signature size={14} aria-hidden="true" /> Use drawn signature
        </button>
        <span className="text-[0.75rem] text-ink-3">or</span>
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder="Type your name"
          className="input input-sm w-40 flex-1"
          aria-label="Type a signature"
        />
        <button type="button" onClick={saveTyped} className="btn btn-secondary btn-sm">
          Use typed
        </button>
      </div>
      {error ? <p className="mt-2 text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PDF Editor                                                         */
/* ------------------------------------------------------------------ */

export function PdfEditor() {
  const [fileName, setFileName] = useState("");
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [pdf, setPdf] = useState<PdfDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const [rendering, setRendering] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [toolColor, setToolColor] = useState("#111827");
  const [textValue, setTextValue] = useState("Approved");
  const [fontSize, setFontSize] = useState(0.035);
  const [signature, setSignature] = useState<string | null>(null);
  const [editingSignature, setEditingSignature] = useState(false);
  const [signatureHint, setSignatureHint] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [exporting, setExporting] = useState(false);

  const [editor, dispatch] = useReducer(editorReducer, { present: {}, past: [], future: [] });
  const annotations = editor.present;

  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<PdfDocumentProxy | null>(null);
  const passwordRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    pdfRef.current = pdf;
  }, [pdf]);

  useEffect(() => {
    return () => {
      void destroyPdf(pdfRef.current);
    };
  }, []);

  useEffect(() => {
    const node = canvasWrapRef.current;
    if (!node) return;
    const update = () => setContainerWidth(Math.max(200, Math.floor(node.clientWidth - 4)));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [pdf]);

  const openBytes = useCallback(async (bytes: Uint8Array, name: string, pwd?: string) => {
    setLoading(true);
    setError(null);
    setPasswordError(null);
    try {
      const doc = await loadPdf(bytes, { password: pwd });
      try {
        // Validate with pdf-lib too so export is guaranteed to work.
        await loadPdfLib(bytes.slice(), pwd);
      } catch (libError) {
        await destroyPdf(doc);
        throw libError;
      }
      await destroyPdf(pdfRef.current);
      pdfRef.current = doc;
      passwordRef.current = pwd;
      setPdf(doc);
      setFileName(name);
      setFileBytes(bytes);
      setNeedsPassword(false);
      setPassword("");
      setPageNumber(1);
      setTool("select");
      setSelectedId(null);
      setSignature(null);
      setEditingSignature(false);
      dispatch({ type: "reset" });
    } catch (err) {
      if (isPdfPasswordError(err)) {
        setNeedsPassword(true);
        setFileName(name);
        setFileBytes(bytes);
        const message = errorMessage(err, "");
        const wrong = /incorrect/i.test(message) || (err as { code?: number })?.code === 2;
        setPasswordError(wrong ? "That password didn’t work. Try again." : null);
      } else {
        const message = errorMessage(err, "This PDF could not be opened.");
        setError(
          /password|encrypt/i.test(message)
            ? "This PDF uses an encryption method the editor can’t write back to. Try removing its password first."
            : message,
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      setError("Please choose a PDF file.");
      return;
    }
    setError(null);
    setSuccess(null);
    setPdf(null);
    await destroyPdf(pdfRef.current);
    pdfRef.current = null;
    setNeedsPassword(false);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await openBytes(bytes, file.name);
    } catch (err) {
      setError(errorMessage(err, "Could not read that file."));
    }
  }

  function resetEditor() {
    void destroyPdf(pdfRef.current);
    pdfRef.current = null;
    passwordRef.current = undefined;
    setPdf(null);
    setFileBytes(null);
    setFileName("");
    setNeedsPassword(false);
    setPassword("");
    setPasswordError(null);
    setError(null);
    setSuccess(null);
    setSelectedId(null);
    dispatch({ type: "reset" });
  }

  async function submitPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!fileBytes) return;
    if (!password) {
      setPasswordError("Enter the PDF password.");
      return;
    }
    await openBytes(fileBytes, fileName, password);
  }

  // Render current page.
  useEffect(() => {
    if (!pdf || containerWidth <= 0) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        setRendering(true);
        const base = page.getViewport({ scale: 1 });
        const cssScale = containerWidth / base.width;
        const viewport = page.getViewport({ scale: cssScale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;
        setDisplaySize({ width: cssWidth, height: cssHeight });
        task = page.render({ canvas, viewport, transform: [dpr, 0, 0, dpr, 0, 0] }) as unknown as {
          cancel: () => void;
          promise: Promise<void>;
        };
        await task.promise;
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") {
          setError("This page could not be rendered.");
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // Ignore.
      }
    };
  }, [pdf, pageNumber, containerWidth]);

  const pageAnnotations = useMemo(() => annotations[pageNumber] ?? [], [annotations, pageNumber]);
  const selected = useMemo(
    () => pageAnnotations.find((ann) => ann.id === selectedId) ?? null,
    [pageAnnotations, selectedId],
  );
  const effectiveSelectedId = selected?.id ?? null;

  function commitPage(nextPageAnnotations: Annotation[]) {
    const next: PageAnnotations = { ...annotations };
    if (nextPageAnnotations.length === 0) delete next[pageNumber];
    else next[pageNumber] = nextPageAnnotations;
    dispatch({ type: "commit", next });
  }

  function updateAnnotation(id: string, updater: (ann: Annotation) => Annotation) {
    commitPage(pageAnnotations.map((ann) => (ann.id === id ? updater(ann) : ann)));
  }

  function deleteSelected() {
    if (!selected) return;
    commitPage(pageAnnotations.filter((ann) => ann.id !== selected.id));
    setSelectedId(null);
  }

  function chooseTool(next: Tool) {
    setTool(next);
    setSelectedId(null);
    setDragState(null);
    setSignatureHint(false);
    if (next === "text" || next === "highlight" || next === "pen") setToolColor(DEFAULT_COLOR[next]);
    if (next === "signature") setEditingSignature(!signature);
  }

  // Keyboard shortcuts: Delete/Backspace removes selection, Escape deselects, Ctrl/Cmd+Z undo.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (typing) return;
      if ((event.key === "Delete" || event.key === "Backspace") && selected) {
        event.preventDefault();
        deleteSelected();
      } else if (event.key === "Escape") {
        setSelectedId(null);
        setDragState(null);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) dispatch({ type: "redo" });
        else dispatch({ type: "undo" });
        setSelectedId(null);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        dispatch({ type: "redo" });
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function overlayPoint(event: React.PointerEvent): Pt {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    };
  }

  function handleOverlayPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    setSuccess(null);
    const point = overlayPoint(event);

    if (tool === "select") {
      setSelectedId(null);
      return;
    }

    if (tool === "text") {
      const content = textValue.trim();
      if (!content) {
        setError("Type the text you want to add first.");
        return;
      }
      const ann: TextAnn = {
        id: makeId(),
        type: "text",
        x: clamp(point.x, 0, 0.9),
        y: clamp(point.y, 0, 0.94),
        text: content,
        fontSize: clamp(fontSize, 0.015, 0.12),
        color: toolColor,
      };
      commitPage([...pageAnnotations, ann]);
      setSelectedId(ann.id);
      setTool("select");
      setError(null);
      return;
    }

    if (tool === "signature") {
      if (!signature) {
        setSignatureHint(true);
        setEditingSignature(true);
        return;
      }
      const width = 0.24;
      const aspect = 3; // Signature pad is 720x240.
      const displayAspect = displaySize.width > 0 && displaySize.height > 0 ? displaySize.width / displaySize.height : 0.773;
      const height = clamp(width * displayAspect * aspect, 0.03, 0.5);
      const ann: SignatureAnn = {
        id: makeId(),
        type: "signature",
        x: clamp(point.x - width / 2, 0, Math.max(0, 1 - width)),
        y: clamp(point.y - height / 2, 0, Math.max(0, 1 - height)),
        width,
        height,
        dataUrl: signature,
      };
      commitPage([...pageAnnotations, ann]);
      setSelectedId(ann.id);
      setTool("select");
      setSignatureHint(false);
      return;
    }

    overlayRef.current?.setPointerCapture(event.pointerId);
    if (tool === "highlight") {
      setDragState({ mode: "draw-highlight", start: point, current: point });
    } else if (tool === "pen") {
      setDragState({ mode: "draw-pen", start: point, current: point, points: [point] });
    }
  }

  function startMove(event: React.PointerEvent, ann: Annotation) {
    if (tool !== "select") return;
    event.stopPropagation();
    event.preventDefault();
    const point = overlayPoint(event);
    setSelectedId(ann.id);
    overlayRef.current?.setPointerCapture(event.pointerId);
    setDragState({ mode: "move", id: ann.id, start: point, current: point, base: ann });
  }

  function handleOverlayPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragState) return;
    const point = overlayPoint(event);
    if (dragState.mode === "draw-pen") {
      const last = dragState.points[dragState.points.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.002) {
        setDragState({ ...dragState, current: point });
      } else {
        setDragState({ ...dragState, current: point, points: [...dragState.points, point] });
      }
    } else {
      setDragState({ ...dragState, current: point });
    }
  }

  function finishDrag(event?: React.PointerEvent<HTMLDivElement>) {
    if (!dragState) return;
    if (event) {
      try {
        overlayRef.current?.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore.
      }
    }
    const state = dragState;
    setDragState(null);

    if (state.mode === "move") {
      const dx = state.current.x - state.start.x;
      const dy = state.current.y - state.start.y;
      if (Math.hypot(dx, dy) < 0.004) return;
      const moved = shiftAnnotation(state.base, dx, dy);
      commitPage(pageAnnotations.map((ann) => (ann.id === state.id ? moved : ann)));
      return;
    }

    if (state.mode === "draw-highlight") {
      const x = Math.min(state.start.x, state.current.x);
      const y = Math.min(state.start.y, state.current.y);
      const width = Math.abs(state.current.x - state.start.x);
      const height = Math.abs(state.current.y - state.start.y);
      if (width < 0.012 || height < 0.008) return;
      const ann: HighlightAnn = { id: makeId(), type: "highlight", x, y, width, height, color: toolColor };
      commitPage([...pageAnnotations, ann]);
      setSelectedId(ann.id);
      return;
    }

    if (state.mode === "draw-pen") {
      if (state.points.length < 2) return;
      const ann: PenAnn = { id: makeId(), type: "pen", points: state.points, color: toolColor, width: 0.004 };
      commitPage([...pageAnnotations, ann]);
      setSelectedId(ann.id);
    }
  }

  function goToPage(next: number) {
    if (!pdf) return;
    setPageNumber(clamp(next, 1, pdf.numPages));
    setSelectedId(null);
    setDragState(null);
    setError(null);
  }

  async function exportPdf() {
    if (!fileBytes || !pdf) return;
    setExporting(true);
    setError(null);
    setSuccess(null);
    try {
      const doc = await loadPdfLib(fileBytes.slice(), passwordRef.current);
      const pages = doc.getPages();
      const annotatedPages = Object.keys(annotations)
        .map((key) => Number(key))
        .filter((pageNo) => pageNo >= 1 && pageNo <= pages.length && (annotations[pageNo]?.length ?? 0) > 0);

      // Preload signature images.
      const images = new Map<string, HTMLImageElement>();
      for (const pageNo of annotatedPages) {
        for (const ann of annotations[pageNo]) {
          if (ann.type === "signature" && !images.has(ann.dataUrl)) {
            images.set(ann.dataUrl, await loadImage(ann.dataUrl));
          }
        }
      }

      for (const pageNo of annotatedPages) {
        const pdfPage = pages[pageNo - 1];
        const { width: pageWidth, height: pageHeight } = pdfPage.getSize();
        const scale = Math.min(2.5, 4096 / Math.max(pageWidth, pageHeight));
        const canvas = createCanvas(Math.max(1, Math.round(pageWidth * scale)), Math.max(1, Math.round(pageHeight * scale)));
        const context = get2dContext(canvas);
        context.clearRect(0, 0, canvas.width, canvas.height);
        await drawAnnotations(context, annotations[pageNo], canvas.width, canvas.height, images);
        const pngBlob = await canvasToBlob(canvas, "image/png");
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const embedded = await doc.embedPng(pngBytes);
        pdfPage.drawImage(embedded, { x: 0, y: 0, width: pageWidth, height: pageHeight });
      }

      const bytes = await savePdfBytes(doc);
      downloadBlob(pdfBlob(bytes), outputFilename(fileName || "document.pdf", "edited", "pdf"));
      setSuccess(
        annotatedPages.length > 0
          ? `Exported your PDF with edits on ${annotatedPages.length} page${annotatedPages.length === 1 ? "" : "s"}.`
          : "Exported a copy of your PDF (no edits were added yet).",
      );
    } catch (err) {
      setError(errorMessage(err, "The edited PDF could not be exported."));
    } finally {
      setExporting(false);
    }
  }

  if (!pdf && !needsPassword) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <SquarePen size={17} className="text-cosmic" aria-hidden="true" /> Open a PDF to edit
          </div>
          <span className="badge badge-neutral">Annotate & sign</span>
        </div>
        <div className="workspace-body space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-16 text-sm text-ink-2" role="status">
              <Loader2 size={18} className="animate-spin text-cosmic" aria-hidden="true" /> Opening your PDF…
            </div>
          ) : (
            <FileDropzone
              accept="application/pdf,.pdf"
              onFiles={handleFiles}
              title="Drop a PDF here, or click to browse"
              hint="Add text, highlights, freehand notes and signatures. Move or delete anything you add, then export a flattened PDF — your original pages stay sharp."
              icon={<FileText size={21} aria-hidden="true" />}
              testId="pdf-editor-dropzone"
            />
          )}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <PdfWebPromo />
        </div>
      </div>
    );
  }

  if (needsPassword) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Lock size={17} className="text-cosmic" aria-hidden="true" /> Password-protected PDF
          </div>
          <button type="button" onClick={resetEditor} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden="true" /> Choose another file
          </button>
        </div>
        <div className="workspace-body">
          <div className="mx-auto max-w-md py-4 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
              <Lock size={25} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-ink">This PDF is locked</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Enter the password for <span className="font-semibold text-ink">{fileName}</span>. It stays in your browser
              and is only used to unlock the file.
            </p>
            <form onSubmit={submitPassword} className="mt-5 space-y-3 text-left">
              <div>
                <label htmlFor="editor-password" className="label">
                  Password
                </label>
                <input
                  id="editor-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input"
                  autoComplete="off"
                  autoFocus
                />
              </div>
              {passwordError ? <Notice tone="error">{passwordError}</Notice> : null}
              <button type="submit" className="btn btn-cosmic w-full" disabled={loading}>
                {loading ? <Busy label="Unlocking…" /> : "Unlock PDF"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!pdf) return null;

  const displayAnnotations = pageAnnotations.map((ann) => {
    if (dragState?.mode === "move" && dragState.id === ann.id) {
      return shiftAnnotation(ann, dragState.current.x - dragState.start.x, dragState.current.y - dragState.start.y);
    }
    return ann;
  });

  const draftHighlight =
    dragState?.mode === "draw-highlight"
      ? {
          x: Math.min(dragState.start.x, dragState.current.x),
          y: Math.min(dragState.start.y, dragState.current.y),
          width: Math.abs(dragState.current.x - dragState.start.x),
          height: Math.abs(dragState.current.y - dragState.start.y),
        }
      : null;
  const draftPenPoints = dragState?.mode === "draw-pen" ? dragState.points : null;

  const cursorClass =
    tool === "select" ? "cursor-default" : tool === "text" ? "cursor-text" : tool === "pen" ? "cursor-crosshair" : "cursor-copy";

  const activeColors = tool === "text" || tool === "highlight" || tool === "pen" ? TOOL_COLORS[tool] : [];

  return (
    <div className="workspace bg-surface-2">
      <div className="workspace-head">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cosmic-soft text-cosmic-ink">
            <SquarePen size={16} aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-bold text-ink" title={fileName}>
            {fileName}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={resetEditor} className="btn btn-ghost btn-sm">
            Open another
          </button>
          <button type="button" onClick={exportPdf} disabled={exporting} className="btn btn-cosmic btn-sm" data-testid="export-pdf">
            {exporting ? <Busy label="Exporting…" /> : <><Download size={14} aria-hidden="true" /> Export PDF</>}
          </button>
        </div>
      </div>

      {/* PDF-Web cross-promo */}
      <div className="border-b border-line bg-surface-2 px-3 py-2.5 sm:px-4">
        <PdfWebPromo />
      </div>

      {/* Toolbar */}
      <div className="border-b border-line bg-surface px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="tool-tabs" role="group" aria-label="Annotation tools">
            {(
              [
                { id: "select", label: "Select", icon: MousePointer2 },
                { id: "text", label: "Text", icon: Type },
                { id: "highlight", label: "Highlight", icon: Highlighter },
                { id: "pen", label: "Draw", icon: PenLine },
                { id: "signature", label: "Sign", icon: Signature },
              ] as Array<{ id: Tool; label: string; icon: typeof Type }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseTool(item.id)}
                className={`tool-tab ${tool === item.id ? "tool-tab-active" : ""}`}
                aria-pressed={tool === item.id}
                data-testid={`editor-tool-${item.id}`}
              >
                <item.icon size={14} aria-hidden="true" /> {item.label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                dispatch({ type: "undo" });
                setSelectedId(null);
              }}
              disabled={editor.past.length === 0}
              className="icon-btn icon-btn-sm"
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: "redo" });
                setSelectedId(null);
              }}
              disabled={editor.future.length === 0}
              className="icon-btn icon-btn-sm"
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 size={15} aria-hidden="true" />
            </button>
            <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => goToPage(pageNumber - 1)}
              disabled={pageNumber <= 1}
              className="icon-btn icon-btn-sm"
              aria-label="Previous page"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="min-w-[3.8rem] text-center font-mono text-[0.72rem] font-semibold text-ink-2">
              {pageNumber} / {pdf.numPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(pageNumber + 1)}
              disabled={pageNumber >= pdf.numPages}
              className="icon-btn icon-btn-sm"
              aria-label="Next page"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tool options */}
        {tool === "text" ? (
          <div className="mt-2.5 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface-2 p-2.5">
            <div className="min-w-[10rem] flex-1">
              <label htmlFor="editor-text-value" className="label">
                Text to place
              </label>
              <input
                id="editor-text-value"
                value={textValue}
                onChange={(event) => setTextValue(event.target.value)}
                className="input input-sm"
                placeholder="e.g. Approved, date or note"
                maxLength={300}
              />
            </div>
            <div>
              <label htmlFor="editor-font-size" className="label">
                Size {Math.round(fontSize * 1000) / 10}%
              </label>
              <input
                id="editor-font-size"
                type="range"
                min={0.018}
                max={0.1}
                step={0.002}
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value))}
                className="range w-28"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {TOOL_COLORS.text.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setToolColor(color)}
                  className={`h-6 w-6 rounded-full border-2 ${toolColor === color ? "border-cosmic ring-2 ring-cosmic/30" : "border-white shadow-[0_0_0_1px_var(--line-strong)]"}`}
                  style={{ background: color }}
                  aria-label={`Text color ${color}`}
                  aria-pressed={toolColor === color}
                />
              ))}
            </div>
            <p className="w-full text-[0.74rem] text-ink-3">Click on the page where you want the text to appear.</p>
          </div>
        ) : null}

        {tool === "highlight" || tool === "pen" ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2 p-2.5">
            <span className="text-xs font-semibold text-ink-2">{tool === "highlight" ? "Highlight color" : "Pen color"}</span>
            {activeColors.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setToolColor(color)}
                className={`h-6 w-6 rounded-full border-2 ${toolColor === color ? "border-cosmic ring-2 ring-cosmic/30" : "border-white shadow-[0_0_0_1px_var(--line-strong)]"}`}
                style={{ background: color }}
                aria-label={`Color ${color}`}
                aria-pressed={toolColor === color}
              />
            ))}
            <span className="text-[0.74rem] text-ink-3">
              {tool === "highlight" ? "Drag across the page to highlight an area." : "Drag on the page to draw freehand."}
            </span>
          </div>
        ) : null}

        {tool === "signature" ? (
          <div className="mt-2.5 space-y-2.5">
            {signature && !editingSignature ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={signature} alt="Your saved signature" className="h-11 w-auto rounded-lg border border-line bg-white object-contain px-2" />
                <p className="min-w-0 flex-1 text-[0.8rem] text-ink-2">
                  {signatureHint ? "Now click on the page to place your signature." : "Signature ready — click on the page to place it."}
                </p>
                <button type="button" onClick={() => setEditingSignature(true)} className="btn btn-secondary btn-sm">
                  Redraw
                </button>
              </div>
            ) : (
              <SignaturePad
                onSave={(dataUrl) => {
                  setSignature(dataUrl);
                  setEditingSignature(false);
                  setSignatureHint(true);
                }}
              />
            )}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="px-3 pt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      {success ? (
        <div className="px-3 pt-3">
          <Notice tone="success">{success}</Notice>
        </div>
      ) : null}

      {/* Canvas + overlay */}
      <div className="max-h-[72vh] overflow-auto p-3 sm:p-5">
        <div ref={canvasWrapRef} className="mx-auto w-full">
          <div
            className="relative mx-auto w-fit overflow-hidden rounded-sm bg-white shadow-[0_10px_35px_-12px_rgba(15,20,35,0.45)]"
            style={displaySize.width > 0 ? { width: displaySize.width, height: displaySize.height } : undefined}
          >
            <canvas ref={canvasRef} className="block" data-testid="pdf-editor-canvas" />
            <div
              ref={overlayRef}
              className={`absolute inset-0 select-none ${cursorClass}`}
              style={{ touchAction: "none" }}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={() => {
                setDragState(null);
              }}
              data-testid="pdf-editor-overlay"
            >
              {/* Highlights */}
              {displayAnnotations.map((ann) =>
                ann.type === "highlight" ? (
                  <div
                    key={ann.id}
                    className={`absolute rounded-[2px] ${tool === "select" ? "cursor-move" : ""} ${
                      effectiveSelectedId === ann.id ? "ring-2 ring-cosmic ring-offset-1" : ""
                    }`}
                    style={{
                      left: `${ann.x * 100}%`,
                      top: `${ann.y * 100}%`,
                      width: `${ann.width * 100}%`,
                      height: `${ann.height * 100}%`,
                      background: ann.color,
                      opacity: 0.38,
                      mixBlendMode: "multiply",
                      pointerEvents: tool === "select" ? "auto" : "none",
                    }}
                    onPointerDown={(event) => startMove(event, ann)}
                  />
                ) : null,
              )}

              {/* Signatures */}
              {displayAnnotations.map((ann) =>
                ann.type === "signature" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={ann.id}
                    src={ann.dataUrl}
                    alt="Signature annotation"
                    draggable={false}
                    className={`absolute object-contain ${tool === "select" ? "cursor-move" : ""} ${
                      effectiveSelectedId === ann.id ? "outline outline-2 outline-offset-2 outline-cosmic" : ""
                    }`}
                    style={{
                      left: `${ann.x * 100}%`,
                      top: `${ann.y * 100}%`,
                      width: `${ann.width * 100}%`,
                      height: `${ann.height * 100}%`,
                      pointerEvents: tool === "select" ? "auto" : "none",
                    }}
                    onPointerDown={(event) => startMove(event, ann)}
                  />
                ) : null,
              )}

              {/* Text */}
              {displayAnnotations.map((ann) =>
                ann.type === "text" ? (
                  <div
                    key={ann.id}
                    className={`absolute whitespace-pre-wrap break-words font-semibold leading-[1.18] ${
                      tool === "select" ? "cursor-move" : ""
                    } ${effectiveSelectedId === ann.id ? "rounded-[3px] outline outline-2 outline-offset-2 outline-cosmic" : ""}`}
                    style={{
                      left: `${ann.x * 100}%`,
                      top: `${ann.y * 100}%`,
                      color: ann.color,
                      fontSize: `${Math.max(8, ann.fontSize * displaySize.height)}px`,
                      maxWidth: `${(1 - ann.x) * 100}%`,
                      pointerEvents: tool === "select" ? "auto" : "none",
                    }}
                    onPointerDown={(event) => startMove(event, ann)}
                  >
                    {ann.text}
                  </div>
                ) : null,
              )}

              {/* Pen strokes + drafts */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {displayAnnotations.map((ann) =>
                  ann.type === "pen" ? (
                    <g key={ann.id}>
                      <path
                        d={pathFromPoints(ann.points)}
                        fill="none"
                        stroke={ann.color}
                        strokeWidth={Math.max(1.5, ann.width * displaySize.width)}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      {effectiveSelectedId === ann.id ? (
                        <path
                          d={pathFromPoints(ann.points)}
                          fill="none"
                          stroke="var(--cosmic)"
                          strokeWidth={Math.max(3, ann.width * displaySize.width + 2)}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                          opacity={0.55}
                          style={{ mixBlendMode: "multiply" }}
                        />
                      ) : null}
                    </g>
                  ) : null,
                )}
                {draftPenPoints && draftPenPoints.length > 1 ? (
                  <path
                    d={pathFromPoints(draftPenPoints)}
                    fill="none"
                    stroke={toolColor}
                    strokeWidth={Math.max(1.5, 0.004 * displaySize.width)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
              </svg>

              {/* Invisible pen hit areas when selecting */}
              {tool === "select"
                ? displayAnnotations.map((ann) =>
                    ann.type === "pen" ? (
                      <svg
                        key={`hit-${ann.id}`}
                        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                        viewBox="0 0 1 1"
                        preserveAspectRatio="none"
                      >
                        <path
                          d={pathFromPoints(ann.points)}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={16}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                          style={{ pointerEvents: "stroke", cursor: "move" }}
                          onPointerDown={(event) => startMove(event, ann)}
                        />
                      </svg>
                    ) : null,
                  )
                : null}

              {/* Draft highlight */}
              {draftHighlight ? (
                <div
                  className="pointer-events-none absolute rounded-[2px]"
                  style={{
                    left: `${draftHighlight.x * 100}%`,
                    top: `${draftHighlight.y * 100}%`,
                    width: `${draftHighlight.width * 100}%`,
                    height: `${draftHighlight.height * 100}%`,
                    background: toolColor,
                    opacity: 0.38,
                    mixBlendMode: "multiply",
                  }}
                />
              ) : null}
            </div>

            {rendering ? (
              <div className="pointer-events-none absolute inset-0 grid place-items-center bg-white/45">
                <Loader2 size={22} className="animate-spin text-cosmic" aria-hidden="true" />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Selected annotation inspector */}
      {selected && tool === "select" ? (
        <div className="border-t border-line bg-surface px-3 py-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-cosmic-soft text-cosmic-ink">
                {selected.type === "text" ? (
                  <Type size={14} aria-hidden="true" />
                ) : selected.type === "highlight" ? (
                  <Highlighter size={14} aria-hidden="true" />
                ) : selected.type === "pen" ? (
                  <PenLine size={14} aria-hidden="true" />
                ) : (
                  <Signature size={14} aria-hidden="true" />
                )}
              </span>
              {selected.type === "text"
                ? "Text"
                : selected.type === "highlight"
                  ? "Highlight"
                  : selected.type === "pen"
                    ? "Drawing"
                    : "Signature"}
            </div>

            {selected.type === "text" ? (
              <>
                <div className="min-w-[10rem] flex-1">
                  <label htmlFor="inspector-text" className="label">
                    Text
                  </label>
                  <input
                    id="inspector-text"
                    value={selected.text}
                    onChange={(event) => updateAnnotation(selected.id, (ann) => (ann.type === "text" ? { ...ann, text: event.target.value } : ann))}
                    className="input input-sm"
                    maxLength={300}
                  />
                </div>
                <div>
                  <label htmlFor="inspector-size" className="label">
                    Size
                  </label>
                  <input
                    id="inspector-size"
                    type="range"
                    min={0.018}
                    max={0.1}
                    step={0.002}
                    value={selected.fontSize}
                    onChange={(event) =>
                      updateAnnotation(selected.id, (ann) =>
                        ann.type === "text" ? { ...ann, fontSize: Number(event.target.value) } : ann,
                      )
                    }
                    className="range w-28"
                  />
                </div>
                <div className="flex items-center gap-1.5 pb-1">
                  {TOOL_COLORS.text.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => updateAnnotation(selected.id, (ann) => (ann.type === "text" ? { ...ann, color } : ann))}
                      className={`h-6 w-6 rounded-full border-2 ${selected.color === color ? "border-cosmic ring-2 ring-cosmic/30" : "border-white shadow-[0_0_0_1px_var(--line-strong)]"}`}
                      style={{ background: color }}
                      aria-label={`Set color ${color}`}
                    />
                  ))}
                </div>
              </>
            ) : null}

            {selected.type === "highlight" ? (
              <div className="flex items-center gap-1.5 pb-1">
                {TOOL_COLORS.highlight.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateAnnotation(selected.id, (ann) => (ann.type === "highlight" ? { ...ann, color } : ann))}
                    className={`h-6 w-6 rounded-full border-2 ${selected.color === color ? "border-cosmic ring-2 ring-cosmic/30" : "border-white shadow-[0_0_0_1px_var(--line-strong)]"}`}
                    style={{ background: color }}
                    aria-label={`Set color ${color}`}
                  />
                ))}
              </div>
            ) : null}

            {selected.type === "pen" ? (
              <div className="flex items-center gap-1.5 pb-1">
                {TOOL_COLORS.pen.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateAnnotation(selected.id, (ann) => (ann.type === "pen" ? { ...ann, color } : ann))}
                    className={`h-6 w-6 rounded-full border-2 ${selected.color === color ? "border-cosmic ring-2 ring-cosmic/30" : "border-white shadow-[0_0_0_1px_var(--line-strong)]"}`}
                    style={{ background: color }}
                    aria-label={`Set color ${color}`}
                  />
                ))}
              </div>
            ) : null}

            <button type="button" onClick={deleteSelected} className="btn btn-danger btn-sm ml-auto" data-testid="delete-annotation">
              <Trash2 size={14} aria-hidden="true" /> Delete
            </button>
          </div>
          <p className="mt-2 text-[0.74rem] text-ink-3">Drag the annotation on the page to move it. Press Delete to remove it.</p>
        </div>
      ) : (
        <div className="border-t border-line bg-surface px-3.5 py-2.5 text-[0.76rem] text-ink-3">
          {pageAnnotations.length > 0
            ? `${pageAnnotations.length} annotation${pageAnnotations.length === 1 ? "" : "s"} on this page. Choose Select to move or delete them.`
            : "Pick a tool above, then click or drag on the page. Nothing is uploaded — export when you’re done."}
        </div>
      )}
    </div>
  );
}
