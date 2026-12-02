'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  RotateCcw,
  RotateCw,
  Bold,
  Italic,
  List,
  ListOrdered,
  Link2,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  isDhivehi?: boolean;
  minHeight?: number;
}

/**
 * Converts plain text (legacy paragraphs separated by blank lines) into HTML paragraphs
 * so existing plain-text pages work seamlessly in the WYSIWYG editor.
 */
function toEditorHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';
  if (/<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br)\b/i.test(raw)) {
    return raw;
  }
  return raw
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function RichTextEditor({
  value,
  onChange,
  dir = 'ltr',
  placeholder = 'Enter the content here',
  isDhivehi = false,
  minHeight = 260,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isInternalChangeRef = useRef(false);

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    ul: false,
    ol: false,
    block: 'p',
  });

  // Sync external value changes (e.g. switching pages or language) into contentEditable
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }
    const normalized = toEditorHtml(value);
    if (el.innerHTML !== normalized) {
      el.innerHTML = normalized;
    }
  }, [value]);

  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  }, []);

  const refreshActiveFormats = useCallback(() => {
    try {
      const blockVal = (document.queryCommandValue('formatBlock') || 'p')
        .toLowerCase()
        .replace(/[<>]/g, '');
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        block: ['h1', 'h2', 'h3', 'p'].includes(blockVal) ? blockVal : 'p',
      });
    } catch {
      // Ignore if editor is not focused
    }
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    isInternalChangeRef.current = true;
    const html = el.innerHTML === '<br>' ? '' : el.innerHTML;
    onChange(html);
  }, [onChange]);

  const execCmd = useCallback(
    (command: string, commandValue?: string) => {
      restoreSelection();
      document.execCommand(command, false, commandValue);
      saveSelection();
      refreshActiveFormats();
      emitChange();
    },
    [restoreSelection, saveSelection, refreshActiveFormats, emitChange]
  );

  const handleHeadingChange = (tag: string) => {
    restoreSelection();
    document.execCommand('formatBlock', false, `<${tag}>`);
    saveSelection();
    refreshActiveFormats();
    emitChange();
  };

  const handleInsertLink = () => {
    saveSelection();
    const url = window.prompt('Enter URL:', 'https://');
    if (!url || !url.trim()) return;
    const cleanUrl = url.trim();
    restoreSelection();

    const sel = window.getSelection();
    if (sel && sel.isCollapsed) {
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${cleanUrl.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${cleanUrl}</a>`
      );
    } else {
      document.execCommand('createLink', false, cleanUrl);
    }
    saveSelection();
    refreshActiveFormats();
    emitChange();
  };

  const isEmpty = !value || value.replace(/<[^>]*>/g, '').trim() === '';

  return (
    <div className="rounded-lg border border-slate-300 overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-slate-200 bg-slate-50/80 text-slate-600 select-none">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('undo')}
          title="Undo"
          className="p-1.5 rounded hover:bg-slate-200/70 transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('redo')}
          title="Redo"
          className="p-1.5 rounded hover:bg-slate-200/70 transition cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-1" />

        <select
          value={activeFormats.block}
          onMouseDown={() => saveSelection()}
          onChange={(e) => handleHeadingChange(e.target.value)}
          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
          aria-label="Text format"
        >
          <option value="p">Paragraph</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>

        <span className="h-4 w-px bg-slate-300 mx-1" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('bold')}
          title="Bold (Ctrl+B)"
          className={`p-1.5 rounded transition cursor-pointer ${
            activeFormats.bold
              ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
              : 'hover:bg-slate-200/70'
          }`}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('italic')}
          title="Italic (Ctrl+I)"
          className={`p-1.5 rounded transition cursor-pointer ${
            activeFormats.italic
              ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
              : 'hover:bg-slate-200/70'
          }`}
        >
          <Italic className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-1" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('insertUnorderedList')}
          title="Bullet List"
          className={`p-1.5 rounded transition cursor-pointer ${
            activeFormats.ul
              ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
              : 'hover:bg-slate-200/70'
          }`}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execCmd('insertOrderedList')}
          title="Numbered List"
          className={`p-1.5 rounded transition cursor-pointer ${
            activeFormats.ol
              ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
              : 'hover:bg-slate-200/70'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-1" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleInsertLink}
          title="Insert Link"
          className="p-1.5 rounded hover:bg-slate-200/70 transition cursor-pointer"
        >
          <Link2 className="w-4 h-4" />
        </button>
      </div>

      {/* Editable Rich Text Canvas */}
      <div className="relative">
        {isEmpty && (
          <div
            dir={dir}
            className={`pointer-events-none absolute top-4 left-4 right-4 text-sm text-slate-400 select-none ${
              isDhivehi ? 'font-thaana text-right' : 'text-left'
            }`}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir={dir}
          onInput={() => {
            saveSelection();
            refreshActiveFormats();
            emitChange();
          }}
          onKeyUp={() => {
            saveSelection();
            refreshActiveFormats();
          }}
          onMouseUp={() => {
            saveSelection();
            refreshActiveFormats();
          }}
          onFocus={() => refreshActiveFormats()}
          style={{ minHeight: `${minHeight}px` }}
          className={`w-full p-4 max-h-[520px] overflow-y-auto text-sm text-slate-800 focus:outline-none [&_h1]:text-2xl [&_h1]:font-extrabold [&_h1]:my-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:my-2.5 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:my-2 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_li]:my-1 [&_a]:text-blue-600 [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic ${
            isDhivehi ? 'font-thaana text-right leading-loose [&_ul]:pr-6 [&_ul]:pl-0 [&_ol]:pr-6 [&_ol]:pl-0' : 'leading-relaxed'
          }`}
        />
      </div>
    </div>
  );
}
