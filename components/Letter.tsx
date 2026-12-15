import type { JSONContent } from '@tiptap/react';
import { createElement, ReactNode } from 'react';
function render(node: JSONContent, index: number): ReactNode {
  if (node.type === 'text') {
    return (node.marks || []).reduce<ReactNode>(
      (value, m) =>
        createElement(
          m.type === 'italic' ? 'em' : m.type === 'strike' ? 's' : 'strong',
          { key: index },
          value,
        ),
      node.text,
    );
  }
  const types: Record<string, string> = {
    paragraph: 'p',
    heading: 'h3',
    bulletList: 'ul',
    orderedList: 'ol',
    listItem: 'li',
    blockquote: 'blockquote',
  };
  if (node.type === 'hardBreak') return <br key={index} />;
  return createElement(
    types[node.type || ''] || 'div',
    { key: index },
    node.content?.map(render) || <br />,
  );
}
export default function Letter({ rich, text }: { rich?: JSONContent; text: string }) {
  return (
    <div className="prose reading">
      {rich ? (
        rich.content?.map(render)
      ) : (
        <div className="raw">{text || 'A blank page, just for us.'}</div>
      )}
    </div>
  );
}
