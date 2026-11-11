'use client';

import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { SingleBlockRenderer } from '@/components/BlockRenderer';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import { useApp } from '@/components/AppProvider';
import {
  BLOCK_CATALOG,
  PageBuilderBlock,
  BlockType,
  BlockStyle,
  validateLayoutEnvelope,
  RIDHALI_LAYOUT_SCHEMA_VERSION,
} from '@/lib/builder-types';
import { BUILDER_PAGE_TEMPLATES } from '@/lib/page-templates';
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from '@hello-pangea/dnd';
import {
  Blocks,
  Plus,
  Trash2,
  Copy,
  ClipboardPaste,
  Undo2,
  Redo2,
  Smartphone,
  Tablet,
  Monitor,
  Save,
  Eye,
  Sliders,
  CheckCircle2,
  GripVertical,
  Globe,
  Image as ImageIcon,
  Layers,
  Sparkles,
  BookOpen,
  FolderTree,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  FileText,
} from 'lucide-react';

interface ReusableSectionRecord {
  id: string;
  nameEn: string;
  nameDv: string;
  category: string;
  syncMode: 'CENTRAL' | 'COPY';
  blockType: string;
  blocksJson: string;
}

interface PageRecord {
  id: string;
  slug: string;
  titleEn: string;
  titleDv: string;
  status: string;
  statusEn: string;
  statusDv: string;
  type: string;
  builderBlocks?: string;
  updatedAt: string;
}

function RidhaliVisualPageBuilder() {
  const searchParams = useSearchParams();
  const initialPostId = searchParams.get('postId');
  const { lang, setLang, user } = useApp();
  const isDv = lang === 'dv';

  // State: Pages and Sections
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [reusableSections, setReusableSections] = useState<ReusableSectionRecord[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string>(initialPostId || '');

  // State: Page Metadata
  const [titleEn, setTitleEn] = useState<string>('New Page');
  const [titleDv, setTitleDv] = useState<string>('އައު ޞަފްޙާ');
  const [slug, setSlug] = useState<string>('');
  const [status, setStatus] = useState<string>('DRAFT');
  const [statusEn, setStatusEn] = useState<string>('DRAFT');
  const [statusDv, setStatusDv] = useState<string>('DRAFT');

  // State: Canvas Blocks & History
  const [blocks, setBlocks] = useState<PageBuilderBlock[]>([]);
  const [history, setHistory] = useState<PageBuilderBlock[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const isUndoRedoAction = useRef(false);

  // State: Bilingual Layout Modes (Independent EN LTR and DV RTL layout envelopes)
  const [builderLang, setBuilderLang] = useState<'en' | 'dv'>('en');
  const [blocksEn, setBlocksEn] = useState<PageBuilderBlock[]>([]);
  const [blocksDv, setBlocksDv] = useState<PageBuilderBlock[]>([]);

  // Switch builder active canvas layout mode
  const handleSwitchBuilderLang = (target: 'en' | 'dv') => {
    if (target === builderLang) return;
    if (builderLang === 'en') {
      setBlocksEn(blocks);
    } else {
      setBlocksDv(blocks);
    }

    setBuilderLang(target);
    const targetBlocks = target === 'en' ? blocksEn : blocksDv;
    setBlocks(targetBlocks);
    setHistory([JSON.parse(JSON.stringify(targetBlocks))]);
    setHistoryIndex(0);
    setSelectedBlockId(targetBlocks[0]?.id || null);
  };

  // Clone layout structure from the other language without clobbering original
  const handleCopyOtherLayout = () => {
    const source = builderLang === 'en' ? blocksDv : blocksEn;
    if (!source || source.length === 0) {
      setSaveMessage(isDv ? 'ކޮޕީކުރާނެ އަނެއް ބަހުގެ ލޭއައުޓެއް ނެތް' : 'No layout in other language to copy');
      setTimeout(() => setSaveMessage(''), 2500);
      return;
    }
    const cloned = JSON.parse(JSON.stringify(source)).map((b: PageBuilderBlock) => ({
      ...b,
      id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    }));
    updateBlocksWithHistory(cloned);
    setSaveMessage(
      builderLang === 'dv'
        ? 'އިނގިރޭސި ލޭއައުޓް ދިވެހި ލޭއައުޓަށް ކޮޕީކުރެވިއްޖެ'
        : 'Copied Dhivehi layout structure to English'
    );
    setTimeout(() => setSaveMessage(''), 3000);
  };

  // State: Block Selection & Clipboard
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [copiedBlock, setCopiedBlock] = useState<PageBuilderBlock | null>(null);

  // State: Editor UI Controls
  const [activeTabLeft, setActiveTabLeft] = useState<'blocks' | 'templates' | 'reusable' | 'tree'>('blocks');
  const [searchBlockQuery, setSearchBlockQuery] = useState('');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // State: Media Library Picker
  const [mediaPickerOpen, setMediaPickerOpen] = useState<boolean>(false);
  const [mediaTargetField, setMediaTargetField] = useState<'imageUrl' | 'gallery'>('imageUrl');

  // Record history snapshot on block changes
  const updateBlocksWithHistory = (newBlocks: PageBuilderBlock[], pushHistory = true) => {
    setBlocks(newBlocks);
    setHasUnsavedChanges(true);

    if (pushHistory && !isUndoRedoAction.current) {
      const nextHistory = history.slice(0, historyIndex + 1);
      nextHistory.push(JSON.parse(JSON.stringify(newBlocks)));
      // Limit history to last 30 snapshots
      if (nextHistory.length > 30) nextHistory.shift();
      setHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
    }
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      isUndoRedoAction.current = true;
      const targetIndex = historyIndex - 1;
      const targetState = JSON.parse(JSON.stringify(history[targetIndex]));
      setBlocks(targetState);
      setHistoryIndex(targetIndex);
      setTimeout(() => {
        isUndoRedoAction.current = false;
      }, 50);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      isUndoRedoAction.current = true;
      const targetIndex = historyIndex + 1;
      const targetState = JSON.parse(JSON.stringify(history[targetIndex]));
      setBlocks(targetState);
      setHistoryIndex(targetIndex);
      setTimeout(() => {
        isUndoRedoAction.current = false;
      }, 50);
    }
  };

  // Load Pages & Reusable Sections
  const loadBuilderData = async () => {
    const [pRes, rRes] = await Promise.all([
      fetch('/api/posts?all=true&type=PAGE'),
      fetch('/api/reusable-sections'),
    ]);

    if (pRes.ok) {
      const d = await pRes.json();
      const loadedPages: PageRecord[] = d.posts || [];
      setPages(loadedPages);
      if (!selectedPostId && loadedPages.length > 0) {
        setSelectedPostId(loadedPages[0].id);
      }
    }
    if (rRes.ok) {
      const rd = await rRes.json();
      setReusableSections(rd.sections || []);
    }
  };

  useEffect(() => {
    loadBuilderData();
  }, [initialPostId]);

  // Load single page layout when selectedPostId changes
  useEffect(() => {
    if (!selectedPostId || selectedPostId === 'NEW') {
      setTitleEn('New Page');
      setTitleDv('އައު ޞަފްޙާ');
      setSlug('');
      setStatus('DRAFT');
      setStatusEn('DRAFT');
      setStatusDv('DRAFT');
      setBlocks([]);
      setHistory([[]]);
      setHistoryIndex(0);
      setSelectedBlockId(null);
      setHasUnsavedChanges(false);
      return;
    }

    async function fetchPageDetails() {
      const res = await fetch(`/api/posts/${selectedPostId}`);
      if (res.ok) {
        const d = await res.json();
        const p = d.post;
        if (p) {
          setTitleEn(p.titleEn || 'Untitled');
          setTitleDv(p.titleDv || 'ސުރުޚީ ނެތް ޞަފްޙާ');
          setSlug(p.slug || '');
          setStatus(p.status || 'DRAFT');
          setStatusEn(p.statusEn || 'DRAFT');
          setStatusDv(p.statusDv || 'DRAFT');

          const validationEn = validateLayoutEnvelope(p.builderBlocks);
          const loadedBlocksEn = validationEn.blocks || [];
          setBlocksEn(loadedBlocksEn);

          const validationDv = validateLayoutEnvelope(p.builderBlocksDv || '[]');
          const loadedBlocksDv = validationDv.blocks || [];
          setBlocksDv(loadedBlocksDv);

          const initialActive = builderLang === 'en' ? loadedBlocksEn : (loadedBlocksDv.length > 0 ? loadedBlocksDv : loadedBlocksEn);
          setBlocks(initialActive);
          setHistory([JSON.parse(JSON.stringify(initialActive))]);
          setHistoryIndex(0);
          setSelectedBlockId(initialActive[0]?.id || null);
          setHasUnsavedChanges(false);
        }
      }
    }
    fetchPageDetails();
  }, [selectedPostId]);

  // Drag-and-drop handler using @hello-pangea/dnd
  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const sourceIdx = result.source.index;
    const destIdx = result.destination.index;
    if (sourceIdx === destIdx) return;

    const copy = Array.from(blocks);
    const [moved] = copy.splice(sourceIdx, 1);
    copy.splice(destIdx, 0, moved);

    updateBlocksWithHistory(copy);
  };

  // Add block to canvas
  const handleAddBlock = (type: BlockType) => {
    const catalogItem = BLOCK_CATALOG.find((b) => b.type === type);
    if (!catalogItem) return;

    const newBlock: PageBuilderBlock = {
      id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: catalogItem.type,
      label: catalogItem.nameEn,
      style: { ...catalogItem.defaultStyle },
      data: JSON.parse(JSON.stringify(catalogItem.defaultData)),
    };

    const next = [...blocks, newBlock];
    updateBlocksWithHistory(next);
    setSelectedBlockId(newBlock.id);
  };

  // Apply full page template
  const handleApplyTemplate = (template: (typeof BUILDER_PAGE_TEMPLATES)[0]) => {
    const instantiatedBlocks: PageBuilderBlock[] = JSON.parse(JSON.stringify(template.blocks)).map(
      (b: PageBuilderBlock) => ({
        ...b,
        id: `blk-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      })
    );

    updateBlocksWithHistory(instantiatedBlocks);
    if (instantiatedBlocks.length > 0) {
      setSelectedBlockId(instantiatedBlocks[0].id);
    }
    setSaveMessage(isDv ? `ޓެމްޕްލޭޓް އެޅިއްޖެ: ${template.nameDv}` : `Applied template: ${template.nameEn}`);
    setTimeout(() => setSaveMessage(''), 3500);
  };

  // Insert reusable section into canvas
  const handleInsertReusable = (sec: ReusableSectionRecord, mode: 'CENTRAL' | 'COPY') => {
    try {
      const parsed = JSON.parse(sec.blocksJson || '[]');
      const sourceBlock: PageBuilderBlock = Array.isArray(parsed) ? parsed[0] : parsed;
      if (!sourceBlock) return;

      const newBlock: PageBuilderBlock = {
        ...JSON.parse(JSON.stringify(sourceBlock)),
        id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        label: mode === 'CENTRAL' ? `[Synced] ${sec.nameEn}` : `${sec.nameEn} (Copy)`,
        reusableSectionId: mode === 'CENTRAL' ? sec.id : undefined,
        syncMode: mode,
      };

      const next = [...blocks, newBlock];
      updateBlocksWithHistory(next);
      setSelectedBlockId(newBlock.id);
    } catch {
      // ignore invalid json
    }
  };

  // Duplicate, Delete, Copy, Paste
  const handleDuplicateBlock = (id: string) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const original = blocks[idx];
    const clone: PageBuilderBlock = {
      ...JSON.parse(JSON.stringify(original)),
      id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: `${original.label} (Copy)`,
    };

    const next = [...blocks];
    next.splice(idx + 1, 0, clone);
    updateBlocksWithHistory(next);
    setSelectedBlockId(clone.id);
  };

  const handleDeleteBlock = (id: string) => {
    const next = blocks.filter((b) => b.id !== id);
    updateBlocksWithHistory(next);
    if (selectedBlockId === id) {
      setSelectedBlockId(next[0]?.id || null);
    }
  };

  const handleCopyBlock = (b: PageBuilderBlock) => {
    setCopiedBlock(JSON.parse(JSON.stringify(b)));
    setSaveMessage(isDv ? 'ބްލޮކް ކޮޕީކުރެވިއްޖެ' : 'Block copied to clipboard');
    setTimeout(() => setSaveMessage(''), 2500);
  };

  const handlePasteBlock = () => {
    if (!copiedBlock) return;
    const clone: PageBuilderBlock = {
      ...JSON.parse(JSON.stringify(copiedBlock)),
      id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: `${copiedBlock.label} (Pasted)`,
    };
    const next = [...blocks, clone];
    updateBlocksWithHistory(next);
    setSelectedBlockId(clone.id);
  };

  // Save Page & Revisions to Database
  const handleSavePage = async (publishImmediate = false) => {
    setSaving(true);
    setSaveMessage('');

    try {
      const targetStatus = publishImmediate ? 'PUBLISHED' : status;
      const targetStatusEn = publishImmediate ? 'PUBLISHED' : statusEn;
      const targetStatusDv = publishImmediate ? 'PUBLISHED' : statusDv;

      const currentBlocks = blocks;
      const targetEnBlocks = builderLang === 'en' ? currentBlocks : blocksEn;
      const targetDvBlocks = builderLang === 'dv' ? currentBlocks : blocksDv;

      // Construct validated JSON envelopes for both languages
      const layoutEnvelopeEn = {
        version: RIDHALI_LAYOUT_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        blocks: targetEnBlocks,
      };

      const layoutEnvelopeDv = {
        version: RIDHALI_LAYOUT_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        blocks: targetDvBlocks,
      };

      const payload = {
        titleEn: titleEn || 'Untitled Page',
        titleDv: titleDv || 'ސުރުޚީ ނެތް ޞަފްޙާ',
        slug: slug || undefined,
        type: 'PAGE',
        status: targetStatus,
        statusEn: targetStatusEn,
        statusDv: targetStatusDv,
        useBuilder: true,
        builderBlocks: JSON.stringify(layoutEnvelopeEn),
        builderBlocksDv: JSON.stringify(layoutEnvelopeDv),
        targetLanguage: builderLang,
        contentEn: `Interactive Page with ${targetEnBlocks.length} blocks`,
        contentDv: `${targetDvBlocks.length} ބްލޮކް އެކުލެވޭ ޞަފްޙާ`,
        revisionNote: publishImmediate
          ? `Published via Visual Builder (${builderLang.toUpperCase()} - ${currentBlocks.length} blocks)`
          : `Draft saved via Visual Builder (${builderLang.toUpperCase()} - ${currentBlocks.length} blocks)`,
      };

      const isNew = !selectedPostId || selectedPostId === 'NEW';
      const res = await fetch(isNew ? '/api/posts' : `/api/posts/${selectedPostId}`, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const d = await res.json();
        setSelectedPostId(d.post.id);
        setSlug(d.post.slug);
        setStatus(d.post.status);
        setStatusEn(d.post.statusEn);
        setStatusDv(d.post.statusDv);
        setHasUnsavedChanges(false);
        setSaveMessage(
          publishImmediate
            ? isDv
              ? 'ޞަފްޙާ ކާމިޔާބުކަމާއެކު ޝާއިޢުކުރެވިއްޖެ!'
              : 'Page successfully published live!'
            : isDv
            ? 'ޑްރާފްޓާއި ރިވިޜަން ރައްކާކުރެވިއްޖެ!'
            : 'Page layout & revision snapshot saved!'
        );
        await loadBuilderData();
        setTimeout(() => setSaveMessage(''), 4000);
      } else {
        const err = await res.json();
        setSaveMessage(`Error: ${err.error || 'Failed to save'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || null;

  // Selected block data & style mutators
  const updateSelectedBlockData = (key: string, value: unknown) => {
    if (!selectedBlockId) return;
    const next = blocks.map((b) =>
      b.id === selectedBlockId ? { ...b, data: { ...b.data, [key]: value } } : b
    );
    updateBlocksWithHistory(next);
  };

  const updateSelectedBlockStyle = (key: keyof BlockStyle, value: unknown) => {
    if (!selectedBlockId) return;
    const next = blocks.map((b) =>
      b.id === selectedBlockId ? { ...b, style: { ...b.style, [key]: value } } : b
    );
    updateBlocksWithHistory(next);
  };

  const filteredCatalog = BLOCK_CATALOG.filter((item) => {
    if (!searchBlockQuery.trim()) return true;
    const q = searchBlockQuery.toLowerCase();
    return (
      item.nameEn.toLowerCase().includes(q) ||
      item.nameDv.includes(searchBlockQuery) ||
      item.category.includes(q)
    );
  });

  return (
    <div className="flex-1 flex flex-col bg-slate-100 min-h-screen text-slate-900 select-none">
      {/* 1. TOP BUILDER TOOLBAR */}
      <header className="bg-slate-950 text-white border-b border-slate-800 px-4 py-2.5 sticky top-0 z-40 shadow-md">
        <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Brand, Page Switcher & Title */}
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2 group">
              <img
                src="/ridhali-logo.png"
                alt="Ridhali"
                className="w-9 h-9 rounded-full bg-white p-0.5 object-contain"
              />
              <div className="hidden sm:block">
                <div className="text-xs font-extrabold uppercase tracking-tight text-white group-hover:text-sky-400 transition">
                  {isDv ? 'ރިދަލި ޕޭޖް ބިލްޑަރ' : 'Ridhali Visual Builder'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">v{RIDHALI_LAYOUT_SCHEMA_VERSION}</div>
              </div>
            </Link>

            <span className="text-slate-700 hidden sm:inline">|</span>

            <select
              value={selectedPostId}
              onChange={(e) => setSelectedPostId(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-xs rounded-xl px-3 py-1.5 text-slate-200 font-semibold focus:outline-none"
            >
              <option value="NEW">+ Create New Page</option>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titleEn} ({p.status})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={titleEn}
              onChange={(e) => {
                setTitleEn(e.target.value);
                setHasUnsavedChanges(true);
              }}
              placeholder="Page Title (EN)..."
              className="bg-slate-900 border border-slate-700 text-xs rounded-xl px-3 py-1.5 text-white font-bold w-40 sm:w-56 focus:outline-none"
            />
          </div>

          {/* Center: Undo/Redo & Responsive Device Previews */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30 rounded-lg hover:bg-slate-800"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30 rounded-lg hover:bg-slate-800"
                title="Redo (Ctrl+Y)"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewport === 'desktop' ? 'bg-slate-800 text-sky-400 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Desktop View (100% width)"
              >
                <Monitor className="w-4 h-4" />
                <span className="hidden md:inline">Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('tablet')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewport === 'tablet' ? 'bg-slate-800 text-sky-400 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Tablet View (768px width)"
              >
                <Tablet className="w-4 h-4" />
                <span className="hidden md:inline">Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewport === 'mobile' ? 'bg-slate-800 text-sky-400 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Mobile View (390px width)"
              >
                <Smartphone className="w-4 h-4" />
                <span className="hidden md:inline">Mobile</span>
              </button>
            </div>

            {/* Bilingual Builder Layout Selector */}
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => handleSwitchBuilderLang('en')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  builderLang === 'en'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Edit English (LTR) Page Layout"
              >
                <span>EN Layout</span>
                <span className="text-[10px] px-1 py-0.2 rounded bg-slate-800/80 text-sky-200">LTR</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchBuilderLang('dv')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  builderLang === 'dv'
                    ? 'bg-sky-600 text-white shadow font-thaana'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Edit Dhivehi Thaana (RTL) Page Layout"
              >
                <span>ދިވެހި ލޭއައުޓް</span>
                <span className="text-[10px] px-1 py-0.2 rounded bg-slate-800/80 text-sky-200">RTL</span>
              </button>
            </div>

            {/* Layout Cloning between languages */}
            <button
              type="button"
              onClick={handleCopyOtherLayout}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-sky-300 hover:bg-slate-850 flex items-center gap-1"
              title={
                builderLang === 'en'
                  ? 'Clone Dhivehi blocks layout structure into English'
                  : 'އިނގިރޭސި ލޭއައުޓްގެ އޮނިގަނޑު ދިވެހި ލޭއައުޓަށް ކޮޕީކުރައްވާ'
              }
            >
              <Copy className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden xl:inline">
                {builderLang === 'en' ? 'Copy from DV' : 'އިނގިރޭސި ލޭއައުޓުން ކޮޕީ'}
              </span>
            </button>
          </div>

          {/* Right: Save, Publish & Live Preview */}
          <div className="flex items-center gap-2">
            {/* Independent Publication Status Selectors */}
            <div className="hidden lg:flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
              <span className="text-[10px] uppercase font-bold text-slate-500 px-1">EN:</span>
              <select
                value={statusEn}
                onChange={(e) => {
                  setStatusEn(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                className="bg-slate-800 text-slate-200 font-bold rounded-lg px-2 py-1 focus:outline-none"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>

              <span className="text-[10px] uppercase font-bold text-slate-500 px-1">DV:</span>
              <select
                value={statusDv}
                onChange={(e) => {
                  setStatusDv(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                className="bg-slate-800 text-slate-200 font-bold rounded-lg px-2 py-1 font-thaana focus:outline-none"
              >
                <option value="DRAFT">ޑްރާފްޓް</option>
                <option value="PUBLISHED">ޝާއިޢު</option>
                <option value="ARCHIVED">އަރުޝީފް</option>
              </select>
            </div>
            {saveMessage && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4" />
                {saveMessage}
              </span>
            )}

            {slug && (
              <Link
                href={`/article/${slug}`}
                target="_blank"
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800"
                title="Preview Live Page"
              >
                <Eye className="w-4 h-4" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => handleSavePage(false)}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition"
            >
              <Save className="w-4 h-4 inline mr-1" />
              <span>{saving ? 'Saving...' : 'Save Draft'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSavePage(true)}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-extrabold text-slate-950 shadow-md transition"
            >
              <Sparkles className="w-4 h-4 inline mr-1" />
              <span>Publish</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. THREE-PANE VISUAL BUILDER WORKSPACE */}
      <div className="flex-1 max-w-[1700px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 md:p-6 items-start">
        {/* LEFT PANEL: Elements, Templates, Reusable Sections & Layer Tree */}
        <aside className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4 max-h-[85vh] flex flex-col">
          {/* Tab Navigation */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveTabLeft('blocks')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTabLeft === 'blocks' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Blocks
            </button>
            <button
              type="button"
              onClick={() => setActiveTabLeft('templates')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTabLeft === 'templates' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Templates
            </button>
            <button
              type="button"
              onClick={() => setActiveTabLeft('reusable')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTabLeft === 'reusable' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reusable
            </button>
            <button
              type="button"
              onClick={() => setActiveTabLeft('tree')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTabLeft === 'tree' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tree ({blocks.length})
            </button>
          </div>

          {/* TAB 1: SEARCHABLE BLOCK CATALOG */}
          {activeTabLeft === 'blocks' && (
            <div className="flex-1 flex flex-col space-y-3 overflow-hidden">
              <div className="relative">
                <input
                  type="text"
                  value={searchBlockQuery}
                  onChange={(e) => setSearchBlockQuery(e.target.value)}
                  placeholder="Search elements (heading, card, ad...)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => handleAddBlock(item.type)}
                    className="w-full text-left p-3 rounded-2xl border border-slate-200 hover:border-sky-500 hover:bg-sky-50/40 transition group flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 group-hover:text-sky-700">
                        {isDv ? item.nameDv : item.nameEn}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">
                        {item.descriptionEn}
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-slate-400 group-hover:text-sky-600 shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: FULL PAGE TEMPLATES */}
          {activeTabLeft === 'templates' && (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              <p className="text-xs text-slate-500">
                Click any template to populate the canvas with a customizable layout structure.
              </p>
              {BUILDER_PAGE_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="font-bold text-xs text-slate-900">{isDv ? tpl.nameDv : tpl.nameEn}</div>
                  <p className="text-[11px] text-slate-500">{tpl.descriptionEn}</p>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="w-full py-1.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs transition"
                  >
                    Insert Template Layout
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: REUSABLE SECTIONS */}
          {activeTabLeft === 'reusable' && (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {reusableSections.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No reusable sections yet. Select a block and click &quot;Save to Reusable&quot; in the right inspector.
                </div>
              ) : (
                reusableSections.map((sec) => (
                  <div key={sec.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span>{isDv ? sec.nameDv : sec.nameEn}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-200 font-mono">
                        {sec.syncMode}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleInsertReusable(sec, 'CENTRAL')}
                        className="flex-1 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-bold"
                      >
                        Insert Synced
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertReusable(sec, 'COPY')}
                        className="flex-1 py-1 rounded-lg border border-slate-300 text-slate-700 text-[10px] font-bold"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: CANVAS LAYER TREE */}
          {activeTabLeft === 'tree' && (
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {blocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  onClick={() => setSelectedBlockId(blk.id)}
                  className={`p-2.5 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition ${
                    selectedBlockId === blk.id
                      ? 'bg-sky-50 border-sky-500 text-sky-950 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {blk.label} ({blk.type})
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyBlock(blk);
                      }}
                      className="p-1 hover:text-sky-600"
                      title="Copy Block"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteBlock(blk.id);
                      }}
                      className="p-1 hover:text-red-600"
                      title="Delete Block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* CENTER PANEL: VISUAL PAGE CANVAS (DRAG AND DROP) */}
        <main className="lg:col-span-6 flex flex-col items-center">
          <div
            dir={builderLang === 'dv' ? 'rtl' : 'ltr'}
            className={`w-full transition-all duration-300 bg-slate-200/75 p-4 md:p-6 rounded-3xl border border-slate-300 shadow-inner min-h-[750px] ${
              builderLang === 'dv' ? 'font-faruma font-thaana' : 'font-sans'
            } ${
              viewport === 'mobile'
                ? 'max-w-[390px]'
                : viewport === 'tablet'
                ? 'max-w-[768px]'
                : 'max-w-full'
            }`}
          >
            {/* Top Canvas Bar with Paste Option */}
            {copiedBlock && (
              <div className="mb-4 p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between text-xs text-indigo-900">
                <span>Copied Block: <strong>{copiedBlock.label}</strong></span>
                <button
                  type="button"
                  onClick={handlePasteBlock}
                  className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste Here</span>
                </button>
              </div>
            )}

            {blocks.length === 0 ? (
              <div className="h-96 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-400 rounded-3xl text-slate-500 space-y-3">
                <Blocks className="w-12 h-12 opacity-40 text-slate-600" />
                <div className="text-sm font-bold text-slate-700">Page Canvas is Empty</div>
                <p className="text-xs text-slate-500 max-w-sm">
                  Add elements from the left panel or choose a starter template from the Templates tab.
                </p>
              </div>
            ) : (
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="canvas-droppable">
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="space-y-4"
                    >
                      {blocks.map((block, index) => {
                        const isSelected = selectedBlockId === block.id;

                        return (
                          <Draggable key={block.id} draggableId={block.id} index={index}>
                            {(dragProvided, snapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                onClick={() => setSelectedBlockId(block.id)}
                                className={`group relative rounded-2xl transition-all ${
                                  snapshot.isDragging ? 'shadow-2xl ring-2 ring-sky-500 opacity-90' : ''
                                } ${
                                  isSelected
                                    ? 'ring-2 ring-sky-600 shadow-md bg-white'
                                    : 'hover:ring-1 hover:ring-slate-400 bg-white/90'
                                }`}
                              >
                                {/* Block Action Floating Bar */}
                                <div
                                  className={`absolute -top-3 right-3 z-30 flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shadow transition-all ${
                                    isSelected
                                      ? 'bg-sky-600 text-white opacity-100'
                                      : 'bg-slate-900 text-slate-200 opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <div
                                    {...dragProvided.dragHandleProps}
                                    className="cursor-grab active:cursor-grabbing p-0.5"
                                    title="Drag to Reorder Block"
                                  >
                                    <GripVertical className="w-3.5 h-3.5" />
                                  </div>
                                  <span>{block.label}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDuplicateBlock(block.id);
                                    }}
                                    className="p-1 hover:text-sky-300"
                                    title="Duplicate"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteBlock(block.id);
                                    }}
                                    className="p-1 hover:text-red-300"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>

                                {/* Shared WYSIWYG Single Block Renderer */}
                                <div className="p-2">
                                  <SingleBlockRenderer block={block} lang={builderLang} />
                                </div>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </div>
        </main>

        {/* RIGHT PANEL: SELECTED ELEMENT SETTINGS & STYLING CONTROLS */}
        <aside className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4 max-h-[85vh] overflow-y-auto sticky top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Block Inspector
              </h3>
            </div>
            {selectedBlock && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {selectedBlock.type}
              </span>
            )}
          </div>

          {!selectedBlock ? (
            <p className="text-xs text-slate-400 py-16 text-center">
              Select any block on the canvas to configure its content, bilingual translations, media assets, typography, and styling.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              {/* English & Dhivehi Headlines */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Title (English LTR)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={selectedBlock.data.titleEn || ''}
                  onChange={(e) => updateSelectedBlockData('titleEn', e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ސުރުޚީ (Dhivehi Thaana RTL - Faruma)
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={selectedBlock.data.titleDv || ''}
                  onChange={(e) => updateSelectedBlockData('titleDv', e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 font-faruma"
                />
              </div>

              {/* Subtitles (if supported) */}
              {(selectedBlock.type === 'hero' ||
                selectedBlock.type === 'cta_banner' ||
                selectedBlock.type === 'card') && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Subtitle (EN)</label>
                    <textarea
                      rows={2}
                      value={selectedBlock.data.subtitleEn || ''}
                      onChange={(e) => updateSelectedBlockData('subtitleEn', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">فرعي ސުރުޚީ (DV)</label>
                    <textarea
                      rows={2}
                      dir="rtl"
                      value={selectedBlock.data.subtitleDv || ''}
                      onChange={(e) => updateSelectedBlockData('subtitleDv', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 font-faruma"
                    />
                  </div>
                </>
              )}

              {/* Rich Body Text (if supported) */}
              {(selectedBlock.type === 'rich_text' ||
                selectedBlock.type === 'card' ||
                selectedBlock.type === 'icon_box') && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Body Text (EN LTR)</label>
                    <textarea
                      rows={4}
                      value={selectedBlock.data.bodyEn || ''}
                      onChange={(e) => updateSelectedBlockData('bodyEn', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">މައިގަނޑު ލިޔުން (DV RTL)</label>
                    <textarea
                      rows={4}
                      dir="rtl"
                      value={selectedBlock.data.bodyDv || ''}
                      onChange={(e) => updateSelectedBlockData('bodyDv', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-faruma leading-loose"
                    />
                  </div>
                </>
              )}

              {/* Media Library Integration (Image / Banner / Video) */}
              {(selectedBlock.type === 'image' ||
                selectedBlock.type === 'hero' ||
                selectedBlock.type === 'card') && (
                <div className="space-y-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <label className="block font-bold text-slate-700">Media Asset</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={selectedBlock.data.imageUrl || ''}
                      onChange={(e) => updateSelectedBlockData('imageUrl', e.target.value)}
                      placeholder="/uploads/..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTargetField('imageUrl');
                        setMediaPickerOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1 shrink-0"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Library</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Button & Link Destination */}
              {(selectedBlock.type === 'button' ||
                selectedBlock.type === 'link' ||
                selectedBlock.type === 'hero' ||
                selectedBlock.type === 'cta_banner') && (
                <div className="space-y-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <label className="block font-bold text-slate-700">Button / Link Destination</label>
                  <input
                    type="text"
                    value={selectedBlock.data.buttonUrl || selectedBlock.data.url || ''}
                    onChange={(e) => {
                      updateSelectedBlockData('buttonUrl', e.target.value);
                      updateSelectedBlockData('url', e.target.value);
                    }}
                    placeholder="https:// or /portal"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Label (EN)</label>
                      <input
                        type="text"
                        value={selectedBlock.data.buttonTextEn || ''}
                        onChange={(e) => updateSelectedBlockData('buttonTextEn', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Label (DV)</label>
                      <input
                        type="text"
                        dir="rtl"
                        value={selectedBlock.data.buttonTextDv || ''}
                        onChange={(e) => updateSelectedBlockData('buttonTextDv', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-slate-300 font-faruma text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Column Settings (if Columns Grid) */}
              {selectedBlock.type === 'columns' && (
                <div className="space-y-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <label className="block font-bold text-slate-700">Columns Layout</label>
                  <select
                    value={selectedBlock.data.columnCount || 2}
                    onChange={(e) => {
                      const c = parseInt(e.target.value, 10);
                      const currentCols = selectedBlock.data.columns || [];
                      const newCols = [...currentCols];
                      while (newCols.length < c) newCols.push([]);
                      updateSelectedBlockData('columnCount', c);
                      updateSelectedBlockData('columns', newCols.slice(0, c));
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value={2}>2 Columns</option>
                    <option value={3}>3 Columns</option>
                    <option value={4}>4 Columns</option>
                  </select>
                </div>
              )}

              {/* STYLING CONTROLS */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Visual Appearance & Spacing
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Background</label>
                    <input
                      type="color"
                      value={selectedBlock.style?.backgroundColor || '#ffffff'}
                      onChange={(e) => updateSelectedBlockStyle('backgroundColor', e.target.value)}
                      className="w-full h-8 rounded-lg cursor-pointer border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Text Color</label>
                    <input
                      type="color"
                      value={selectedBlock.style?.textColor || '#0f172a'}
                      onChange={(e) => updateSelectedBlockStyle('textColor', e.target.value)}
                      className="w-full h-8 rounded-lg cursor-pointer border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Padding</label>
                    <select
                      value={selectedBlock.style?.paddingY || 'md'}
                      onChange={(e) => updateSelectedBlockStyle('paddingY', e.target.value as any)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                    >
                      <option value="none">None</option>
                      <option value="xs">Extra Small (XS)</option>
                      <option value="sm">Small (SM)</option>
                      <option value="md">Medium (MD)</option>
                      <option value="lg">Large (LG)</option>
                      <option value="xl">Extra Large (XL)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Alignment</label>
                    <select
                      value={selectedBlock.style?.alignment || 'auto'}
                      onChange={(e) => updateSelectedBlockStyle('alignment', e.target.value as any)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                    >
                      <option value="auto">Auto (LTR/RTL Native)</option>
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Corner Radius</label>
                    <select
                      value={selectedBlock.style?.rounded || 'none'}
                      onChange={(e) => updateSelectedBlockStyle('rounded', e.target.value as any)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                    >
                      <option value="none">Square (None)</option>
                      <option value="md">Medium (8px)</option>
                      <option value="xl">Large (12px)</option>
                      <option value="2xl">2X Large (16px)</option>
                      <option value="full">Full Rounded</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Border</label>
                    <select
                      value={selectedBlock.style?.border ? 'yes' : 'no'}
                      onChange={(e) => updateSelectedBlockStyle('border', e.target.value === 'yes')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                    >
                      <option value="no">No Border</option>
                      <option value="yes">1px Border</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Media Picker Modal Connected to Persistent Media Library */}
      <MediaPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(asset: MediaAsset) => {
          if (selectedBlockId) {
            updateSelectedBlockData('imageUrl', asset.url);
            updateSelectedBlockData('mediaId', asset.id);
            if (asset.altEn) updateSelectedBlockData('imageAltEn', asset.altEn);
            if (asset.altDv) updateSelectedBlockData('imageAltDv', asset.altDv);
          }
        }}
      />
    </div>
  );
}

export default function BuilderPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-slate-500">Loading Visual Page Builder...</div>}>
      <RidhaliVisualPageBuilder />
    </Suspense>
  );
}
