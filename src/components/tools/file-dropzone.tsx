"use client";

import { useId, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";

type FileDropzoneProps = {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  testId?: string;
};

export function FileDropzone({
  accept,
  multiple = false,
  onFiles,
  title,
  hint,
  icon,
  disabled = false,
  compact = false,
  className,
  testId,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const inputId = useId();

  function openPicker() {
    if (disabled) return;
    inputRef.current?.click();
  }

  function handleFiles(list: FileList | null) {
    if (!list || disabled) return;
    const files = Array.from(list);
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <div
      className={cn("dropzone", compact && "!px-4 !py-5", dragging && "dropzone-active", disabled && "cursor-not-allowed opacity-60", className)}
      onClick={openPicker}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPicker();
        }
      }}
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        handleFiles(event.dataTransfer.files);
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={title}
      data-testid={testId ?? "dropzone"}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
        data-testid="file-input"
      />
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
        {icon ?? <Upload size={21} strokeWidth={2.2} aria-hidden="true" />}
      </span>
      <span className="text-[0.93rem] font-bold text-ink">{title}</span>
      {hint ? <span className="max-w-md text-[0.8rem] leading-relaxed text-ink-2">{hint}</span> : null}
      <span className="btn btn-cosmic btn-sm mt-1.5 pointer-events-none">
        <Upload size={14} aria-hidden="true" /> Browse files
      </span>
    </div>
  );
}
