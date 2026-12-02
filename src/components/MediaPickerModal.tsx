'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from './AppProvider';
import AttachmentDetailsModal from './AttachmentDetailsModal';
import {
  X,
  Upload,
  Search,
  Check,
  Image as ImageIcon,
  FileText,
  AlertCircle,
  Loader2,
  Shield,
} from 'lucide-react';

export interface MediaAsset {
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
  variantsJson?: string;
  createdAt: string;
}

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  title?: string;
  imagesOnly?: boolean;
}

export function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  title,
  imagesOnly = true,
}: MediaPickerModalProps) {
  const { lang } = useApp();
  const isDv = lang === 'dv';

  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [editingAttachment, setEditingAttachment] = useState(false);

  // Upload state
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'RESTRICTED'>('PUBLIC');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMedia = async (query = '') => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (imagesOnly) params.set('type', 'IMAGE');
      params.set('pageSize', '48');
      const res = await fetch(`/api/media?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setMedia(data.media || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMedia(search);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFilesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setUploadError('');
    setUploadProgress(15);

    try {
      const formData = new FormData();
      Array.from(fileList).forEach((f) => formData.append('files', f));
      formData.append('visibility', visibility);

      const timer = setInterval(() => {
        setUploadProgress((prev) => (prev < 85 ? prev + 15 : prev));
      }, 180);

      const res = await fetch('/api/media', {
        method: 'POST',
        body: formData,
      });

      clearInterval(timer);
      setUploadProgress(100);

      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Upload failed');
      } else {
        await fetchMedia(search);
        if (data.media) {
          setSelected(data.media);
        }
        setTab('library');
      }
    } catch {
      setUploadError('Network error while uploading files');
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        dir={isDv ? 'rtl' : 'ltr'}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ImageIcon className="w-5 h-5 text-sky-400" />
            <h3 className={`text-base font-extrabold ${isDv ? 'thaana-heading' : ''}`}>
              {title || (isDv ? 'މީޑިއާ ލައިބްރަރީން ފޮޓޯ ނެންގެވުން' : 'Select or Upload Media Asset')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'library'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isDv ? 'މީޑިއާ ލައިބްރަރީ' : 'Media Library'} ({media.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                tab === 'upload'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isDv ? 'އައު ފައިލް އަޕްލޯޑްކުރައްވާ' : 'Upload New Files'}</span>
            </button>
          </div>

          {tab === 'library' && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  fetchMedia(e.target.value);
                }}
                placeholder={isDv ? 'ފައިލް ހޯއްދަވާ...' : 'Search by filename, title, alt...'}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'upload' ? (
            <div className="max-w-xl mx-auto space-y-5 py-6">
              {uploadError && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFilesUpload(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-10 rounded-3xl border-2 border-dashed text-center cursor-pointer transition space-y-3 ${
                  dragActive
                    ? 'border-sky-500 bg-sky-50'
                    : 'border-slate-300 bg-slate-50 hover:border-sky-400 hover:bg-slate-100/70'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-sky-600/10 text-sky-600 flex items-center justify-center mx-auto">
                  {uploading ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <Upload className="w-7 h-7" />
                  )}
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {isDv
                    ? 'ފައިލްތައް މިތަނަށް ދަމާލައްވާ ނުވަތަ ފައިލް ނެންގެވުމަށް ފިތާލައްވާ'
                    : 'Drag and drop files here, or click to browse device'}
                </div>
                <p className="text-xs text-slate-500">
                  {isDv
                    ? 'އެންމެ ބޮޑުވެގެން 15MB (PNG, JPG, WebP, GIF, PDF)'
                    : 'Supports multiple files up to 15 MB each (PNG, JPEG, WebP, GIF, PDF, TXT). Executable files are blocked.'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={imagesOnly ? 'image/*' : 'image/*,.pdf,.txt'}
                  onChange={(e) => handleFilesUpload(e.target.files)}
                  className="hidden"
                />
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-sky-700">
                    <span>Uploading & validating file headers...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-600 transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Shield className="w-3.5 h-3.5 text-sky-600" />
                  <span>{isDv ? 'ފައިލްގެ ރައްކާތެރިކަމާއި ހުއްދަ' : 'Storage Visibility & Access Policy'}</span>
                </label>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as 'PUBLIC' | 'RESTRICTED')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
                >
                  <option value="PUBLIC">PUBLIC — Public Website CDN / Storage Partition</option>
                  <option value="RESTRICTED">
                    RESTRICTED — Editorial & Administrator Internal Partition Only
                  </option>
                </select>
              </div>
            </div>
          ) : loading ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Loading Media Library...
            </div>
          ) : media.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ImageIcon className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {isDv ? 'މީޑިއާ ލައިބްރަރީގައި ފައިލެއް ނެތް' : 'No Media Files Found'}
              </p>
              <button
                type="button"
                onClick={() => setTab('upload')}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold"
              >
                {isDv ? 'ފުރަތަމަ ފައިލް އަޕްލޯޑްކުރައްވާ' : 'Upload First File'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[52vh] overflow-y-auto p-1">
                {media.map((item) => {
                  const isSelected = selected?.id === item.id;
                  const isImg = item.mimeType.startsWith('image/');
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className={`group relative rounded-2xl border overflow-hidden cursor-pointer transition ${
                        isSelected
                          ? 'ring-2 ring-sky-600 border-sky-600 bg-sky-50/30'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="aspect-square bg-slate-900 flex items-center justify-center overflow-hidden">
                        {isImg ? (
                          <img
                            src={item.url}
                            alt={item.altEn || item.filename}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileText className="w-10 h-10 text-slate-400" />
                        )}
                      </div>
                      <div className="p-2 text-[11px] truncate font-semibold text-slate-700">
                        {item.titleEn || item.filename}
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-sky-600 text-white flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Selected Asset Inspector */}
              <div className="lg:col-span-4 bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
                {selected ? (
                  <>
                    <div className="font-extrabold text-slate-900 uppercase tracking-wider">
                      {isDv ? 'ފައިލްގެ ތަފްޞީލު' : 'Selected Asset Details'}
                    </div>
                    <div className="h-36 rounded-xl bg-slate-900 flex items-center justify-center overflow-hidden p-2">
                      {selected.mimeType.startsWith('image/') ? (
                        <img
                          src={selected.url}
                          alt={selected.altEn || selected.filename}
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <FileText className="w-10 h-10 text-slate-400" />
                      )}
                    </div>
                    <div className="space-y-1 text-[11px] text-slate-600">
                      <div>
                        <span className="font-bold text-slate-800">Filename:</span> {selected.filename}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800">Size:</span> {formatBytes(selected.size)}
                      </div>
                      {selected.width && selected.height && (
                        <div>
                          <span className="font-bold text-slate-800">Dimensions:</span> {selected.width} × {selected.height} px
                        </div>
                      )}
                      <div>
                        <span className="font-bold text-slate-800">Storage Key:</span>{' '}
                        <span className="font-mono text-[10px]">{selected.storageKey || selected.url}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-800">Visibility:</span> {selected.visibility}
                      </div>
                    </div>
                    {selected.mimeType.startsWith('image/') && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingAttachment(true)}
                          className="w-full px-3 py-1.5 rounded-[3px] border border-[#2271b1] text-[#2271b1] bg-white hover:bg-[#f0f0f1] font-semibold text-xs transition cursor-pointer"
                        >
                          Edit Image &amp; Details
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center text-slate-400">
                    {isDv
                      ? 'ތަފްޞީލު ބެއްލެވުމަށް ފޮޓޯއެއް އިޚްތިޔާރުކުރައްވާ'
                      : 'Select a file from the grid to inspect its metadata and insert it.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            {selected
              ? `${isDv ? 'އިޚްތިޔާރުކުރެވިފައި:' : 'Selected:'} ${selected.filename}`
              : isDv
              ? 'އެއްވެސް ފައިލެއް އިޚްތިޔާރުކުރެވިފައެއް ނުވޭ'
              : 'No media selected'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {isDv ? 'ކެންސަލް' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                if (selected) {
                  onSelect(selected);
                  onClose();
                }
              }}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold shadow"
            >
              {isDv ? 'މި ފޮޓޯ ބޭނުންކުރައްވާ' : 'Use Selected Media'}
            </button>
          </div>
        </div>
      </div>

      {editingAttachment && selected && (() => {
        const idx = media.findIndex((m) => m.id === selected.id);
        return (
          <AttachmentDetailsModal
            media={selected}
            hasPrev={idx > 0}
            hasNext={idx >= 0 && idx < media.length - 1}
            onPrev={() => {
              if (idx > 0) setSelected(media[idx - 1]);
            }}
            onNext={() => {
              if (idx >= 0 && idx < media.length - 1) setSelected(media[idx + 1]);
            }}
            onClose={() => setEditingAttachment(false)}
            canEdit={true}
            canDelete={false}
            initialEditMode={true}
            onSaved={(updated) => {
              setSelected(updated);
              setMedia((prev) =>
                prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
              );
            }}
            onDelete={() => {}}
            onCopyUrl={(url) => {
              const full = url.startsWith('http') ? url : `${window.location.origin}${url}`;
              navigator.clipboard?.writeText(full);
            }}
            onDownload={(url, filename) => {
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              a.click();
            }}
          />
        );
      })()}
    </div>
  );
}

