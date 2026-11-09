'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PageBuilderBlock } from '@/lib/builder-types';
import { Language } from '@/lib/i18n';
import {
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Play,
  CheckCircle2,
  ShieldCheck,
  Award,
  Zap,
  Star,
  Globe,
  Info,
  ExternalLink,
} from 'lucide-react';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  ShieldCheck,
  CheckCircle2,
  Award,
  Zap,
  Star,
  Globe,
  Info,
};

const paddingYMap = {
  none: 'py-0',
  xs: 'py-2',
  sm: 'py-6 px-4',
  md: 'py-10 px-6',
  lg: 'py-14 px-8 md:px-12',
  xl: 'py-20 px-8 md:px-16',
};

const maxWidthMap = {
  full: 'max-w-full',
  sm: 'max-w-screen-sm mx-auto',
  md: 'max-w-screen-md mx-auto',
  lg: 'max-w-screen-lg mx-auto',
  xl: 'max-w-screen-xl mx-auto',
  '2xl': 'max-w-screen-2xl mx-auto',
  '7xl': 'max-w-7xl mx-auto',
  'screen-xl': 'max-w-screen-xl mx-auto',
};

const roundedMap = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  '3xl': 'rounded-3xl',
  full: 'rounded-full',
};

const gapMap = {
  none: 'gap-0',
  xs: 'gap-2',
  sm: 'gap-4',
  md: 'gap-6',
  lg: 'gap-8',
};

export function SingleBlockRenderer({
  block,
  lang,
}: {
  block: PageBuilderBlock;
  lang: Language;
}) {
  const isDv = lang === 'dv';

  // Active bilingual translations
  const title = isDv ? block.data.titleDv || block.data.titleEn : block.data.titleEn || block.data.titleDv;
  const subtitle = isDv ? block.data.subtitleDv || block.data.subtitleEn : block.data.subtitleEn || block.data.subtitleDv;
  const body = isDv ? block.data.bodyDv || block.data.bodyEn : block.data.bodyEn || block.data.bodyDv;
  const badge = isDv ? block.data.badgeDv || block.data.badgeEn : block.data.badgeEn || block.data.badgeDv;
  const buttonText = isDv ? block.data.buttonTextDv || block.data.buttonTextEn : block.data.buttonTextEn || block.data.buttonTextDv;
  const imageAlt = isDv ? block.data.imageAltDv || block.data.imageAltEn : block.data.imageAltEn || block.data.imageAltDv;

  const styleObj: React.CSSProperties = {
    backgroundColor: block.style?.backgroundColor || 'transparent',
    color: block.style?.textColor || 'inherit',
    borderColor: block.style?.borderColor || '#e2e8f0',
  };

  const padClass = paddingYMap[block.style?.paddingY || 'md'];
  const maxWClass = maxWidthMap[block.style?.maxWidth || '7xl'];
  const roundClass = roundedMap[block.style?.rounded || 'none'];
  const borderClass = block.style?.border ? 'border' : '';
  const alignClass =
    block.style?.alignment === 'center'
      ? 'text-center'
      : block.style?.alignment === 'right'
      ? 'text-right'
      : block.style?.alignment === 'left'
      ? 'text-left'
      : isDv
      ? 'text-right'
      : 'text-left';

  // Accordion state
  const [openAccordionId, setOpenAccordionId] = useState<string | null>(
    block.data.accordionItems?.[0]?.id || null
  );

  switch (block.type) {
    // 1. SECTION & CONTAINER
    case 'section_container':
      return (
        <section
          style={styleObj}
          className={`w-full transition-all ${padClass} ${roundClass} ${borderClass} ${alignClass}`}
        >
          <div className={maxWClass}>
            {block.data.nestedBlocks && block.data.nestedBlocks.length > 0 ? (
              <BlockRenderer blocks={block.data.nestedBlocks} lang={lang} />
            ) : (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                Container Section (Drop nested blocks here)
              </div>
            )}
          </div>
        </section>
      );

    // 2. COLUMNS GRID
    case 'columns': {
      const cols = block.data.columns || [[], []];
      const count = block.data.columnCount || 2;
      const gapClass = gapMap[block.style?.gap || 'md'];

      let gridClass = 'grid-cols-1 md:grid-cols-2';
      if (count === 3) gridClass = 'grid-cols-1 md:grid-cols-3';
      if (count === 4) gridClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

      return (
        <div style={styleObj} className={`grid ${gridClass} ${gapClass} ${padClass} ${roundClass}`}>
          {cols.map((colBlocks, idx) => (
            <div key={idx} className="flex flex-col space-y-4">
              {colBlocks.length > 0 ? (
                <BlockRenderer blocks={colBlocks} lang={lang} />
              ) : (
                <div className="p-6 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-400 min-h-[80px] flex items-center justify-center">
                  Column {idx + 1}
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    // 3. HEADING
    case 'heading': {
      const sizeClass =
        block.style?.fontSize === '5xl'
          ? 'text-4xl md:text-5xl'
          : block.style?.fontSize === '4xl'
          ? 'text-3xl md:text-4xl'
          : block.style?.fontSize === '2xl'
          ? 'text-xl md:text-2xl'
          : block.style?.fontSize === 'xl'
          ? 'text-lg md:text-xl'
          : 'text-2xl md:text-3xl';

      const weightClass =
        block.style?.fontWeight === 'extrabold'
          ? 'font-extrabold'
          : block.style?.fontWeight === 'semibold'
          ? 'font-semibold'
          : 'font-bold';

      return (
        <div style={styleObj} className={`${padClass} ${alignClass}`}>
          <h2 className={`${sizeClass} ${weightClass} ${isDv ? 'font-faruma thaana-heading leading-relaxed' : 'leading-snug'}`}>
            {title}
          </h2>
        </div>
      );
    }

    // 4. RICH TEXT
    case 'rich_text':
      return (
        <div style={styleObj} className={`${padClass} ${alignClass}`}>
          <div
            className={`prose max-w-none text-slate-700 leading-relaxed whitespace-pre-line ${
              isDv ? 'font-faruma thaana-text text-base leading-loose' : 'text-base'
            }`}
          >
            {body}
          </div>
        </div>
      );

    // 5. BUTTON
    case 'button': {
      const variantClass =
        block.style?.buttonVariant === 'crimson'
          ? 'bg-[#c81e1e] hover:bg-[#a51818] text-white shadow'
          : block.style?.buttonVariant === 'secondary'
          ? 'bg-slate-900 hover:bg-slate-800 text-white shadow'
          : block.style?.buttonVariant === 'outline'
          ? 'border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white'
          : 'bg-sky-600 hover:bg-sky-500 text-white shadow';

      const sizeClass =
        block.style?.buttonSize === 'sm'
          ? 'px-3 py-1.5 text-xs'
          : block.style?.buttonSize === 'lg'
          ? 'px-7 py-3.5 text-base'
          : 'px-5 py-2.5 text-sm';

      return (
        <div style={styleObj} className={`${padClass} ${alignClass}`}>
          <Link
            href={block.data.buttonUrl || '/'}
            target={block.data.target || '_self'}
            className={`inline-flex items-center gap-2 rounded-xl font-bold transition ${variantClass} ${sizeClass} ${
              isDv ? 'font-faruma' : ''
            }`}
          >
            <span>{buttonText}</span>
            {isDv ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </Link>
        </div>
      );
    }

    // 6. LINK
    case 'link':
      return (
        <div style={styleObj} className={`${padClass} ${alignClass}`}>
          <Link
            href={block.data.url || '/'}
            target={block.data.target || '_self'}
            className={`inline-flex items-center gap-1 font-semibold hover:underline ${
              isDv ? 'font-faruma' : ''
            }`}
          >
            <span>{title}</span>
            {block.data.target === '_blank' && <ExternalLink className="w-3.5 h-3.5" />}
          </Link>
        </div>
      );

    // 7. DIVIDER
    case 'divider':
      return (
        <div className={`w-full ${padClass}`}>
          <hr style={{ borderColor: block.style?.borderColor || '#e2e8f0' }} className="border-t" />
        </div>
      );

    // 8. SPACER
    case 'spacer':
      return <div className={padClass} />;

    // 9. IMAGE
    case 'image':
      return (
        <figure style={styleObj} className={`overflow-hidden ${padClass} ${alignClass}`}>
          {block.data.imageUrl ? (
            <img
              src={block.data.imageUrl}
              alt={imageAlt || 'Media asset'}
              className={`w-full h-auto object-cover ${roundClass} ${borderClass}`}
            />
          ) : (
            <div className="w-full h-48 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 text-xs">
              No Image Selected
            </div>
          )}
          {(block.data.captionEn || block.data.captionDv) && (
            <figcaption className={`mt-2 text-xs text-slate-500 ${isDv ? 'font-faruma' : ''}`}>
              {isDv ? block.data.captionDv || block.data.captionEn : block.data.captionEn || block.data.captionDv}
            </figcaption>
          )}
        </figure>
      );

    // 10. IMAGE GALLERY
    case 'image_gallery': {
      const items = block.data.galleryItems || [];
      return (
        <div style={styleObj} className={`${padClass} ${maxWClass}`}>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {items.map((item, idx) => (
              <div key={idx} className={`overflow-hidden aspect-video bg-slate-900 ${roundClass} border border-slate-200 shadow-sm`}>
                <img
                  src={item.url}
                  alt={isDv ? item.altDv || item.altEn : item.altEn || item.altDv}
                  className="w-full h-full object-cover hover:scale-105 transition duration-300"
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 11. VIDEO EMBED
    case 'video_embed': {
      const vUrl = block.data.videoUrl || '';
      let embedSrc = vUrl;
      if (vUrl.includes('youtube.com/watch?v=')) {
        const vidId = vUrl.split('v=')[1]?.split('&')[0];
        embedSrc = `https://www.youtube.com/embed/${vidId}`;
      } else if (vUrl.includes('youtu.be/')) {
        const vidId = vUrl.split('youtu.be/')[1]?.split('?')[0];
        embedSrc = `https://www.youtube.com/embed/${vidId}`;
      }

      return (
        <div style={styleObj} className={`${padClass} ${maxWClass} ${alignClass}`}>
          {title && (
            <h3 className={`text-xl font-bold mb-3 ${isDv ? 'font-faruma thaana-heading' : ''}`}>{title}</h3>
          )}
          <div className={`overflow-hidden aspect-video bg-slate-950 ${roundClass} shadow-lg relative`}>
            {embedSrc.startsWith('http') ? (
              <iframe
                src={embedSrc}
                title={title || 'Video Embed'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                <Play className="w-12 h-12 text-slate-500 mb-2" />
              </div>
            )}
          </div>
        </div>
      );
    }

    // 12. CARD
    case 'card':
      return (
        <div
          style={styleObj}
          className={`overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between ${roundClass} ${borderClass}`}
        >
          {block.data.imageUrl && (
            <div className="aspect-video bg-slate-900 overflow-hidden">
              <img
                src={block.data.imageUrl}
                alt={imageAlt || title || 'Card'}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              {badge && (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-900 text-white uppercase tracking-wider">
                  {badge}
                </span>
              )}
              {title && (
                <h3 className={`text-lg font-bold text-slate-900 ${isDv ? 'font-faruma thaana-heading' : ''}`}>
                  {title}
                </h3>
              )}
              {body && (
                <p className={`text-sm text-slate-600 line-clamp-3 ${isDv ? 'font-faruma' : ''}`}>
                  {body}
                </p>
              )}
            </div>
            {buttonText && (
              <div className="pt-2">
                <Link
                  href={block.data.buttonUrl || '/'}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 hover:text-sky-700 ${
                    isDv ? 'font-faruma' : ''
                  }`}
                >
                  <span>{buttonText}</span>
                  {isDv ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </Link>
              </div>
            )}
          </div>
        </div>
      );

    // 13. HERO BANNER
    case 'hero':
      return (
        <section
          style={styleObj}
          className={`relative overflow-hidden shadow-xl ${padClass} ${roundClass} ${alignClass}`}
        >
          {block.data.imageUrl && (
            <div className="absolute inset-0 opacity-25 pointer-events-none">
              <img
                src={block.data.imageUrl}
                alt={title || 'Hero background'}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
            </div>
          )}
          <div className="relative z-10 max-w-4xl mx-auto space-y-5">
            {badge && (
              <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-sky-500/20 text-sky-300 border border-sky-400/30">
                {badge}
              </span>
            )}
            <h1
              className={`text-3xl md:text-5xl font-extrabold tracking-tight ${
                isDv ? 'font-faruma thaana-heading leading-normal' : 'leading-tight'
              }`}
            >
              {title}
            </h1>
            {subtitle && (
              <p className={`text-base md:text-xl opacity-90 leading-relaxed max-w-3xl ${isDv ? 'font-faruma' : ''}`}>
                {subtitle}
              </p>
            )}
            {buttonText && (
              <div className="pt-2">
                <Link
                  href={block.data.buttonUrl || '/'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm shadow-lg transition"
                >
                  <span>{buttonText}</span>
                  {isDv ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </Link>
              </div>
            )}
          </div>
        </section>
      );

    // 14. CTA BANNER
    case 'cta_banner':
      return (
        <section
          style={styleObj}
          className={`shadow-lg ${padClass} ${roundClass} ${alignClass}`}
        >
          <div className="max-w-3xl mx-auto space-y-4">
            {title && (
              <h2 className={`text-2xl md:text-3xl font-extrabold ${isDv ? 'font-faruma thaana-heading' : ''}`}>
                {title}
              </h2>
            )}
            {subtitle && (
              <p className={`text-base opacity-90 ${isDv ? 'font-faruma' : ''}`}>{subtitle}</p>
            )}
            {buttonText && (
              <div className="pt-2">
                <Link
                  href={block.data.buttonUrl || '/portal'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-slate-950 font-bold text-sm hover:bg-slate-100 shadow transition"
                >
                  <span>{buttonText}</span>
                  {isDv ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </Link>
              </div>
            )}
          </div>
        </section>
      );

    // 15. ACCORDION (FAQ)
    case 'accordion': {
      const items = block.data.accordionItems || [];
      return (
        <div style={styleObj} className={`${padClass} ${maxWClass} space-y-3`}>
          {items.map((item) => {
            const isOpen = openAccordionId === item.id;
            const itemTitle = isDv ? item.titleDv || item.titleEn : item.titleEn || item.titleDv;
            const itemContent = isDv ? item.contentDv || item.contentEn : item.contentEn || item.contentDv;

            return (
              <div key={item.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setOpenAccordionId(isOpen ? null : item.id)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 transition"
                >
                  <span className={`font-bold text-sm text-slate-900 ${isDv ? 'font-faruma text-right' : ''}`}>
                    {itemTitle}
                  </span>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                </button>
                {isOpen && (
                  <div className={`p-4 pt-0 text-xs text-slate-600 leading-relaxed border-t border-slate-100 ${isDv ? 'font-faruma text-right' : ''}`}>
                    {itemContent}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    // 16. ICON BOX
    case 'icon_box': {
      const IconComponent = iconMap[block.data.iconName || 'ShieldCheck'] || ShieldCheck;
      return (
        <div style={styleObj} className={`shadow-sm p-6 ${roundClass} ${borderClass} space-y-3 ${alignClass}`}>
          <div className="w-12 h-12 rounded-xl bg-sky-600/10 text-sky-600 flex items-center justify-center">
            <IconComponent className="w-6 h-6" />
          </div>
          {title && (
            <h3 className={`text-lg font-bold text-slate-900 ${isDv ? 'font-faruma thaana-heading' : ''}`}>{title}</h3>
          )}
          {body && (
            <p className={`text-sm text-slate-600 leading-relaxed ${isDv ? 'font-faruma' : ''}`}>{body}</p>
          )}
        </div>
      );
    }

    // 17. LIST BLOCK
    case 'list_block': {
      const items = block.data.listItems || [];
      return (
        <div style={styleObj} className={`${padClass} ${alignClass}`}>
          <ul className={`space-y-2 text-sm text-slate-700 ${isDv ? 'font-faruma' : ''}`}>
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-600 shrink-0" />
                <span>{isDv ? item.textDv || item.textEn : item.textEn || item.textDv}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    // 18. ADVERTISEMENT SPACE (From Website Design References)
    case 'ad_space':
      return (
        <div className={`w-full ${padClass} ${maxWClass}`}>
          <div
            style={{
              backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(203, 213, 225, 0.4) 10px, rgba(203, 213, 225, 0.4) 20px)',
            }}
            className="w-full py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs font-bold tracking-widest text-slate-400 select-none uppercase"
          >
            {isDv ? block.data.adTextDv || 'އިސްތިހާރު · ADVERTISEMENT SPACE' : block.data.adTextEn || 'ADVERTISEMENT SPACE'}
          </div>
        </div>
      );

    default:
      return null;
  }
}

export function BlockRenderer({
  blocks,
  lang,
}: {
  blocks: PageBuilderBlock[];
  lang: Language;
}) {
  if (!blocks || blocks.length === 0) return null;

  return (
    <div className="space-y-6">
      {blocks.map((block) => (
        <SingleBlockRenderer key={block.id} block={block} lang={lang} />
      ))}
    </div>
  );
}
