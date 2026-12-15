'use client';
import { EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import { AllSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Italic, List, Quote, Undo2, Redo2, Heading2, Strikethrough } from 'lucide-react';
import { plain } from '../lib/book';

export default function Writer({
  text,
  rich,
  onChange,
  letter,
}: {
  text: string;
  rich?: JSONContent;
  onChange: (text: string, rich: JSONContent) => void;
  letter: boolean;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: { levels: [2] },
        horizontalRule: false,
      }),
    ],
    content: rich || plain(text),
    immediatelyRender: false,
    editorProps: {
      handleKeyDown(view, event) {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
          event.preventDefault();
          view.dispatch(view.state.tr.setSelection(new AllSelection(view.state.doc)));
          return true;
        }
        return false;
      },
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': letter ? 'Love letter' : 'Memory text',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getText({ blockSeparator: '\n' }), e.getJSON()),
  });
  if (!editor) return <p role="status">Opening the writing desk…</p>;
  const items = [
    {
      icon: Bold,
      title: 'Bold',
      active: editor.isActive('bold'),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      icon: Italic,
      title: 'Italic',
      active: editor.isActive('italic'),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      icon: Strikethrough,
      title: 'Strikethrough',
      active: editor.isActive('strike'),
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      icon: Heading2,
      title: 'Heading',
      active: editor.isActive('heading'),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      icon: List,
      title: 'List',
      active: editor.isActive('bulletList'),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      icon: Quote,
      title: 'Quote',
      active: editor.isActive('blockquote'),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      icon: Undo2,
      title: 'Undo',
      run: () => editor.chain().focus().undo().run(),
      disabled: !editor.can().undo(),
    },
    {
      icon: Redo2,
      title: 'Redo',
      run: () => editor.chain().focus().redo().run(),
      disabled: !editor.can().redo(),
    },
  ];
  return (
    <>
      <div className="format" role="group" aria-label="Text formatting">
        {items.map(({ icon: Icon, title, run, active, disabled }) => (
          <button
            key={title}
            type="button"
            title={title}
            aria-label={title}
            disabled={disabled}
            aria-pressed={active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
          >
            <Icon size={18} />
          </button>
        ))}
      </div>
      <div className={'prose editbox' + (editor.isEmpty ? ' blank' : '')}>
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
