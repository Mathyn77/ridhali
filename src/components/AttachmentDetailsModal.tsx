'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Crop,
  Maximize2,
  RotateCw,
  ChevronDown,
  Undo2,
  Redo2,
  HelpCircle,
  Video,
  FileText,
  Check,
  Loader2,
} from 'lucide-react';

export interface AttachmentMediaItem {
  id: string;
  filename: string;
  storageKey: string;
  url: string;
  mimeType: string;
  size: number;
  width?: number | null;
  height?: number | null;
  titleEn?: string | null;
  titleDv?: string | null;
  altEn?: string | null;
  altDv?: string | null;
  captionEn?: string | null;
  captionDv?: string | null;
  descriptionEn?: string | null;
  descriptionDv?: string | null;
  visibility: string;
  createdAt: string;
  uploader?: { id: string; name: string; nameDv?: string | null; email?: string };
}

interface AttachmentDetailsModalProps {
  media: AttachmentMediaItem;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  canEdit: boolean;
  canDelete: boolean;
  initialEditMode?: boolean;
  onSaved: (updated: AttachmentMediaItem, message: string) => void;
  onDelete: (id: string) => void;
  onCopyUrl: (url: string) => void;
  onDownload: (url: string, filename: string) => void;
}

interface HistorySnapshot {
  dataUrl: string;
  width: number;
  height: number;
}

interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type DragHandle = 'move' | 'draw' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

function formatBytesHuman(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatLongDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for editing'));
    img.src = src;
  });
}

export default function AttachmentDetailsModal({
  media,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  canEdit,
  canDelete,
  initialEditMode = false,
  onSaved,
  onDelete,
  onCopyUrl,
  onDownload,
}: AttachmentDetailsModalProps) {
  const isImage = Boolean(media.mimeType?.startsWith('image/'));
  const isVideo = Boolean(media.mimeType?.startsWith('video/'));

  // View mode: details vs image editor
  const [editMode, setEditMode] = useState(initialEditMode && isImage && canEdit);

  // Attachment details metadata form state
  const [altText, setAltText] = useState(media.altEn || media.altDv || '');
  const [title, setTitle] = useState(media.titleEn || media.titleDv || '');
  const [caption, setCaption] = useState(media.captionEn || media.captionDv || '');
  const [description, setDescription] = useState(media.descriptionEn || media.descriptionDv || '');
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaSavedToast, setMetaSavedToast] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [detectedDims, setDetectedDims] = useState<{ width: number; height: number } | null>(
    media.width && media.height ? { width: media.width, height: media.height } : null
  );

  // Image editor history state
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [editorLoading, setEditorLoading] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [savingEdits, setSavingEdits] = useState(false);

  // Image editor tool panels
  const [cropPanelOpen, setCropPanelOpen] = useState(false);
  const [scalePanelOpen, setScalePanelOpen] = useState(false);
  const [rotationMenuOpen, setRotationMenuOpen] = useState(false);
  const [showScaleHelp, setShowScaleHelp] = useState(false);
  const [showCropHelp, setShowCropHelp] = useState(false);

  // Scale inputs
  const [scaleWidthInput, setScaleWidthInput] = useState('');
  const [scaleHeightInput, setScaleHeightInput] = useState('');

  // Crop inputs & selection (in real image pixels)
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [aspectWInput, setAspectWInput] = useState('');
  const [aspectHInput, setAspectHInput] = useState('');

  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const rotationMenuRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    handle: DragHandle;
    startClientX: number;
    startClientY: number;
    boxRect: DOMRect;
    startCrop: CropRect;
    imgW: number;
    imgH: number;
    aspectRatio: number | null;
  } | null>(null);

  const currentSnapshot = historyIndex >= 0 ? history[historyIndex] : null;
  const hasUnsavedImageEdits = historyIndex > 0;

  // Reset state whenever selected media changes
  useEffect(() => {
    setAltText(media.altEn || media.altDv || '');
    setTitle(media.titleEn || media.titleDv || '');
    setCaption(media.captionEn || media.captionDv || '');
    setDescription(media.descriptionEn || media.descriptionDv || '');
    setDetectedDims(
      media.width && media.height ? { width: media.width, height: media.height } : null
    );
    setMetaSavedToast(false);
    setCopiedUrl(false);
    setEditorError(null);
    setEditMode(initialEditMode && Boolean(media.mimeType?.startsWith('image/')) && canEdit);
    setHistory([]);
    setHistoryIndex(-1);
    setCropPanelOpen(false);
    setScalePanelOpen(false);
    setRotationMenuOpen(false);
    setCropRect(null);
    setAspectWInput('');
    setAspectHInput('');
  }, [media.id, media.url, initialEditMode, canEdit]);

  // Close rotation dropdown on outside click
  useEffect(() => {
    if (!rotationMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (rotationMenuRef.current && !rotationMenuRef.current.contains(e.target as Node)) {
        setRotationMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [rotationMenuOpen]);

  // Keyboard navigation (Escape to close/cancel, Left/Right arrows in details view)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === 'Escape') {
        if (rotationMenuOpen) {
          setRotationMenuOpen(false);
        } else if (editMode) {
          setEditMode(false);
        } else {
          onClose();
        }
      } else if (!inInput && !editMode) {
        if (e.key === 'ArrowLeft' && hasPrev) onPrev();
        if (e.key === 'ArrowRight' && hasNext) onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editMode, rotationMenuOpen, hasPrev, hasNext, onPrev, onNext, onClose]);

  // Load image into canvas history when entering Edit Mode
  const initializeEditor = useCallback(async () => {
    if (!isImage) return;
    setEditorLoading(true);
    setEditorError(null);
    try {
      const cacheBustUrl = media.url.includes('?')
        ? `${media.url}&_edit=${Date.now()}`
        : `${media.url}?_edit=${Date.now()}`;
      const img = await loadImageElement(cacheBustUrl);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || media.width || 1;
      canvas.height = img.naturalHeight || media.height || 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const snapshot: HistorySnapshot = {
        dataUrl: canvas.toDataURL('image/png'),
        width: canvas.width,
        height: canvas.height,
      };
      setHistory([snapshot]);
      setHistoryIndex(0);
      setScaleWidthInput(String(canvas.width));
      setScaleHeightInput(String(canvas.height));
      setCropRect(null);
      setAspectWInput('');
      setAspectHInput('');
      setScalePanelOpen(true);
      setCropPanelOpen(false);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Unable to open image editor');
    } finally {
      setEditorLoading(false);
    }
  }, [isImage, media.url, media.width, media.height]);

  useEffect(() => {
    if (editMode && history.length === 0) {
      initializeEditor();
    }
  }, [editMode, history.length, initializeEditor]);

  // Keep scale inputs synchronized when currentSnapshot changes (e.g., undo/redo/rotate/crop)
  useEffect(() => {
    if (currentSnapshot) {
      setScaleWidthInput(String(currentSnapshot.width));
      setScaleHeightInput(String(currentSnapshot.height));
    }
  }, [currentSnapshot]);

  const pushCanvasSnapshot = useCallback((canvas: HTMLCanvasElement) => {
    const nextSnapshot: HistorySnapshot = {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
    setHistory((prev) => {
      const base = prev.slice(0, historyIndex + 1);
      return [...base, nextSnapshot];
    });
    setHistoryIndex((idx) => idx + 1);
    setCropRect(null);
  }, [historyIndex]);

  // Rotate / Flip operations
  const applyTransform = async (
    kind: 'rotate-left' | 'rotate-right' | 'rotate-180' | 'flip-vertical' | 'flip-horizontal'
  ) => {
    if (!currentSnapshot) return;
    setRotationMenuOpen(false);
    setEditorError(null);
    try {
      const img = await loadImageElement(currentSnapshot.dataUrl);
      const w = currentSnapshot.width;
      const h = currentSnapshot.height;
      const canvas = document.createElement('canvas');

      if (kind === 'rotate-left' || kind === 'rotate-right') {
        canvas.width = h;
        canvas.height = w;
      } else {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      if (kind === 'rotate-right') {
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
      } else if (kind === 'rotate-left') {
        ctx.translate(0, canvas.height);
        ctx.rotate(-Math.PI / 2);
      } else if (kind === 'rotate-180') {
        ctx.translate(canvas.width, canvas.height);
        ctx.rotate(Math.PI);
      } else if (kind === 'flip-horizontal') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      } else if (kind === 'flip-vertical') {
        ctx.translate(0, canvas.height);
        ctx.scale(1, -1);
      }
      ctx.drawImage(img, 0, 0, w, h);
      ctx.restore();

      pushCanvasSnapshot(canvas);
    } catch {
      setEditorError('Failed to apply image transformation');
    }
  };

  // Scale operation
  const handleScaleWidthChange = (val: string) => {
    setScaleWidthInput(val);
    if (!currentSnapshot) return;
    const num = parseInt(val, 10);
    if (Number.isFinite(num) && num > 0) {
      const ratio = currentSnapshot.height / currentSnapshot.width;
      setScaleHeightInput(String(Math.max(1, Math.round(num * ratio))));
    }
  };

  const handleScaleHeightChange = (val: string) => {
    setScaleHeightInput(val);
    if (!currentSnapshot) return;
    const num = parseInt(val, 10);
    if (Number.isFinite(num) && num > 0) {
      const ratio = currentSnapshot.width / currentSnapshot.height;
      setScaleWidthInput(String(Math.max(1, Math.round(num * ratio))));
    }
  };

  const handleApplyScale = async () => {
    if (!currentSnapshot) return;
    const newW = parseInt(scaleWidthInput, 10);
    const newH = parseInt(scaleHeightInput, 10);
    if (!Number.isFinite(newW) || !Number.isFinite(newH) || newW < 1 || newH < 1) {
      setEditorError('Please enter valid positive dimensions for scaling.');
      return;
    }
    if (newW > 10000 || newH > 10000) {
      setEditorError('Maximum allowed image dimension is 10,000 px.');
      return;
    }
    if (newW === currentSnapshot.width && newH === currentSnapshot.height) {
      return;
    }

    setEditorError(null);
    try {
      const img = await loadImageElement(currentSnapshot.dataUrl);
      const canvas = document.createElement('canvas');
      canvas.width = newW;
      canvas.height = newH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, newW, newH);
      pushCanvasSnapshot(canvas);
    } catch {
      setEditorError('Failed to scale image');
    }
  };

  // Crop helpers
  const getLockedAspectRatio = (): number | null => {
    const rw = parseFloat(aspectWInput);
    const rh = parseFloat(aspectHInput);
    if (Number.isFinite(rw) && Number.isFinite(rh) && rw > 0 && rh > 0) {
      return rw / rh;
    }
    return null;
  };

  const clampCropRect = (rect: CropRect, imgW: number, imgH: number): CropRect => {
    const w = Math.max(1, Math.min(Math.round(rect.width), imgW));
    const h = Math.max(1, Math.min(Math.round(rect.height), imgH));
    const x = Math.max(0, Math.min(Math.round(rect.x), imgW - w));
    const y = Math.max(0, Math.min(Math.round(rect.y), imgH - h));
    return { x, y, width: w, height: h };
  };

  const toggleCropTool = () => {
    const nextOpen = !cropPanelOpen;
    setCropPanelOpen(nextOpen);
    if (nextOpen && currentSnapshot && !cropRect) {
      setCropRect({
        x: 0,
        y: 0,
        width: currentSnapshot.width,
        height: currentSnapshot.height,
      });
    }
  };

  const applyAspectRatioToSelection = (rwStr: string, rhStr: string) => {
    if (!currentSnapshot) return;
    const rw = parseFloat(rwStr);
    const rh = parseFloat(rhStr);
    if (!Number.isFinite(rw) || !Number.isFinite(rh) || rw <= 0 || rh <= 0) return;

    const targetRatio = rw / rh;
    const imgW = currentSnapshot.width;
    const imgH = currentSnapshot.height;
    const base = cropRect || { x: 0, y: 0, width: imgW, height: imgH };

    let newW = base.width;
    let newH = Math.round(newW / targetRatio);
    if (newH > imgH) {
      newH = imgH;
      newW = Math.round(newH * targetRatio);
    }
    if (newW > imgW) {
      newW = imgW;
      newH = Math.round(newW / targetRatio);
    }
    const newX = Math.max(0, Math.min(base.x, imgW - newW));
    const newY = Math.max(0, Math.min(base.y, imgH - newH));
    setCropRect(clampCropRect({ x: newX, y: newY, width: newW, height: newH }, imgW, imgH));
  };

  const handleApplyCrop = async () => {
    if (!currentSnapshot || !cropRect) return;
    const safe = clampCropRect(cropRect, currentSnapshot.width, currentSnapshot.height);
    if (safe.width < 1 || safe.height < 1) return;

    setEditorError(null);
    try {
      const img = await loadImageElement(currentSnapshot.dataUrl);
      const canvas = document.createElement('canvas');
      canvas.width = safe.width;
      canvas.height = safe.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(
        img,
        safe.x,
        safe.y,
        safe.width,
        safe.height,
        0,
        0,
        safe.width,
        safe.height
      );
      pushCanvasSnapshot(canvas);
      setAspectWInput('');
      setAspectHInput('');
    } catch {
      setEditorError('Failed to crop image');
    }
  };

  const handleClearCrop = () => {
    setCropRect(null);
    setAspectWInput('');
    setAspectHInput('');
  };

  // Interactive pointer drag for crop box & 8 handles
  const beginCropDrag = (handle: DragHandle, e: React.PointerEvent) => {
    if (!currentSnapshot || !imgBoxRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const boxRect = imgBoxRef.current.getBoundingClientRect();
    if (boxRect.width <= 0 || boxRect.height <= 0) return;

    const imgW = currentSnapshot.width;
    const imgH = currentSnapshot.height;
    let startCrop = cropRect;

    if (handle === 'draw' || !startCrop) {
      const relX = ((e.clientX - boxRect.left) / boxRect.width) * imgW;
      const relY = ((e.clientY - boxRect.top) / boxRect.height) * imgH;
      startCrop = {
        x: Math.max(0, Math.min(Math.round(relX), imgW - 1)),
        y: Math.max(0, Math.min(Math.round(relY), imgH - 1)),
        width: 1,
        height: 1,
      };
      setCropPanelOpen(true);
    }

    dragStateRef.current = {
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      boxRect,
      startCrop: { ...startCrop },
      imgW,
      imgH,
      aspectRatio: getLockedAspectRatio(),
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;

      const scaleX = drag.imgW / drag.boxRect.width;
      const scaleY = drag.imgH / drag.boxRect.height;
      const dx = (e.clientX - drag.startClientX) * scaleX;
      const dy = (e.clientY - drag.startClientY) * scaleY;
      const s = drag.startCrop;
      const ratio = drag.aspectRatio;

      if (drag.handle === 'move') {
        const nx = Math.max(0, Math.min(Math.round(s.x + dx), drag.imgW - s.width));
        const ny = Math.max(0, Math.min(Math.round(s.y + dy), drag.imgH - s.height));
        setCropRect({ ...s, x: nx, y: ny });
        return;
      }

      if (drag.handle === 'draw') {
        let curX = Math.max(0, Math.min(drag.imgW, s.x + dx));
        let curY = Math.max(0, Math.min(drag.imgH, s.y + dy));
        let x = Math.min(s.x, curX);
        let y = Math.min(s.y, curY);
        let w = Math.max(4, Math.abs(curX - s.x));
        let h = Math.max(4, Math.abs(curY - s.y));
        if (ratio) {
          h = Math.max(4, Math.round(w / ratio));
          if (y + h > drag.imgH) {
            h = drag.imgH - y;
            w = Math.max(4, Math.round(h * ratio));
          }
        }
        setCropRect(clampCropRect({ x, y, width: w, height: h }, drag.imgW, drag.imgH));
        return;
      }

      let left = s.x;
      let top = s.y;
      let right = s.x + s.width;
      let bottom = s.y + s.height;

      if (drag.handle.includes('w')) left = Math.max(0, Math.min(right - 4, s.x + dx));
      if (drag.handle.includes('e')) right = Math.min(drag.imgW, Math.max(left + 4, s.x + s.width + dx));
      if (drag.handle.includes('n')) top = Math.max(0, Math.min(bottom - 4, s.y + dy));
      if (drag.handle.includes('s')) bottom = Math.min(drag.imgH, Math.max(top + 4, s.y + s.height + dy));

      let w = right - left;
      let h = bottom - top;

      if (ratio) {
        if (drag.handle === 'n' || drag.handle === 's') {
          w = Math.round(h * ratio);
          if (left + w > drag.imgW) {
            w = drag.imgW - left;
            h = Math.round(w / ratio);
          }
        } else {
          h = Math.round(w / ratio);
          if (drag.handle.includes('n')) {
            top = Math.max(0, bottom - h);
            h = bottom - top;
            w = Math.round(h * ratio);
          } else if (top + h > drag.imgH) {
            h = drag.imgH - top;
            w = Math.round(h * ratio);
          }
        }
      }

      setCropRect(clampCropRect({ x: left, y: top, width: w, height: h }, drag.imgW, drag.imgH));
    };

    const onPointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Save metadata (PATCH /api/media)
  const handleSaveMetadata = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEdit) return;
    setSavingMeta(true);
    try {
      const res = await fetch('/api/media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: media.id,
          titleEn: title,
          titleDv: title,
          altEn: altText,
          altDv: altText,
          captionEn: caption,
          captionDv: caption,
          descriptionEn: description,
          descriptionDv: description,
          visibility: media.visibility,
        }),
      });
      const data = await res.json();
      if (res.ok && data.media) {
        setMetaSavedToast(true);
        setTimeout(() => setMetaSavedToast(false), 2000);
        onSaved(data.media, 'Attachment details saved');
      }
    } finally {
      setSavingMeta(false);
    }
  };

  // Save edited image binary (PUT /api/media)
  const handleSaveImageEdits = async () => {
    if (!currentSnapshot || !hasUnsavedImageEdits || !canEdit) return;
    setSavingEdits(true);
    setEditorError(null);
    try {
      const img = await loadImageElement(currentSnapshot.dataUrl);
      const canvas = document.createElement('canvas');
      canvas.width = currentSnapshot.width;
      canvas.height = currentSnapshot.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Export in original supported mimeType (GIF falls back to PNG so edits remain crisp)
      const targetMime =
        media.mimeType === 'image/jpeg' ||
        media.mimeType === 'image/webp' ||
        media.mimeType === 'image/png'
          ? media.mimeType
          : 'image/png';

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, targetMime, targetMime === 'image/png' ? undefined : 0.92)
      );
      if (!blob) throw new Error('Failed to encode edited image');

      const ext =
        targetMime === 'image/jpeg'
          ? 'jpg'
          : targetMime === 'image/webp'
          ? 'webp'
          : 'png';
      const baseName = media.filename.replace(/\.[^/.]+$/, '');
      const uploadFile = new File([blob], `${baseName}.${ext}`, { type: targetMime });

      const formData = new FormData();
      formData.append('id', media.id);
      formData.append('file', uploadFile);
      formData.append('width', String(canvas.width));
      formData.append('height', String(canvas.height));

      const res = await fetch('/api/media', {
        method: 'PUT',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save edited image');
      }

      setEditMode(false);
      setHistory([]);
      setHistoryIndex(-1);
      onSaved(data.media, 'Image edits saved successfully');
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Failed to save image edits');
    } finally {
      setSavingEdits(false);
    }
  };

  const absoluteFileUrl =
    typeof window !== 'undefined' && !media.url.startsWith('http')
      ? `${window.location.origin}${media.url}`
      : media.url;

  const displayWidth = detectedDims?.width ?? media.width;
  const displayHeight = detectedDims?.height ?? media.height;

  const checkerboardStyle: React.CSSProperties = {
    backgroundImage:
      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
    backgroundColor: '#ffffff',
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-6xl h-[88vh] flex flex-col border border-slate-300 shadow-2xl overflow-hidden text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar matching reference screenshots */}
        <div className="h-12 border-b border-slate-300 bg-white flex items-center justify-between shrink-0">
          <h2 className="px-5 text-lg font-semibold text-slate-800 tracking-tight">
            Attachment details
          </h2>

          <div className="flex items-center h-full">
            <button
              type="button"
              disabled={!hasPrev || editMode}
              onClick={onPrev}
              title="Previous media item"
              className="w-12 h-full border-l border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent transition cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={!hasNext || editMode}
              onClick={onNext}
              title="Next media item"
              className="w-12 h-full border-l border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent transition cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close dialog"
              className="w-12 h-full border-l border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* VIEW 1: ATTACHMENT DETAILS */}
        {!editMode ? (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Left Image Preview Pane */}
            <div className="flex-1 bg-white p-6 sm:p-10 flex flex-col items-center justify-center overflow-auto min-h-[260px]">
              {isImage ? (
                <>
                  <div className="max-w-full flex items-center justify-center">
                    <img
                      src={media.url}
                      alt={altText || media.filename}
                      onLoad={(e) => {
                        const imgEl = e.currentTarget;
                        if (imgEl.naturalWidth && imgEl.naturalHeight) {
                          setDetectedDims({
                            width: imgEl.naturalWidth,
                            height: imgEl.naturalHeight,
                          });
                        }
                      }}
                      className="max-w-full max-h-[60vh] object-contain shadow-xs border border-slate-200/70"
                    />
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="mt-5 px-4 py-1.5 rounded-[3px] border border-[#2271b1] text-[#2271b1] bg-[#f6f7f7] hover:bg-[#f0f0f1] hover:border-[#0a4b78] hover:text-[#0a4b78] text-xs font-medium transition cursor-pointer"
                    >
                      Edit Image
                    </button>
                  )}
                </>
              ) : isVideo ? (
                <div className="flex flex-col items-center justify-center gap-3 p-10 rounded-xl bg-slate-900 text-white max-w-md w-full">
                  <Video className="w-14 h-14 text-purple-400" />
                  <div className="text-sm font-mono text-center break-all">{media.filename}</div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 p-10 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 max-w-md w-full">
                  <FileText className="w-14 h-14 text-rose-500" />
                  <div className="text-sm font-mono text-center break-all">{media.filename}</div>
                </div>
              )}
            </div>

            {/* Right Metadata & Details Sidebar */}
            <div className="w-full md:w-[390px] lg:w-[440px] border-t md:border-t-0 md:border-l border-slate-300 bg-[#f6f7f7] overflow-y-auto p-5 text-[13px] text-slate-700 shrink-0">
              {/* File Specs Summary */}
              <div className="pb-4 mb-4 border-b border-slate-300/90 space-y-1 text-xs leading-relaxed text-slate-600">
                <div>
                  <span className="font-semibold text-slate-800">Uploaded on:</span>{' '}
                  {formatLongDate(media.createdAt)}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Uploaded by:</span>{' '}
                  <span className="text-[#2271b1] font-medium">
                    {media.uploader?.name || 'Administrator'}
                  </span>
                </div>
                <div className="break-all">
                  <span className="font-semibold text-slate-800">File name:</span> {media.filename}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">File type:</span> {media.mimeType}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">File size:</span>{' '}
                  {formatBytesHuman(media.size)}
                </div>
                {isImage && displayWidth && displayHeight ? (
                  <div>
                    <span className="font-semibold text-slate-800">Dimensions:</span>{' '}
                    {displayWidth} by {displayHeight} pixels
                  </div>
                ) : null}
              </div>

              {/* Editable Attachment Form */}
              <form onSubmit={handleSaveMetadata} className="space-y-3.5 text-xs">
                {/* Alternative Text */}
                <div className="grid grid-cols-[110px_1fr] gap-3 items-start">
                  <label
                    htmlFor="att-alt"
                    className="text-right text-slate-600 font-medium pt-1.5"
                  >
                    Alternative Text
                  </label>
                  <div>
                    <textarea
                      id="att-alt"
                      rows={2}
                      disabled={!canEdit}
                      value={altText}
                      onChange={(e) => setAltText(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-[3px] border border-slate-400/80 bg-white text-slate-800 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1] disabled:bg-slate-100 resize-y"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                      Describe the purpose of the image. Leave empty if the image is purely
                      decorative.
                    </p>
                  </div>
                </div>

                {/* Title */}
                <div className="grid grid-cols-[110px_1fr] gap-3 items-center">
                  <label htmlFor="att-title" className="text-right text-slate-600 font-medium">
                    Title
                  </label>
                  <input
                    id="att-title"
                    type="text"
                    disabled={!canEdit}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] border border-slate-400/80 bg-white text-slate-800 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1] disabled:bg-slate-100"
                  />
                </div>

                {/* Image Caption */}
                <div className="grid grid-cols-[110px_1fr] gap-3 items-start">
                  <label
                    htmlFor="att-caption"
                    className="text-right text-slate-600 font-medium pt-1.5"
                  >
                    Image Caption
                  </label>
                  <textarea
                    id="att-caption"
                    rows={2}
                    disabled={!canEdit}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] border border-slate-400/80 bg-white text-slate-800 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1] disabled:bg-slate-100 resize-y"
                  />
                </div>

                {/* Description */}
                <div className="grid grid-cols-[110px_1fr] gap-3 items-start">
                  <label
                    htmlFor="att-desc"
                    className="text-right text-slate-600 font-medium pt-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="att-desc"
                    rows={2}
                    disabled={!canEdit}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] border border-slate-400/80 bg-white text-slate-800 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1] disabled:bg-slate-100 resize-y"
                  />
                </div>

                {/* File URL + Copy URL to clipboard */}
                <div className="grid grid-cols-[110px_1fr] gap-3 items-start">
                  <label
                    htmlFor="att-url"
                    className="text-right text-slate-600 font-medium pt-1.5"
                  >
                    File URL:
                  </label>
                  <div className="space-y-2">
                    <input
                      id="att-url"
                      type="text"
                      readOnly
                      value={absoluteFileUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-2.5 py-1.5 rounded-[3px] border border-slate-400/80 bg-[#f0f0f1] text-slate-700 font-mono text-[11px] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onCopyUrl(media.url);
                          setCopiedUrl(true);
                          setTimeout(() => setCopiedUrl(false), 2000);
                        }}
                        className="px-3 py-1.5 rounded-[3px] border border-[#2271b1] text-[#2271b1] bg-[#f6f7f7] hover:bg-[#f0f0f1] hover:text-[#0a4b78] font-medium transition cursor-pointer"
                      >
                        Copy URL to clipboard
                      </button>
                      {copiedUrl && (
                        <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Copied!
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Save Details Button */}
                {canEdit && (
                  <div className="grid grid-cols-[110px_1fr] gap-3 items-center pt-1">
                    <div />
                    <div className="flex items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={savingMeta}
                        className="px-4 py-1.5 rounded-[3px] bg-[#2271b1] hover:bg-[#135e96] text-white font-medium transition disabled:opacity-60 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {savingMeta && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Save Details</span>
                      </button>
                      {metaSavedToast && (
                        <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Saved
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </form>

              {/* Footer Quick Links */}
              <div className="pt-4 mt-5 border-t border-slate-300/90 flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onDownload(media.url, media.filename)}
                  className="text-[#2271b1] hover:underline cursor-pointer"
                >
                  Download file
                </button>
                {isImage && canEdit && (
                  <>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="text-[#2271b1] hover:underline cursor-pointer"
                    >
                      Edit Image
                    </button>
                  </>
                )}
                {canDelete && (
                  <>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onDelete(media.id);
                      }}
                      className="text-[#b32d2e] hover:underline cursor-pointer"
                    >
                      Delete permanently
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* VIEW 2: FULL IMAGE EDITOR (Crop, Scale, Image Rotation, Undo, Redo, Cancel, Save Edits) */
          <div className="flex-1 min-h-0 flex flex-col bg-[#f0f0f1] overflow-y-auto p-5 sm:p-6">
            {/* Top Image Editor Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 pb-5">
              {/* Primary Edit Tools Group */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleCropTool}
                  className={`px-3.5 py-2 rounded-[3px] border text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                    cropPanelOpen
                      ? 'bg-[#e5f0f9] border-[#2271b1] text-[#0a4b78] ring-1 ring-[#2271b1]'
                      : 'bg-[#f6f7f7] border-[#2271b1] text-[#2271b1] hover:bg-[#f0f0f1]'
                  }`}
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Crop</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScalePanelOpen((prev) => !prev)}
                  className={`px-3.5 py-2 rounded-[3px] border text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                    scalePanelOpen
                      ? 'bg-[#e5f0f9] border-[#2271b1] text-[#0a4b78] ring-1 ring-[#2271b1]'
                      : 'bg-[#f6f7f7] border-[#2271b1] text-[#2271b1] hover:bg-[#f0f0f1]'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Scale</span>
                </button>

                {/* Image Rotation Dropdown */}
                <div className="relative" ref={rotationMenuRef}>
                  <button
                    type="button"
                    onClick={() => setRotationMenuOpen((prev) => !prev)}
                    className={`px-3.5 py-2 rounded-[3px] border text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                      rotationMenuOpen
                        ? 'bg-[#e5f0f9] border-[#2271b1] text-[#0a4b78] ring-1 ring-[#2271b1]'
                        : 'bg-[#f6f7f7] border-[#2271b1] text-[#2271b1] hover:bg-[#f0f0f1]'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Image Rotation</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        rotationMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {rotationMenuOpen && (
                    <div className="absolute left-0 top-full mt-1.5 z-40 w-44 bg-white border border-slate-300 rounded-[4px] shadow-xl p-1.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => applyTransform('rotate-left')}
                        className="w-full px-3 py-2 text-center text-xs font-medium text-[#2271b1] border border-[#2271b1] rounded-[3px] bg-[#f6f7f7] hover:bg-[#e5f0f9] transition cursor-pointer"
                      >
                        Rotate 90° left
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTransform('rotate-right')}
                        className="w-full px-3 py-2 text-center text-xs font-medium text-[#2271b1] border border-slate-300 rounded-[3px] bg-[#f6f7f7] hover:bg-[#e5f0f9] hover:border-[#2271b1] transition cursor-pointer"
                      >
                        Rotate 90° right
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTransform('rotate-180')}
                        className="w-full px-3 py-2 text-center text-xs font-medium text-[#2271b1] border border-slate-300 rounded-[3px] bg-[#f6f7f7] hover:bg-[#e5f0f9] hover:border-[#2271b1] transition cursor-pointer"
                      >
                        Rotate 180°
                      </button>
                      <div className="border-t border-slate-200 my-1" />
                      <button
                        type="button"
                        onClick={() => applyTransform('flip-vertical')}
                        className="w-full px-3 py-2 text-center text-xs font-medium text-[#2271b1] border border-slate-300 rounded-[3px] bg-[#f6f7f7] hover:bg-[#e5f0f9] hover:border-[#2271b1] transition cursor-pointer"
                      >
                        Flip vertical
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTransform('flip-horizontal')}
                        className="w-full px-3 py-2 text-center text-xs font-medium text-[#2271b1] border border-slate-300 rounded-[3px] bg-[#f6f7f7] hover:bg-[#e5f0f9] hover:border-[#2271b1] transition cursor-pointer"
                      >
                        Flip horizontal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* History & Save Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-2">
                <button
                  type="button"
                  disabled={historyIndex <= 0}
                  onClick={() => {
                    if (historyIndex > 0) {
                      setHistoryIndex(historyIndex - 1);
                      setCropRect(null);
                    }
                  }}
                  className="px-3.5 py-2 rounded-[3px] border border-slate-300 bg-[#f6f7f7] hover:bg-white text-slate-700 disabled:text-slate-400 disabled:bg-[#f0f0f1] text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>

                <button
                  type="button"
                  disabled={historyIndex >= history.length - 1}
                  onClick={() => {
                    if (historyIndex < history.length - 1) {
                      setHistoryIndex(historyIndex + 1);
                      setCropRect(null);
                    }
                  }}
                  className="px-3.5 py-2 rounded-[3px] border border-slate-300 bg-[#f6f7f7] hover:bg-white text-slate-700 disabled:text-slate-400 disabled:bg-[#f0f0f1] text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  <span>Redo</span>
                </button>

                <button
                  type="button"
                  disabled={savingEdits}
                  onClick={() => {
                    setEditMode(false);
                    setHistory([]);
                    setHistoryIndex(-1);
                    setCropRect(null);
                  }}
                  className="px-3.5 py-2 rounded-[3px] border border-[#2271b1] text-[#2271b1] bg-[#f6f7f7] hover:bg-white text-xs font-medium transition cursor-pointer"
                >
                  Cancel Editing
                </button>

                <button
                  type="button"
                  disabled={!hasUnsavedImageEdits || savingEdits}
                  onClick={handleSaveImageEdits}
                  className={`px-4 py-2 rounded-[3px] text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    hasUnsavedImageEdits && !savingEdits
                      ? 'bg-[#2271b1] hover:bg-[#135e96] text-white cursor-pointer shadow-xs'
                      : 'bg-[#a7aaad] text-[#e2e4e7] cursor-not-allowed'
                  }`}
                >
                  {savingEdits && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingEdits ? 'Saving...' : 'Save Edits'}</span>
                </button>
              </div>
            </div>

            {editorError && (
              <div className="mb-4 px-3.5 py-2 rounded border border-rose-300 bg-rose-50 text-rose-700 text-xs font-medium">
                {editorError}
              </div>
            )}

            {/* Main Editor Workspace: Checkerboard Canvas on Left + Scale/Crop Option Panels on Right */}
            {editorLoading || !currentSnapshot ? (
              <div className="flex-1 flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
                <Loader2 className="w-7 h-7 animate-spin text-[#2271b1]" />
                <span className="text-xs font-medium">Loading image editor...</span>
              </div>
            ) : (
              <div className="flex flex-col lg:flex-row items-start gap-8">
                {/* Checkerboard Framed Canvas + Interactive Crop Overlay */}
                <div className="max-w-full lg:max-w-[60%] flex flex-col items-start">
                  <div
                    style={checkerboardStyle}
                    className="p-3.5 border border-slate-300 shadow-xs inline-block max-w-full"
                  >
                    <div
                      ref={imgBoxRef}
                      onPointerDown={(e) => {
                        if (cropPanelOpen) {
                          beginCropDrag('draw', e);
                        }
                      }}
                      className={`relative inline-block overflow-hidden select-none leading-none ${
                        cropPanelOpen ? 'cursor-crosshair' : ''
                      }`}
                    >
                      <img
                        src={currentSnapshot.dataUrl}
                        alt="Editable preview"
                        draggable={false}
                        className="block max-w-full max-h-[55vh] w-auto h-auto pointer-events-none select-none"
                      />

                      {/* Interactive Crop Selection Box with 8 Handles */}
                      {cropRect && (
                        <div
                          onPointerDown={(e) => beginCropDrag('move', e)}
                          style={{
                            left: `${(cropRect.x / currentSnapshot.width) * 100}%`,
                            top: `${(cropRect.y / currentSnapshot.height) * 100}%`,
                            width: `${(cropRect.width / currentSnapshot.width) * 100}%`,
                            height: `${(cropRect.height / currentSnapshot.height) * 100}%`,
                            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.48)',
                          }}
                          className="absolute border border-dashed border-white cursor-move z-10"
                        >
                          {/* Subtle rule-of-thirds guide lines */}
                          <div className="absolute inset-0 pointer-events-none">
                            <div className="absolute left-1/3 top-0 bottom-0 border-l border-white/30" />
                            <div className="absolute left-2/3 top-0 bottom-0 border-l border-white/30" />
                            <div className="absolute top-1/3 left-0 right-0 border-t border-white/30" />
                            <div className="absolute top-2/3 left-0 right-0 border-t border-white/30" />
                          </div>

                          {/* 8 Resize Handles */}
                          {(
                            [
                              { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                              { h: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                              { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                              { h: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
                              { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                              { h: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                              { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                              { h: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
                            ] as const
                          ).map(({ h, cls }) => (
                            <div
                              key={h}
                              onPointerDown={(e) => beginCropDrag(h, e)}
                              className={`absolute w-2.5 h-2.5 bg-white border border-slate-700 z-20 ${cls}`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 text-[11px] text-slate-500 font-mono">
                    Current canvas: {currentSnapshot.width} × {currentSnapshot.height} px
                    {hasUnsavedImageEdits ? ' • Unsaved changes' : ''}
                  </div>
                </div>

                {/* Right Edit Options Column: SCALE IMAGE + CROP IMAGE */}
                <div className="w-full lg:w-[320px] space-y-6 text-xs text-slate-700">
                  {/* SCALE IMAGE Panel */}
                  {scalePanelOpen && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[11px] font-bold tracking-wider uppercase text-slate-800">
                          SCALE IMAGE
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowScaleHelp((v) => !v)}
                          title="Scale image help"
                          className="text-[#2271b1] hover:text-[#0a4b78] cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 fill-[#2271b1] text-white" />
                        </button>
                      </div>

                      {showScaleHelp && (
                        <p className="text-[11px] text-slate-600 bg-white border border-slate-300 rounded p-2 leading-relaxed">
                          You can proportionally scale the image. Enter either width or height and
                          the other dimension will calculate automatically.
                        </p>
                      )}

                      <p className="text-xs text-slate-600">
                        Original dimensions {currentSnapshot.width} × {currentSnapshot.height}
                      </p>

                      <div className="space-y-1.5">
                        <div className="text-xs text-slate-700 font-medium">New dimensions:</div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={scaleWidthInput}
                            onChange={(e) => handleScaleWidthChange(e.target.value)}
                            aria-label="New width"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1]"
                          />
                          <span className="text-slate-500">×</span>
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={scaleHeightInput}
                            onChange={(e) => handleScaleHeightChange(e.target.value)}
                            aria-label="New height"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1]"
                          />
                          <button
                            type="button"
                            onClick={handleApplyScale}
                            className="px-4 py-1.5 rounded-[3px] bg-[#2271b1] hover:bg-[#135e96] text-white font-semibold transition cursor-pointer"
                          >
                            Scale
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CROP IMAGE Panel */}
                  {cropPanelOpen && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[11px] font-bold tracking-wider uppercase text-slate-800">
                          CROP IMAGE
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowCropHelp((v) => !v)}
                          title="Crop image help"
                          className="text-[#2271b1] hover:text-[#0a4b78] cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 fill-[#2271b1] text-white" />
                        </button>
                      </div>

                      {showCropHelp && (
                        <p className="text-[11px] text-slate-600 bg-white border border-slate-300 rounded p-2 leading-relaxed">
                          Drag on the image or pull the corner handles to select an area to crop.
                          You can also enter an aspect ratio (for example, 16:9 or 1:1) or exact
                          pixel values below.
                        </p>
                      )}

                      {/* Aspect ratio */}
                      <div className="space-y-1">
                        <div className="text-xs text-slate-700 font-medium">Aspect ratio:</div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            placeholder=""
                            value={aspectWInput}
                            onChange={(e) => {
                              setAspectWInput(e.target.value);
                              applyAspectRatioToSelection(e.target.value, aspectHInput);
                            }}
                            aria-label="Aspect ratio width"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                          <span className="text-slate-600 font-bold">:</span>
                          <input
                            type="number"
                            min={1}
                            placeholder=""
                            value={aspectHInput}
                            onChange={(e) => {
                              setAspectHInput(e.target.value);
                              applyAspectRatioToSelection(aspectWInput, e.target.value);
                            }}
                            aria-label="Aspect ratio height"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                        </div>
                      </div>

                      {/* Selection */}
                      <div className="space-y-1">
                        <div className="text-xs text-slate-700 font-medium">Selection:</div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={currentSnapshot.width}
                            value={cropRect ? cropRect.width : ''}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              if (!Number.isFinite(val) || val < 1) return;
                              const base = cropRect || {
                                x: 0,
                                y: 0,
                                width: currentSnapshot.width,
                                height: currentSnapshot.height,
                              };
                              const ratio = getLockedAspectRatio();
                              const nextH = ratio ? Math.max(1, Math.round(val / ratio)) : base.height;
                              setCropRect(
                                clampCropRect(
                                  { ...base, width: val, height: nextH },
                                  currentSnapshot.width,
                                  currentSnapshot.height
                                )
                              );
                            }}
                            aria-label="Crop selection width"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                          <span className="text-slate-500">×</span>
                          <input
                            type="number"
                            min={1}
                            max={currentSnapshot.height}
                            value={cropRect ? cropRect.height : ''}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              if (!Number.isFinite(val) || val < 1) return;
                              const base = cropRect || {
                                x: 0,
                                y: 0,
                                width: currentSnapshot.width,
                                height: currentSnapshot.height,
                              };
                              const ratio = getLockedAspectRatio();
                              const nextW = ratio ? Math.max(1, Math.round(val * ratio)) : base.width;
                              setCropRect(
                                clampCropRect(
                                  { ...base, width: nextW, height: val },
                                  currentSnapshot.width,
                                  currentSnapshot.height
                                )
                              );
                            }}
                            aria-label="Crop selection height"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                        </div>
                      </div>

                      {/* Starting Coordinates */}
                      <div className="space-y-1">
                        <div className="text-xs text-slate-700 font-medium">
                          Starting Coordinates:
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={currentSnapshot.width - 1}
                            value={cropRect ? cropRect.x : 0}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              if (!Number.isFinite(val) || val < 0) return;
                              const base = cropRect || {
                                x: 0,
                                y: 0,
                                width: currentSnapshot.width,
                                height: currentSnapshot.height,
                              };
                              setCropRect(
                                clampCropRect(
                                  { ...base, x: val },
                                  currentSnapshot.width,
                                  currentSnapshot.height
                                )
                              );
                            }}
                            aria-label="Crop starting X"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                          <span className="text-slate-500">×</span>
                          <input
                            type="number"
                            min={0}
                            max={currentSnapshot.height - 1}
                            value={cropRect ? cropRect.y : 0}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              if (!Number.isFinite(val) || val < 0) return;
                              const base = cropRect || {
                                x: 0,
                                y: 0,
                                width: currentSnapshot.width,
                                height: currentSnapshot.height,
                              };
                              setCropRect(
                                clampCropRect(
                                  { ...base, y: val },
                                  currentSnapshot.width,
                                  currentSnapshot.height
                                )
                              );
                            }}
                            aria-label="Crop starting Y"
                            className="w-20 px-2.5 py-1.5 rounded-[3px] border border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-[#2271b1]"
                          />
                        </div>
                      </div>

                      {/* Apply Crop & Clear Crop Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!cropRect}
                          onClick={handleApplyCrop}
                          className="px-4 py-1.5 rounded-[3px] bg-[#2271b1] hover:bg-[#135e96] text-white font-semibold disabled:opacity-50 transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          Apply Crop
                        </button>
                        <button
                          type="button"
                          onClick={handleClearCrop}
                          className="px-4 py-1.5 rounded-[3px] border border-[#2271b1] text-[#2271b1] bg-[#f6f7f7] hover:bg-white font-medium transition cursor-pointer"
                        >
                          Clear Crop
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
