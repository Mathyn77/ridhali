'use client';

import React, { useState, useEffect } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useApp } from '@/components/AppProvider';

export interface PublicCommentItem {
  id: string;
  authorName?: string;
  content: string;
  language?: string;
  createdAt: string;
  user?: { name: string; nameDv?: string | null };
}

interface CommentSectionProps {
  postId: string;
  initialComments?: PublicCommentItem[];
}

export function CommentSection({ postId, initialComments }: CommentSectionProps) {
  const { lang, user } = useApp();
  const isDv = lang === 'dv';

  const [comments, setComments] = useState<PublicCommentItem[]>(initialComments || []);
  const [commenterName, setCommenterName] = useState(user?.name || '');
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentSuccess, setCommentSuccess] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name && !commenterName) {
      setCommenterName(user.name);
    }
  }, [user?.name, commenterName]);

  useEffect(() => {
    if (initialComments) {
      setComments(initialComments);
    }
  }, [initialComments]);

  const loadComments = async () => {
    try {
      const res = await fetch(`/api/comments?postId=${encodeURIComponent(postId)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    if (!initialComments && postId) {
      loadComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submitting) return;

    setSubmitting(true);
    setCommentSuccess(false);
    setCommentError(null);

    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId,
          authorName: commenterName.trim() || (isDv ? 'ކިޔުންތެރިއެއް' : 'Reader'),
          content: commentText.trim(),
          language: lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCommentText('');
        setCommentSuccess(true);
        await loadComments();
      } else {
        setCommentError(data.error || 'Could not submit comment.');
      }
    } catch {
      setCommentError('Network error while submitting comment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      dir={isDv ? 'rtl' : 'ltr'}
      className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-10 shadow-sm space-y-8"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <MessageSquare className="w-5 h-5 text-[var(--ridhali-comment-accent,#F37A48)]" />
        <h3 className={`text-xl font-bold text-slate-900 ${isDv ? 'font-thaana text-2xl' : ''}`}>
          {isDv ? `ކިޔުންތެރިންގެ ޚިޔާލު (${comments.length})` : `Comments (${comments.length})`}
        </h3>
      </div>

      {/* Unified Comment Submission Form */}
      <div className="bg-[#fafbfc] rounded-2xl border border-slate-200 p-6 md:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
          <h4 className={`text-lg font-extrabold text-slate-900 ${isDv ? 'font-thaana text-xl' : ''}`}>
            {isDv ? 'ޚިޔާލު ފޮނުއްވާ' : 'Leave a Comment'}
          </h4>
        </div>

        {commentSuccess && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <span>
              ✓{' '}
              {isDv
                ? 'ތިޔަބޭފުޅާގެ ޚިޔާލު ކާމިޔާބުކަމާއެކު ފޮނުވިއްޖެ! މޮޑެރޭޓްކުރުމަށްފަހު ފެންނާނެއެވެ.'
                : 'Your comment has been submitted and will appear once approved by moderation.'}
            </span>
          </div>
        )}

        {commentError && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {commentError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name Field */}
          <div className="space-y-1.5">
            <label
              className={`block text-xs font-bold text-slate-700 ${
                isDv ? 'font-thaana text-sm text-right' : ''
              }`}
            >
              <span className="text-[var(--ridhali-comment-accent,#F37A48)] font-bold">*</span> {isDv ? 'ނަން' : 'Name'}
            </label>
            <input
              type="text"
              required
              dir={isDv ? 'rtl' : 'ltr'}
              value={commenterName}
              onChange={(e) => setCommenterName(e.target.value)}
              placeholder={isDv ? 'އަހުމަދު އަލީ' : 'Your Name'}
              className={`w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ridhali-comment-accent,#F37A48)] focus:border-[var(--ridhali-comment-accent,#F37A48)] transition ${
                isDv ? 'font-thaana text-right' : ''
              }`}
            />
          </div>

          {/* Comment Content Textarea */}
          <div className="space-y-1.5">
            <label
              className={`block text-xs font-bold text-slate-700 ${
                isDv ? 'font-thaana text-sm text-right' : ''
              }`}
            >
              <span className="text-[var(--ridhali-comment-accent,#F37A48)] font-bold">*</span> {isDv ? 'ޚިޔާލު' : 'Comment'}
            </label>
            <textarea
              rows={4}
              required
              dir={isDv ? 'rtl' : 'ltr'}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                isDv ? 'މި ލިޔުމާ މެދު ތިޔަބޭފުޅާގެ ޚިޔާލު...' : 'Write your comment here...'
              }
              className={`w-full p-4 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ridhali-comment-accent,#F37A48)] focus:border-[var(--ridhali-comment-accent,#F37A48)] transition leading-relaxed ${
                isDv ? 'font-thaana text-right text-base' : ''
              }`}
            />
          </div>

          {/* Submit Button & Disclaimer */}
          <div className="pt-2 flex flex-col items-end gap-3">
            <button
              type="submit"
              disabled={submitting || !commentText.trim()}
              className="px-8 py-3 rounded-xl bg-[var(--ridhali-comment-accent,#F37A48)] hover:brightness-95 disabled:opacity-50 text-white font-extrabold text-sm shadow-md transition font-thaana flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>{isDv ? 'ސަބްމިޓް ކުރޭ' : 'Submit Comment'}</span>
            </button>

            <p
              className={`text-[11px] text-slate-400 text-right ${
                isDv ? 'font-thaana text-xs' : ''
              }`}
            >
              {isDv
                ? 'ކިޔުންތެރިން ފާޅުކުރާ ޚިޔާލުތަކަކީ އެ ފަރާތްތަކުގެ އަމިއްލަ ޚިޔާލެވެ. ރިދަލީގެ ޚިޔާލެއް ނޫނެވެ.'
                : 'Comments expressed by readers are their personal opinions and do not represent the views of Ridhali.'}
            </p>
          </div>
        </form>
      </div>

      {/* List of Approved Reader Comments */}
      <div className="space-y-3 pt-2">
        {comments.length === 0 ? (
          <p className="text-slate-400 text-xs italic py-4 text-center font-thaana">
            {isDv
              ? 'އަދި އެއްވެސް ޚިޔާލެއް ފާޅުކޮށްފައެއް ނުވެއެވެ. ފުރަތަމަ ޚިޔާލު ފާޅުކުރައްވާ ބޭފުޅަކަށް ވެވަޑައިގަންނަވާ!'
              : 'No comments yet. Be the first to share your thoughts!'}
          </p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className="p-4 md:p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2 hover:bg-slate-50 transition"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className={`font-bold text-slate-900 ${isDv ? 'font-thaana text-sm' : ''}`}>
                  {c.authorName ||
                    (isDv ? c.user?.nameDv || c.user?.name : c.user?.name) ||
                    (isDv ? 'ކިޔުންތެރިއެއް' : 'Reader')}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(c.createdAt).toLocaleDateString(isDv ? 'dv-MV' : 'en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <p
                dir={c.language === 'dv' ? 'rtl' : 'ltr'}
                className={`text-sm text-slate-800 leading-relaxed whitespace-pre-line ${
                  c.language === 'dv' ? 'font-thaana text-base' : ''
                }`}
              >
                {c.content}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
