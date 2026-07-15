import type { ReactNode } from "react";

/**
 * Minimal Markdown → React without raw HTML (XSS-safe).
 * Supports: paragraphs, **bold**, `code`, - lists, links [t](url)
 */
export function SafeMarkdown({ source }: { source: string }) {
  if (!source.trim()) return null;

  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);

  return (
    <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const isList = lines.every(
          (l) => !l.trim() || /^[-*]\s+/.test(l.trim()),
        );
        if (isList && lines.some((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={i} className="list-inside list-disc space-y-1">
              {lines
                .filter((l) => l.trim())
                .map((l, j) => (
                  <li key={j}>{inline(l.replace(/^[-*]\s+/, ""))}</li>
                ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {lines.map((line, j) => (
              <span key={j}>
                {j > 0 ? <br /> : null}
                {inline(line)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // [label](url) then **bold** then `code`
  const re =
    /(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))|(\*\*([^*]+)\*\*)|(`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      nodes.push(text.slice(last, m.index));
    }
    if (m[1]) {
      const href = m[3];
      nodes.push(
        <a
          key={`a-${k++}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 underline"
        >
          {m[2]}
        </a>,
      );
    } else if (m[4]) {
      nodes.push(
        <strong key={`b-${k++}`} className="font-semibold">
          {m[5]}
        </strong>,
      );
    } else if (m[6]) {
      nodes.push(
        <code
          key={`c-${k++}`}
          className="rounded bg-zinc-100 px-1 font-mono text-xs dark:bg-zinc-800"
        >
          {m[7]}
        </code>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
