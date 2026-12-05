import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

const CodeBlock: React.FC<{ lang: string; code: string }> = ({ lang, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-[var(--mm-border)] bg-[var(--mm-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--mm-border)] bg-[var(--mm-surface-muted)] px-3 py-1.5 text-[11px] text-[var(--mm-text-muted)]">
        <span className="font-mono uppercase tracking-wider">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:text-[var(--mm-cyan)]"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed text-[var(--mm-cyan)]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--mm-cyan-soft)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--mm-cyan)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--mm-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const segments = content.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < segments.length; i += 3) {
    const prose = segments[i];
    if (prose) {
      const lines = prose.split("\n");
      lines.forEach((line, lidx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          elements.push(<div key={`sp-${i}-${lidx}`} className="h-1.5" />);
        } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          elements.push(
            <div key={`li-${i}-${lidx}`} className="flex gap-2 pl-1">
              <span className="text-[var(--mm-cyan)]">&bull;</span>
              <span>{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        } else {
          elements.push(
            <p key={`p-${i}-${lidx}`} className="leading-relaxed">
              {renderInline(line)}
            </p>
          );
        }
      });
    }
    if (i + 2 < segments.length) {
      elements.push(<CodeBlock key={`cb-${i}`} lang={segments[i + 1]} code={segments[i + 2]} />);
    }
  }

  return <div className="space-y-1 text-sm">{elements}</div>;
};
