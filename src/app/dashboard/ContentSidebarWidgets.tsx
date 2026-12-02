'use client';

import React from 'react';
import {
  FileText,
  Radio,
  Image as ImageIcon,
  Layers,
  Folder,
  Compass,
  MessageSquare,
} from 'lucide-react';

export type ContentManagementSection =
  | 'posts'
  | 'liveblog'
  | 'media'
  | 'pages'
  | 'categories'
  | 'menus'
  | 'comments';

export interface QuickActionItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  tone?: 'blue' | 'sky' | 'amber' | 'purple' | 'emerald' | 'rose';
  badge?: number;
  onClick: () => void;
}

export interface StatusSegment {
  label: string;
  count: number;
  color: string; // hex e.g. #10b981
  dotClass: string; // Tailwind class e.g. bg-emerald-500
}

const TONE_CLASSES: Record<
  NonNullable<QuickActionItem['tone']>,
  { hover: string; pill: string }
> = {
  blue: {
    hover: 'hover:bg-blue-50/60 hover:text-blue-700',
    pill: 'bg-blue-50 text-blue-600',
  },
  sky: {
    hover: 'hover:bg-sky-50/60 hover:text-sky-700',
    pill: 'bg-sky-50 text-sky-600',
  },
  amber: {
    hover: 'hover:bg-amber-50/60 hover:text-amber-700',
    pill: 'bg-amber-50 text-amber-600',
  },
  purple: {
    hover: 'hover:bg-purple-50/60 hover:text-purple-700',
    pill: 'bg-purple-50 text-purple-600',
  },
  emerald: {
    hover: 'hover:bg-emerald-50/60 hover:text-emerald-700',
    pill: 'bg-emerald-50 text-emerald-600',
  },
  rose: {
    hover: 'hover:bg-rose-50/60 hover:text-rose-700',
    pill: 'bg-rose-50 text-rose-600',
  },
};

export function QuickActionsCard({
  title = 'Quick Actions',
  actions,
}: {
  title?: string;
  actions: QuickActionItem[];
}) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm space-y-3.5">
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
        {title}
      </h2>

      <div className="space-y-1 text-xs font-bold text-slate-700">
        {actions.map((action) => {
          const tone = TONE_CLASSES[action.tone || 'blue'];
          return (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl transition text-left cursor-pointer ${tone.hover}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`p-1.5 rounded-lg shrink-0 ${tone.pill}`}>
                  {action.icon}
                </div>
                <span className="truncate">{action.label}</span>
              </div>
              {typeof action.badge === 'number' && action.badge > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                  {action.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Shared Quick Actions card across all Content Management sections.
 * Automatically lists all other Content Management sections (excluding the active one)
 * in the exact Posts & Articles card style.
 */
export function ContentQuickActions({
  currentSection,
  onNavigate,
  isDv = false,
}: {
  currentSection: ContentManagementSection;
  onNavigate: (section: ContentManagementSection) => void;
  isDv?: boolean;
}) {
  const allItems: Array<{
    section: ContentManagementSection;
    labelEn: string;
    labelDv: string;
    icon: React.ReactNode;
    tone: NonNullable<QuickActionItem['tone']>;
  }> = [
    {
      section: 'posts',
      labelEn: 'Articles',
      labelDv: 'ލިޔުންތައް',
      icon: <FileText className="w-4 h-4" />,
      tone: 'blue',
    },
    {
      section: 'liveblog',
      labelEn: 'Live Blog',
      labelDv: 'ލައިވް ބްލޮގް',
      icon: <Radio className="w-4 h-4" />,
      tone: 'rose',
    },
    {
      section: 'media',
      labelEn: 'Media Library',
      labelDv: 'މީޑިއާ ލައިބްރަރީ',
      icon: <ImageIcon className="w-4 h-4" />,
      tone: 'sky',
    },
    {
      section: 'pages',
      labelEn: 'Pages',
      labelDv: 'ޞަފްޙާތައް',
      icon: <Layers className="w-4 h-4" />,
      tone: 'purple',
    },
    {
      section: 'categories',
      labelEn: 'Categories',
      labelDv: 'ކެޓަގަރީތައް',
      icon: <Folder className="w-4 h-4" />,
      tone: 'amber',
    },
    {
      section: 'menus',
      labelEn: 'Navigation Menus',
      labelDv: 'ނެވިގޭޝަން މެނޫތައް',
      icon: <Compass className="w-4 h-4" />,
      tone: 'emerald',
    },
    {
      section: 'comments',
      labelEn: 'Reader Comments',
      labelDv: 'ކިޔުންތެރިންގެ ޚިޔާލުތައް',
      icon: <MessageSquare className="w-4 h-4" />,
      tone: 'blue',
    },
  ];

  const actions: QuickActionItem[] = allItems
    .filter((item) => item.section !== currentSection)
    .map((item) => ({
      id: item.section,
      label: isDv ? item.labelDv : item.labelEn,
      icon: item.icon,
      tone: item.tone,
      onClick: () => onNavigate(item.section),
    }));

  return (
    <QuickActionsCard
      title={isDv ? 'އަވަސް ޢަމަލުތައް' : 'Quick Actions'}
      actions={actions}
    />
  );
}

export function StatusDonutCard({
  title,
  total,
  totalLabel = 'Total',
  segments,
}: {
  title: string;
  total: number;
  totalLabel?: string;
  segments: StatusSegment[];
}) {
  const CIRC = 238.76; // 2 * Math.PI * 38
  const denom = Math.max(
    total,
    segments.reduce((acc, s) => acc + Math.max(0, s.count), 0)
  );

  let cumulativePct = 0;
  const computed = segments.map((seg) => {
    const pct = denom > 0 ? Math.round((Math.max(0, seg.count) / denom) * 100) : 0;
    const rawPct = denom > 0 ? (Math.max(0, seg.count) / denom) * 100 : 0;
    const offsetPct = cumulativePct;
    cumulativePct += rawPct;
    return {
      ...seg,
      pct,
      dash: (rawPct / 100) * CIRC,
      offset: (offsetPct / 100) * CIRC,
    };
  });

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm space-y-4">
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
        {title}
      </h2>

      {/* SVG Donut Chart */}
      <div className="flex items-center justify-center py-2 relative">
        <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="38"
            stroke="#f1f5f9"
            strokeWidth="11"
            fill="none"
          />
          {computed.map((seg) =>
            seg.dash > 0 ? (
              <circle
                key={seg.label}
                cx="50"
                cy="50"
                r="38"
                stroke={seg.color}
                strokeWidth="11"
                fill="none"
                strokeDasharray={`${seg.dash} ${CIRC}`}
                strokeDashoffset={`-${seg.offset}`}
              />
            ) : null
          )}
        </svg>

        {/* Center Counter */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-black text-slate-900 font-mono">
            {total}
          </span>
          <span className="text-[9px] uppercase font-bold text-slate-400">
            {totalLabel}
          </span>
        </div>
      </div>

      {/* Status Legends */}
      <div className="space-y-2 text-xs pt-1 border-t border-slate-100">
        {computed.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${seg.dotClass}`} />
              <span className="text-slate-700 font-semibold">{seg.label}</span>
            </div>
            <span className="font-mono font-bold text-slate-900">
              {seg.pct}% ({seg.count})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
