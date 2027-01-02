import React from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Scroller from '@/components/kit/Scroller';

interface MarkdownNode { type: string; value?: string; children?: MarkdownNode[] }

/** Keeps the lines a model writes, which Markdown would join into one, and the <br> it uses inside table cells. Other HTML is never shown. */
const lineBreaks = () => (tree: MarkdownNode) => {
  const visit = (node: MarkdownNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child): MarkdownNode[] => {
      if (child.type === 'html' && /^<br\s*\/?>$/i.test(child.value?.trim() ?? '')) return [{ type: 'break' }];
      if (child.type === 'text') return (child.value ?? '').split('\n').flatMap((value, line) => [...(line ? [{ type: 'break' }] : []), { type: 'text', value }]);
      visit(child);
      return [child];
    });
  };
  visit(tree);
};

const Heading: React.FC<{ children?: React.ReactNode }> = ({ children }) => <h3 className="pt-2 text-[1.125em] font-semibold first:pt-0">{children}</h3>;

const PARTS: Components = {
  h1: Heading, h2: Heading, h3: Heading,
  h4: ({ children }) => <h4 className="pt-1 font-semibold">{children}</h4>,
  h5: ({ children }) => <h4 className="pt-1 font-semibold">{children}</h4>,
  h6: ({ children }) => <h4 className="pt-1 font-semibold">{children}</h4>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-5 marker:text-secondary">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-secondary">{children}</ol>,
  li: ({ children }) => <li className="pl-1 [&>ol]:mt-1.5 [&>p+p]:mt-1.5 [&>ul]:mt-1.5">{children}</li>,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">{children}</a>,
  blockquote: ({ children }) => <blockquote className="rounded-tile bg-muted px-4 py-3">{children}</blockquote>,
  hr: () => <hr className="border-t" />,
  pre: ({ children }) => <pre className="overflow-x-auto rounded-tile bg-muted p-4 text-[0.875em] [&>code]:p-0">{children}</pre>,
  code: ({ children }) => <code className="rounded-md bg-muted px-1.5 py-0.5 text-[0.9em]">{children}</code>,
  // Pictures in an answer could only be made up, or load something from an unknown place
  img: ({ alt }) => <>{alt}</>,
  table: ({ children }) => (
    <Scroller tall wrapClassName="rounded-tile border bg-card" className="rounded-tile" tabIndex={0} role="group" aria-label="Table">
      <table className="w-full border-collapse text-left text-[0.94em] leading-snug">{children}</table>
    </Scroller>
  ),
  thead: ({ children }) => <thead className="bg-muted">{children}</thead>,
  tr: ({ children }) => <tr className="border-t first:border-t-0 [thead_&]:border-0">{children}</tr>,
  th: ({ children }) => <th scope="col" className="px-3 py-2.5 text-[0.94em] font-semibold sm:px-4 sm:py-3">{children}</th>,
  td: ({ children }) => <td className="min-w-[5.5rem] px-3 py-2.5 align-top sm:min-w-[7rem] sm:px-4 sm:py-3 first:font-medium">{children}</td>,
};

/** Shows an answer written in Markdown, tables included, without ever inserting raw HTML */
const RichText: React.FC<{ text: string; writing?: boolean }> = ({ text, writing }) => (
  <div className={`space-y-3 text-pretty break-words leading-relaxed ${writing ? 'writing' : ''}`}>
    <Markdown remarkPlugins={[remarkGfm, lineBreaks]} components={PARTS}>{text}</Markdown>
  </div>
);

export default React.memo(RichText);
