import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import { cn } from "@/lib/utils";

export interface MarkdownContentProps {
  /** Markdown dari `description` acara (A-25). */
  source: string;
  className?: string;
}

function isExternalHref(href: string | undefined): boolean {
  return typeof href === "string" && /^https?:\/\//i.test(href);
}

/**
 * Deskripsi acara dalam Markdown. HTML mentah tidak dirender (tanpa
 * `rehype-raw`), isi disanitasi `rehype-sanitize` (S-15), dan tautan eksternal
 * memakai `rel="noopener noreferrer"` serta `target="_blank"`.
 */
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-[var(--space-4)] text-h3 font-bold text-text first:mt-0">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-[var(--space-4)] text-h3 font-bold text-text first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-[var(--space-3)] text-h4 font-semibold text-text first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="text-body-lg text-text">{children}</p>,
  ul: ({ children }) => (
    <ul className="flex list-disc flex-col gap-[var(--space-1)] pl-[var(--space-6)] text-body-lg text-text">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="flex list-decimal flex-col gap-[var(--space-1)] pl-[var(--space-6)] text-body-lg text-text">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-[var(--space-1)]">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-bold text-text">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-border-strong pl-[var(--space-4)] text-body-lg text-text-muted">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border" />,
  code: ({ children }) => (
    <code className="rounded-[var(--radius-sm)] bg-canvas px-1 py-0.5 font-mono text-small text-text">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-[var(--radius-lg)] bg-canvas p-[var(--space-4)] text-small text-text">
      {children}
    </pre>
  ),
  a: ({ href, children }) => {
    const external = isExternalHref(href);

    return (
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="font-semibold text-primary-ink underline underline-offset-2 hover:text-primary"
      >
        {children}
      </a>
    );
  },
};

export function MarkdownContent({ source, className }: MarkdownContentProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-[var(--space-3)] break-words",
        className,
      )}
    >
      <ReactMarkdown components={components} rehypePlugins={[rehypeSanitize]}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
