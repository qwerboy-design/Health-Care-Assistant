import Markdown, { type Components } from 'react-markdown';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';

// Images are shown as their alt text: a model-written image URL would make the browser call an
// outside server and could leak conversation content.
const components: Components = {
  p: ({ children }) => <p className="whitespace-pre-wrap">{children}</p>,
  h1: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
  h2: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="font-semibold">{children}</h4>,
  h4: ({ children }) => <h5 className="font-semibold">{children}</h5>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="list-decimal space-y-1 pl-6">
      {children}
    </ol>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-terracotta-deep underline">
      {children}
    </a>
  ),
  img: ({ alt }) => <>{alt}</>,
  blockquote: ({ children }) => <blockquote className="border-l-4 border-paper-gray200 pl-3">{children}</blockquote>,
  code: ({ children }) => <code className="rounded bg-paper-gray100 px-1 font-mono text-sm">{children}</code>,
  pre: ({ children }) => <pre className="overflow-x-auto rounded-lg bg-paper-gray100 p-3">{children}</pre>,
  hr: () => <hr className="border-paper-gray200" />,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th style={style} className="border border-paper-gray200 bg-paper-gray50 px-3 py-1.5 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border border-paper-gray200 px-3 py-1.5 align-top">
      {children}
    </td>
  ),
};

/** Renders model answers. Raw HTML in the text is never interpreted. */
export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="space-y-3 break-words leading-relaxed">
      {/* Without the CJK plugin, bold text ending in 「：」 or 「」」 is not recognised. */}
      <Markdown remarkPlugins={[remarkGfm, remarkCjkFriendly]} components={components}>
        {content}
      </Markdown>
    </div>
  );
}
