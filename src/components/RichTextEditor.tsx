'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  RotateCcw,
  RotateCw,
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link2,
  Scissors,
  Minus,
  ClipboardType,
  RemoveFormatting,
  Outdent,
  Indent,
  HelpCircle,
  ImagePlus,
  Share2,
  Upload,
  X,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  isDhivehi?: boolean;
  minHeight?: number;
}

const TEXT_COLORS = [
  '#0f172a',
  '#334155',
  '#64748b',
  '#dc2626',
  '#ea580c',
  '#F37A48',
  '#ca8a04',
  '#16a34a',
  '#0284c7',
  '#2563eb',
  '#7c3aed',
  '#db2777',
];

const SPECIAL_CHARS = [
  '©', '®', '™', '€', '£', '¥', '$', '¢',
  '—', '–', '…', '«', '»', '“', '”', '‘',
  '’', '°', '±', '×', '÷', '≠', '≤', '≥',
  '✓', '✗', '★', '•', '§', '¶', 'ﷲ', 'ﷺ',
];

const SHORTCUTS = [
  { keys: 'Ctrl + B', desc: 'Bold' },
  { keys: 'Ctrl + I', desc: 'Italic' },
  { keys: 'Ctrl + Z', desc: 'Undo' },
  { keys: 'Ctrl + Y', desc: 'Redo' },
  { keys: 'Ctrl + K', desc: 'Insert / Edit Link' },
  { keys: 'Tab / Shift+Tab', desc: 'Indent / Outdent inside lists' },
  { keys: 'Ctrl + Shift + V', desc: 'Paste as Plain Text' },
];

/**
 * Converts plain text (legacy paragraphs separated by blank lines) into HTML paragraphs
 * so existing plain-text pages work seamlessly in the WYSIWYG editor.
 */
function toEditorHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';
  if (/<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br|blockquote|hr|img|figure|iframe|span|s|del)\b/i.test(raw)) {
    return raw;
  }
  return raw
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function escapeAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildSocialEmbedHtml(rawUrl: string): { html: string; platform: string } | null {
  const url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) return null;
  const safeUrl = escapeAttr(url);

  // 1. Facebook (official XFBML embed)
  if (/(?:facebook\.com|fb\.watch|fb\.com)/i.test(url)) {
    const isVideo = /\/(videos|reel|watch)\b|fb\.watch/i.test(url);
    return {
      platform: 'Facebook',
      html: `<div class="ridhali-social-embed" data-platform="facebook" data-url="${safeUrl}" contenteditable="false"><div class="${isVideo ? 'fb-video' : 'fb-post'}" data-href="${safeUrl}" data-width="500" data-show-text="true"></div><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Facebook</a></div><p><br></p>`,
    };
  }

  // 2. X / Twitter (official widgets.js blockquote)
  if (/(?:twitter\.com|x\.com)/i.test(url)) {
    const normalizedX = url.replace(/^https?:\/\/(www\.)?x\.com/i, 'https://twitter.com');
    return {
      platform: 'X (Twitter)',
      html: `<div class="ridhali-social-embed" data-platform="twitter" data-url="${safeUrl}" contenteditable="false"><blockquote class="twitter-tweet" data-dnt="true"><a href="${escapeAttr(normalizedX)}">${safeUrl}</a></blockquote></div><p><br></p>`,
    };
  }

  // 3. Instagram (official embed.js blockquote)
  if (/instagram\.com/i.test(url)) {
    const cleanIg = url.split('?')[0].replace(/\/?$/, '/');
    const safeIg = escapeAttr(cleanIg);
    return {
      platform: 'Instagram',
      html: `<div class="ridhali-social-embed" data-platform="instagram" data-url="${safeIg}" contenteditable="false"><blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${safeIg}" data-instgrm-version="14" style="max-width:540px;min-width:280px;width:100%;margin:0 auto;"><a href="${safeIg}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View post on Instagram</a></blockquote></div><p><br></p>`,
    };
  }

  // 4. TikTok (official embed.js blockquote)
  if (/tiktok\.com/i.test(url)) {
    const match = url.match(/\/video\/(\d+)/i);
    const vidAttr = match?.[1] ? ` data-video-id="${match[1]}"` : '';
    return {
      platform: 'TikTok',
      html: `<div class="ridhali-social-embed" data-platform="tiktok" data-url="${safeUrl}" contenteditable="false"><blockquote class="tiktok-embed" cite="${safeUrl}"${vidAttr} style="max-width:605px;min-width:280px;"><section><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="ridhali-social-fallback">View video on TikTok</a></section></blockquote></div><p><br></p>`,
    };
  }

  return null;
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
  const colorMenuRef = useRef<HTMLDivElement | null>(null);
  const charMenuRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isInternalChangeRef = useRef(false);

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    strike: false,
    ul: false,
    ol: false,
    alignLeft: false,
    alignCenter: false,
    alignRight: false,
    block: 'p',
  });

  const [pasteAsText, setPasteAsText] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [activeColor, setActiveColor] = useState('#0f172a');
  const [showCharMenu, setShowCharMenu] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  // Insert Image Modal state
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageCaptionInput, setImageCaptionInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState('');

  // Social Embed Modal state
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [socialUrlInput, setSocialUrlInput] = useState('');
  const [socialError, setSocialError] = useState('');
  const [embeddingSocial, setEmbeddingSocial] = useState(false);

  // Close popovers and modals when clicking outside or pressing Escape
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showColorMenu && colorMenuRef.current && !colorMenuRef.current.contains(target)) {
        setShowColorMenu(false);
      }
      if (showCharMenu && charMenuRef.current && !charMenuRef.current.contains(target)) {
        setShowCharMenu(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowColorMenu(false);
        setShowCharMenu(false);
        setShowImageModal(false);
        setShowSocialModal(false);
        setShowShortcutsModal(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showColorMenu, showCharMenu]);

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
        strike: document.queryCommandState('strikeThrough'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        alignLeft: document.queryCommandState('justifyLeft'),
        alignCenter: document.queryCommandState('justifyCenter'),
        alignRight: document.queryCommandState('justifyRight'),
        block: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'].includes(blockVal) ? blockVal : 'p',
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

  const handleBlockquote = () => {
    restoreSelection();
    const sel = window.getSelection();
    const selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    const currentBlock = (document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');

    if (currentBlock === 'blockquote') {
      document.execCommand('formatBlock', false, '<p>');
    } else if (selectedText) {
      document.execCommand(
        'insertHTML',
        false,
        `<blockquote class="ridhali-quote"><p>${escapeAttr(selectedText)}</p></blockquote><p><br></p>`
      );
    } else {
      document.execCommand('formatBlock', false, '<blockquote>');
    }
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
        `<a href="${escapeAttr(cleanUrl)}" target="_blank" rel="noopener noreferrer">${escapeAttr(cleanUrl)}</a>`
      );
    } else {
      document.execCommand('createLink', false, cleanUrl);
    }
    saveSelection();
    refreshActiveFormats();
    emitChange();
  };

  const handleInsertReadMore = () => {
    restoreSelection();
    document.execCommand(
      'insertHTML',
      false,
      `<hr class="ridhali-read-more" data-read-more="true" /><p><br></p>`
    );
    saveSelection();
    emitChange();
  };

  const handleClearFormatting = () => {
    restoreSelection();
    document.execCommand('removeFormat', false);
    document.execCommand('formatBlock', false, '<p>');
    saveSelection();
    refreshActiveFormats();
    emitChange();
  };

  const handleApplyColor = (hex: string) => {
    setActiveColor(hex);
    setShowColorMenu(false);
    execCmd('foreColor', hex);
  };

  const handleInsertSpecialChar = (char: string) => {
    setShowCharMenu(false);
    restoreSelection();
    document.execCommand('insertText', false, char);
    saveSelection();
    emitChange();
  };

  const handleUploadInlineImage = async (file: File) => {
    setUploadingImage(true);
    setImageError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'articles');
      const res = await fetch('/api/media', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.media?.url) {
        setImageUrlInput(data.media.url);
      } else {
        setImageError(data.error || 'Failed to upload image');
      }
    } catch {
      setImageError('Network error while uploading image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleConfirmInsertImage = () => {
    const src = imageUrlInput.trim();
    if (!src) {
      setImageError('Please upload an image or paste an image URL.');
      return;
    }
    const caption = imageCaptionInput.trim();
    const figHtml = caption
      ? `<figure class="ridhali-figure"><img src="${escapeAttr(src)}" alt="${escapeAttr(caption)}" /><figcaption>${escapeAttr(caption)}</figcaption></figure><p><br></p>`
      : `<figure class="ridhali-figure"><img src="${escapeAttr(src)}" alt="Article image" /></figure><p><br></p>`;

    setShowImageModal(false);
    setImageUrlInput('');
    setImageCaptionInput('');
    setImageError('');
    restoreSelection();
    document.execCommand('insertHTML', false, figHtml);
    saveSelection();
    emitChange();
  };

  const handleConfirmSocialEmbed = async () => {
    const raw = socialUrlInput.trim();
    if (!/^https?:\/\//i.test(raw)) {
      setSocialError('Please enter a valid Facebook, X/Twitter, Instagram, or TikTok link.');
      return;
    }

    setEmbeddingSocial(true);
    setSocialError('');
    let embedHtml: string | null = null;

    try {
      const res = await fetch('/api/oembed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.html) {
        embedHtml = data.html;
      } else if (res.status === 400) {
        setSocialError(data.error || 'Unsupported platform URL.');
        setEmbeddingSocial(false);
        return;
      }
    } catch {
      // Fallback to client-side official embed builder
    }

    if (!embedHtml) {
      const fallback = buildSocialEmbedHtml(raw);
      if (!fallback) {
        setSocialError('Please enter a valid Facebook, X/Twitter, Instagram, or TikTok link.');
        setEmbeddingSocial(false);
        return;
      }
      embedHtml = fallback.html;
    }

    setEmbeddingSocial(false);
    setShowSocialModal(false);
    setSocialUrlInput('');
    setSocialError('');
    restoreSelection();
    document.execCommand('insertHTML', false, embedHtml);
    saveSelection();
    emitChange();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (pasteAsText) {
      const plain = e.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, plain);
      saveSelection();
      emitChange();
      return;
    }
    const html = e.clipboardData.getData('text/html');
    if (html) {
      // Strip Word/browser clipboard comments (e.g. <!--StartFragment-->, <!--EndFragment-->),
      // metadata tags, scripts, styles, and inline font/size/background overrides so Faruma & sizing stay uniform
      const cleaned = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<xml\b[^<]*(?:(?!<\/xml>)<[^<]*)*<\/xml>/gi, '')
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
        .replace(/<(?:meta|link|title)\b[^>]*>/gi, '')
        .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\b(?:font-family|font-size|line-height|background-color|background)\s*:[^;"']*;?/gi, '');
      document.execCommand('insertHTML', false, cleaned);
    } else {
      const plain = e.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, plain);
    }
    saveSelection();
    emitChange();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleInsertLink();
    }
  };

  const isEmpty = !value || value.replace(/<[^>]*>/g, '').trim() === '' && !/<(img|iframe|hr)\b/i.test(value);

  const btnClass = (active = false) =>
    `p-1.5 rounded transition cursor-pointer ${
      active
        ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
        : 'hover:bg-slate-200/70 text-slate-600'
    }`;

  return (
    <div className="rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition relative">
      {/* Toolbar Row 1: Structure, Lists, Quote, Align, Link, Read More, Image, Social */}
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-slate-200 bg-slate-50/90 text-slate-600 select-none rounded-t-lg">
        <select
          value={activeFormats.block}
          onMouseDown={() => saveSelection()}
          onChange={(e) => handleHeadingChange(e.target.value)}
          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
          aria-label="Paragraph format"
          title="Paragraph / Heading"
        >
          <option value="p">Paragraph</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
          <option value="h5">Heading 5</option>
          <option value="h6">Heading 6</option>
        </select>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('bold')} title="Bold (Ctrl+B)" className={btnClass(activeFormats.bold)}>
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('italic')} title="Italic (Ctrl+I)" className={btnClass(activeFormats.italic)}>
          <Italic className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('strikeThrough')} title="Strikethrough" className={btnClass(activeFormats.strike)}>
          <Strikethrough className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('insertUnorderedList')} title="Bulleted List" className={btnClass(activeFormats.ul)}>
          <List className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('insertOrderedList')} title="Numbered List" className={btnClass(activeFormats.ol)}>
          <ListOrdered className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleBlockquote} title="Blockquote (Highlighted Quote Card)" className={btnClass(false)}>
          <Quote className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('justifyLeft')} title="Align Left" className={btnClass(activeFormats.alignLeft)}>
          <AlignLeft className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('justifyCenter')} title="Align Center" className={btnClass(activeFormats.alignCenter)}>
          <AlignCenter className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('justifyRight')} title="Align Right" className={btnClass(activeFormats.alignRight)}>
          <AlignRight className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleInsertLink} title="Insert / Edit Link (Ctrl+K)" className={btnClass(false)}>
          <Link2 className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleInsertReadMore} title="Insert Read More Tag" className={btnClass(false)}>
          <Scissors className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => {
            setImageError('');
            setShowImageModal(true);
          }}
          title="Insert Image"
          className="px-2 py-1 rounded hover:bg-slate-200/70 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
          <span>Image</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => {
            setSocialError('');
            setShowSocialModal(true);
          }}
          title="Embed Facebook, X/Twitter, Instagram, or TikTok Post"
          className="px-2 py-1 rounded hover:bg-slate-200/70 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5 text-orange-500" />
          <span>Social Embed</span>
        </button>
      </div>

      {/* Toolbar Row 2: HR, Text Color, Paste as Text, Clear Formatting, Special Char, Indent, Undo/Redo, Shortcuts */}
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-slate-200 bg-slate-50/50 text-slate-600 select-none relative">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('insertHorizontalRule')} title="Horizontal Line" className={btnClass(false)}>
          <Minus className="w-4 h-4" />
        </button>

        {/* Text Color Picker */}
        <div className="relative" ref={colorMenuRef}>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => {
              setShowColorMenu((v) => !v);
              setShowCharMenu(false);
            }}
            title="Text Color"
            className="px-1.5 py-1 rounded hover:bg-slate-200/70 transition cursor-pointer flex flex-col items-center justify-center leading-none"
          >
            <span className="text-xs font-extrabold text-slate-700">A</span>
            <span className="w-3.5 h-1 rounded-xs mt-0.5" style={{ backgroundColor: activeColor }} />
          </button>
          {showColorMenu && (
            <div className="absolute left-0 top-full mt-1 z-30 p-2.5 rounded-xl bg-white border border-slate-200 shadow-xl w-44">
              <div className="grid grid-cols-6 gap-1.5 mb-2">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyColor(c)}
                    className="w-5 h-5 rounded-md border border-slate-200 hover:scale-110 transition cursor-pointer"
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between text-[11px] text-slate-600 font-medium pt-1.5 border-t border-slate-100">
                <span>Custom</span>
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => handleApplyColor(e.target.value)}
                  className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setPasteAsText((v) => !v)}
          title={pasteAsText ? 'Paste as Text: ON (click to disable)' : 'Paste as Text (strips formatting when pasting)'}
          className={btnClass(pasteAsText)}
        >
          <ClipboardType className="w-4 h-4" />
        </button>

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleClearFormatting} title="Clear Formatting" className={btnClass(false)}>
          <RemoveFormatting className="w-4 h-4" />
        </button>

        {/* Special Character Picker */}
        <div className="relative" ref={charMenuRef}>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => {
              setShowCharMenu((v) => !v);
              setShowColorMenu(false);
            }}
            title="Special Character"
            className="px-2 py-1 rounded hover:bg-slate-200/70 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            Ω
          </button>
          {showCharMenu && (
            <div className="absolute left-0 top-full mt-1 z-30 p-2 rounded-xl bg-white border border-slate-200 shadow-xl w-56 grid grid-cols-8 gap-1">
              {SPECIAL_CHARS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertSpecialChar(ch)}
                  className="w-6 h-6 rounded hover:bg-slate-100 text-sm font-medium text-slate-800 flex items-center justify-center cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('outdent')} title="Decrease Indent" className={btnClass(false)}>
          <Outdent className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('indent')} title="Increase Indent" className={btnClass(false)}>
          <Indent className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('undo')} title="Undo (Ctrl+Z)" className={btnClass(false)}>
          <RotateCcw className="w-4 h-4" />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd('redo')} title="Redo (Ctrl+Y)" className={btnClass(false)}>
          <RotateCw className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-300 mx-0.5" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShowShortcutsModal(true)}
          title="Keyboard Shortcuts"
          className={btnClass(false)}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {pasteAsText && (
          <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
            Plain Text Paste ON
          </span>
        )}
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
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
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
          onFocus={() => {
            setShowColorMenu(false);
            setShowCharMenu(false);
            refreshActiveFormats();
          }}
          style={{ minHeight: `${minHeight}px` }}
          className={`ridhali-editor-canvas p-4 text-sm text-slate-800 focus:outline-none overflow-y-auto leading-relaxed [&_h1]:text-2xl [&_h1]:font-extrabold [&_h1]:my-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:my-2 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:my-1.5 [&_h4]:text-base [&_h4]:font-bold [&_h4]:my-1 [&_h5]:text-sm [&_h5]:font-bold [&_h6]:text-xs [&_h6]:font-bold [&_p]:mb-2 [&_ul]:list-disc [&_ol]:list-decimal [&_li]:my-0.5 [&_a]:text-blue-600 [&_a]:underline [&_hr]:my-4 [&_hr]:border-slate-300 [&_img]:max-w-full [&_img]:rounded-xl [&_img]:my-2 ${
            isDhivehi
              ? 'font-thaana text-right [&_ul]:pr-5 [&_ol]:pr-5'
              : 'text-left [&_ul]:pl-5 [&_ol]:pl-5'
          }`}
        />
      </div>

      {/* Insert Image Modal */}
      {showImageModal && (
        <div
          onClick={() => setShowImageModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                <ImagePlus className="w-4 h-4 text-sky-600" />
                <span>Insert Image</span>
              </div>
              <button type="button" onClick={() => setShowImageModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            {imageError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {imageError}
              </div>
            )}

            <div className="space-y-3">
              <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-sky-400 bg-slate-50 cursor-pointer transition font-semibold text-slate-700">
                <Upload className="w-4 h-4 text-sky-600" />
                <span>{uploadingImage ? 'Uploading image...' : 'Upload Image from Computer'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingImage}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadInlineImage(f);
                    e.target.value = '';
                  }}
                />
              </label>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Or Image URL</label>
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Caption (optional)</label>
                <input
                  type="text"
                  dir={dir}
                  value={imageCaptionInput}
                  onChange={(e) => setImageCaptionInput(e.target.value)}
                  placeholder="Photo caption or credit"
                  className={`w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 ${isDhivehi ? 'font-thaana' : ''}`}
                />
              </div>

              {imageUrlInput && (
                <div className="rounded-xl overflow-hidden border border-slate-200 max-h-40 bg-slate-50 flex items-center justify-center">
                  <img src={imageUrlInput} alt="Preview" className="max-h-40 object-contain" />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowImageModal(false)} className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmInsertImage} disabled={uploadingImage} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold">
                Insert Image
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embed Social Media Modal */}
      {showSocialModal && (
        <div
          onClick={() => setShowSocialModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                <Share2 className="w-4 h-4 text-orange-500" />
                <span>Embed Social Media Post</span>
              </div>
              <button type="button" onClick={() => setShowSocialModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['Facebook', 'X / Twitter', 'Instagram', 'TikTok'].map((name) => (
                <span key={name} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                  {name}
                </span>
              ))}
            </div>

            {socialError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {socialError}
              </div>
            )}

            <div>
              <label className="font-bold text-slate-700 block mb-1">Post / Video Link *</label>
              <input
                type="url"
                value={socialUrlInput}
                onChange={(e) => setSocialUrlInput(e.target.value)}
                placeholder="Paste Facebook, X/Twitter, Instagram, or TikTok URL"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowSocialModal(false)} className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50">
                Cancel
              </button>
              <button type="button" disabled={embeddingSocial} onClick={handleConfirmSocialEmbed} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold">
                {embeddingSocial ? 'Embedding...' : 'Embed Post'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcutsModal && (
        <div
          onClick={() => setShowShortcutsModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>Keyboard Shortcuts</span>
              </div>
              <button type="button" onClick={() => setShowShortcutsModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {SHORTCUTS.map((item) => (
                <div key={item.keys} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-600 font-medium">{item.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-bold text-slate-800">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-1">
              <button type="button" onClick={() => setShowShortcutsModal(false)} className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
