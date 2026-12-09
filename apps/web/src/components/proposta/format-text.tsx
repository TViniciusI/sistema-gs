"use client";

import {
  useRef,
  type ChangeEvent,
  type ReactNode,
  type RefObject,
} from "react";

const inputClass =
  "w-full rounded-xl border border-navy/10 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-brass";

function wrapSelection(
  el: HTMLTextAreaElement,
  before: string,
  after = before,
) {
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = el.value;
  const selected = value.slice(start, end) || "texto";
  const next =
    value.slice(0, start) + before + selected + after + value.slice(end);
  const cursor = start + before.length + selected.length + after.length;
  return { next, cursor };
}

function prefixLines(el: HTMLTextAreaElement, bullet: string) {
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = el.value;
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const lineEndRaw = value.indexOf("\n", end);
  const lineEnd = lineEndRaw === -1 ? value.length : lineEndRaw;
  const block = value.slice(lineStart, lineEnd);
  const nextBlock = block
    .split("\n")
    .map((line) => {
      const trimmed = line.replace(/^[●○\-•]\s+/, "").replace(/^\*\*\s*/, "");
      if (!trimmed.trim()) return line;
      return `${bullet} ${trimmed}`;
    })
    .join("\n");
  const next = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);
  return { next, cursor: lineStart + nextBlock.length };
}

/** Renderiza `**negrito**` e linhas com ● ○ - • */
export function renderFormattedText(raw: string): ReactNode {
  const text = String(raw ?? "");
  if (!text.trim()) return null;
  const lines = text.split(/\r?\n/);
  return (
    <>
      {lines.map((line, index) => {
        const bullet = /^([●○\-•])\s+(.*)$/.exec(line);
        const body = bullet ? bullet[2] : line;
        const nodes = formatInline(body);
        if (bullet) {
          return (
            <div key={index} className="pp-fmt-li" data-bullet={bullet[1]}>
              {nodes}
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={index} className="pp-fmt-gap" />;
        }
        return (
          <p key={index} className="pp-para">
            {nodes}
          </p>
        );
      })}
    </>
  );
}

function formatInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) {
      parts.push(text.slice(last, match.index));
    }
    parts.push(<strong key={`b-${key++}`}>{match[1]}</strong>);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length ? parts : [text];
}

export function FormattedTextArea({
  value,
  onChange,
  rows = 4,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const apply = (mutator: (el: HTMLTextAreaElement) => { next: string; cursor: number }) => {
    const el = ref.current;
    if (!el) return;
    const { next, cursor } = mutator(el);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        <FormatButton
          label="N"
          title="Negrito"
          className="font-bold"
          onClick={() => apply((el) => wrapSelection(el, "**", "**"))}
        />
        <FormatButton
          label="●"
          title="Marcador cheio"
          onClick={() => apply((el) => prefixLines(el, "●"))}
        />
        <FormatButton
          label="○"
          title="Marcador vazio"
          onClick={() => apply((el) => prefixLines(el, "○"))}
        />
      </div>
      <textarea
        ref={ref as RefObject<HTMLTextAreaElement>}
        className={inputClass}
        rows={rows}
        value={value}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
          onChange(e.target.value)
        }
      />
    </div>
  );
}

function FormatButton({
  label,
  title,
  onClick,
  className,
}: {
  label: string;
  title: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={[
        "rounded-md border border-navy/15 bg-paper px-2 py-1 text-xs text-navy hover:border-brass/50",
        className || "",
      ].join(" ")}
    >
      {label}
    </button>
  );
}
