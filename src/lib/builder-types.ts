export type BlockType =
  | 'heading'
  | 'rich_text'
  | 'image'
  | 'image_gallery'
  | 'button'
  | 'link'
  | 'divider'
  | 'spacer'
  | 'columns'
  | 'section_container'
  | 'card'
  | 'hero'
  | 'cta_banner'
  | 'accordion'
  | 'video_embed'
  | 'icon_box'
  | 'list_block'
  | 'news_grid'
  | 'ad_space';

export interface BlockStyle {
  backgroundColor?: string;
  textColor?: string;
  paddingY?: 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  paddingX?: 'none' | 'sm' | 'md' | 'lg';
  alignment?: 'auto' | 'left' | 'center' | 'right' | 'justify';
  maxWidth?: 'full' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '7xl' | 'screen-xl';
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full';
  border?: boolean;
  borderColor?: string;
  fontSize?: 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  fontFamily?: 'sans' | 'serif' | 'faruma';
  buttonVariant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'crimson';
  buttonSize?: 'sm' | 'md' | 'lg';
  gap?: 'none' | 'xs' | 'sm' | 'md' | 'lg';
  hideOnMobile?: boolean;
  hideOnDesktop?: boolean;
}

export interface PageBuilderBlock {
  id: string;
  type: BlockType;
  label: string;
  reusableSectionId?: string;
  syncMode?: 'CENTRAL' | 'COPY';
  style: BlockStyle;
  data: {
    // Bilingual text & titles
    titleEn?: string;
    titleDv?: string;
    subtitleEn?: string;
    subtitleDv?: string;
    bodyEn?: string;
    bodyDv?: string;
    secondaryBodyEn?: string;
    secondaryBodyDv?: string;
    badgeEn?: string;
    badgeDv?: string;
    taglineEn?: string;
    taglineDv?: string;

    // Links & Actions
    url?: string;
    buttonTextEn?: string;
    buttonTextDv?: string;
    buttonUrl?: string;
    target?: '_self' | '_blank';

    // Media References (Integrated with Ridhali Media Library)
    mediaId?: string;
    imageUrl?: string;
    imageAltEn?: string;
    imageAltDv?: string;
    captionEn?: string;
    captionDv?: string;
    galleryItems?: Array<{
      mediaId?: string;
      url: string;
      altEn?: string;
      altDv?: string;
      captionEn?: string;
      captionDv?: string;
    }>;

    // Rich Multimedia & Embeds
    videoUrl?: string; // YouTube, Vimeo, or HTML5 MP4
    videoPoster?: string;
    iconName?: string; // Lucide icon identifier

    // Layout Containers & Nesting
    columnCount?: number; // 2, 3, 4
    columnRatio?: '1:1' | '1:2' | '2:1' | '1:1:1' | '1:2:1' | '1:1:1:1';
    columns?: PageBuilderBlock[][]; // Nested block arrays for each column
    nestedBlocks?: PageBuilderBlock[]; // Nested children for sections/containers

    // Interactive & Lists
    accordionItems?: Array<{
      id: string;
      titleEn: string;
      titleDv: string;
      contentEn: string;
      contentDv: string;
    }>;
    listItems?: Array<{
      id: string;
      textEn: string;
      textDv: string;
    }>;

    // News & Layout blocks from design references
    newsCategorySlug?: string;
    newsLimit?: number;
    adTextEn?: string;
    adTextDv?: string;
  };
}

export const BLOCK_CATALOG: Array<{
  type: BlockType;
  category: 'layout' | 'typography' | 'media' | 'interactive' | 'editorial';
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  defaultData: PageBuilderBlock['data'];
  defaultStyle: BlockStyle;
}> = [
  // --- LAYOUT BLOCKS ---
  {
    type: 'section_container',
    category: 'layout',
    nameEn: 'Section & Container',
    nameDv: 'ސެކްޝަން އަދި ކޮންޓެއިނަރ',
    descriptionEn: 'Flexible wrapper container for grouping and styling nested layout elements.',
    defaultStyle: { backgroundColor: '#ffffff', textColor: '#0f172a', paddingY: 'lg', paddingX: 'md', maxWidth: '7xl', rounded: 'none', alignment: 'auto' },
    defaultData: {
      nestedBlocks: [],
    },
  },
  {
    type: 'columns',
    category: 'layout',
    nameEn: 'Columns Grid',
    nameDv: 'ކޮލަމް ގްރިޑް',
    descriptionEn: 'Multi-column responsive grid with customizable nesting for 2, 3, or 4 columns.',
    defaultStyle: { backgroundColor: 'transparent', gap: 'md', paddingY: 'sm', alignment: 'auto' },
    defaultData: {
      columnCount: 2,
      columnRatio: '1:1',
      columns: [[], []],
    },
  },
  {
    type: 'spacer',
    category: 'layout',
    nameEn: 'Spacer',
    nameDv: 'ޖާގަ (ސްޕޭސަރ)',
    descriptionEn: 'Adjustable vertical space divider between blocks.',
    defaultStyle: { paddingY: 'md' },
    defaultData: {},
  },
  {
    type: 'divider',
    category: 'layout',
    nameEn: 'Divider Line',
    nameDv: 'ފޮޅުވަތް (ޑިވައިޑަރ)',
    descriptionEn: 'Clean horizontal rule separating content sections.',
    defaultStyle: { border: true, borderColor: '#e2e8f0', paddingY: 'sm', maxWidth: '7xl' },
    defaultData: {},
  },

  // --- TYPOGRAPHY & TEXT BLOCKS ---
  {
    type: 'heading',
    category: 'typography',
    nameEn: 'Heading',
    nameDv: 'ސުރުޚީ (ހެޑިންގ)',
    descriptionEn: 'Bilingual headline with adjustable font scale and Faruma RTL alignment.',
    defaultStyle: { fontSize: '3xl', fontWeight: 'bold', textColor: '#0f172a', alignment: 'auto', paddingY: 'xs' },
    defaultData: {
      titleEn: 'Enter Section Heading',
      titleDv: 'ސުރުޚީ މިތަނުގައި ލިޔުއްވާ',
    },
  },
  {
    type: 'rich_text',
    category: 'typography',
    nameEn: 'Rich Text Paragraph',
    nameDv: 'މަޒުމޫނު އަދި ޕެރެގްރާފް',
    descriptionEn: 'Multi-line editorial prose with bidirectional formatting in English and Dhivehi.',
    defaultStyle: { fontSize: 'base', textColor: '#334155', alignment: 'auto', paddingY: 'xs' },
    defaultData: {
      bodyEn: 'Compose clear, readable paragraphs in English with LTR alignment.',
      bodyDv: 'ދިވެހި ބަހުން ފަރޫމާ ފޮންޓުގައި ފަސޭހަކަމާއެކު ކިޔާލެވޭނެ ގޮތަށް ލިޔުއްވާ.',
    },
  },
  {
    type: 'button',
    category: 'typography',
    nameEn: 'Button',
    nameDv: 'ބަޓަން (އެކްޝަން)',
    descriptionEn: 'Clickable call-to-action button linking to internal pages or URLs.',
    defaultStyle: { buttonVariant: 'primary', buttonSize: 'md', alignment: 'auto', paddingY: 'xs' },
    defaultData: {
      buttonTextEn: 'Read More',
      buttonTextDv: 'އިތުރަށް ވިދާޅުވޭ',
      buttonUrl: '/',
      target: '_self',
    },
  },
  {
    type: 'link',
    category: 'typography',
    nameEn: 'Text Link',
    nameDv: 'ލިންކު',
    descriptionEn: 'Inline or standalone text hyperlink.',
    defaultStyle: { textColor: '#0284c7', fontSize: 'sm', fontWeight: 'semibold', alignment: 'auto' },
    defaultData: {
      titleEn: 'Explore Full Coverage →',
      titleDv: 'އިތުރު ކިޔުމަށް ←',
      url: '/',
    },
  },

  // --- MEDIA BLOCKS ---
  {
    type: 'image',
    category: 'media',
    nameEn: 'Image',
    nameDv: 'ފޮޓޯ',
    descriptionEn: 'Responsive image with media library picker, rounded borders, and bilingual alt/caption.',
    defaultStyle: { alignment: 'center', rounded: 'xl', maxWidth: 'full', paddingY: 'xs' },
    defaultData: {
      imageUrl: '/ridhali-logo.png',
      imageAltEn: 'Ridhali Media Image',
      imageAltDv: 'ރިދަލި މީޑިއާ ފޮޓޯ',
      captionEn: '',
      captionDv: '',
    },
  },
  {
    type: 'image_gallery',
    category: 'media',
    nameEn: 'Image Gallery',
    nameDv: 'ފޮޓޯ ގެލެރީ',
    descriptionEn: 'Multi-image grid showcase connected to persistent storage items.',
    defaultStyle: { gap: 'md', rounded: 'xl', paddingY: 'md' },
    defaultData: {
      galleryItems: [
        { url: '/ridhali-logo.png', altEn: 'Asset 1', altDv: 'ފޮޓޯ 1' },
        { url: '/ridhali-logo.png', altEn: 'Asset 2', altDv: 'ފޮޓޯ 2' },
        { url: '/ridhali-logo.png', altEn: 'Asset 3', altDv: 'ފޮޓޯ 3' },
      ],
    },
  },
  {
    type: 'video_embed',
    category: 'media',
    nameEn: 'Video Embed',
    nameDv: 'ވީޑިއޯ އެމްބެޑް',
    descriptionEn: 'Responsive video player for YouTube, Vimeo, or direct MP4 streams.',
    defaultStyle: { rounded: '2xl', maxWidth: '7xl', paddingY: 'sm' },
    defaultData: {
      titleEn: 'Ridhali Video Report',
      titleDv: 'ރިދަލި ވީޑިއޯ ރިޕޯޓް',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
  },

  // --- EDITORIAL & COMPOSITE BLOCKS ---
  {
    type: 'card',
    category: 'editorial',
    nameEn: 'Content Card',
    nameDv: 'ކާޑު (ކޮންޓެންޓް)',
    descriptionEn: 'Structured card with image header, category badge, headline, and timestamp.',
    defaultStyle: { backgroundColor: '#ffffff', border: true, borderColor: '#e2e8f0', rounded: 'xl', paddingY: 'none', alignment: 'auto' },
    defaultData: {
      badgeEn: 'POLITICS',
      badgeDv: 'ސިޔާސީ',
      titleEn: 'National Policy and Island Governance Report',
      titleDv: 'ޤައުމީ ސިޔާސަތާއި ރަށްރަށުގެ ތަރައްޤީއާ ގުޅޭ ރިޕޯޓް',
      bodyEn: 'Comprehensive overview of decentralization and local public services.',
      bodyDv: 'ލާމަރުކަޒީ ނިޒާމާއި ރަށްރަށުގެ ކައުންސިލްތަކުގެ މަސައްކަތްތަކުގެ ތަފްޞީލު.',
      imageUrl: '',
      buttonTextEn: 'Read Article',
      buttonTextDv: 'ވިދާޅުވޭ',
      buttonUrl: '/',
    },
  },
  {
    type: 'hero',
    category: 'editorial',
    nameEn: 'Hero Banner',
    nameDv: 'ހީރޯ ބެނަރ',
    descriptionEn: 'Full-width editorial hero with overlay headline, badge, and call-to-action.',
    defaultStyle: { backgroundColor: '#0f172a', textColor: '#ffffff', paddingY: 'xl', alignment: 'auto', rounded: '2xl' },
    defaultData: {
      badgeEn: 'RIDHALI EXCLUSIVE',
      badgeDv: 'ރިދަލި ޚާއްޞަ',
      titleEn: 'Next-Generation Bilingual Digital Journalism',
      titleDv: 'ދިވެހި ޑިޖިޓަލް ނޫސްވެރިކަމުގެ އައު އުދަރެސް',
      subtitleEn: 'Native Faruma Thaana RTL paired with English LTR visual design.',
      subtitleDv: 'ދިވެހި ފަރޫމާ ތާނަ އަކުރުގެ ފުރިހަމަކަމާއެކު ދެބަހުން ޚަބަރު ފޯރުކޮށްދިނުން.',
      buttonTextEn: 'Explore Reports',
      buttonTextDv: 'ރިޕޯޓްތައް ބައްލަވާ',
      buttonUrl: '/',
      imageUrl: '',
    },
  },
  {
    type: 'cta_banner',
    category: 'editorial',
    nameEn: 'Call to Action Banner',
    nameDv: 'ސީ.ޓީ.އޭ ބެނަރ',
    descriptionEn: 'Conversion banner with action button for subscriptions and portal access.',
    defaultStyle: { backgroundColor: '#c81e1e', textColor: '#ffffff', paddingY: 'lg', alignment: 'center', rounded: '2xl' },
    defaultData: {
      titleEn: 'Subscribe to Ridhali Digital Media',
      titleDv: 'ރިދަލި އޮންލައިން މީޑިއާ އަށް ސަބްސްކްރައިބް ކުރައްވާ',
      subtitleEn: 'Access daily investigative journalism, special coverage, and digital editions.',
      subtitleDv: 'އެންމެ ފަހުގެ މުހިންމު ޚަބަރުތަކާއި ތަޙުޤީޤީ ރިޕޯޓްތައް ވަގުތުން ހޯއްދަވާ.',
      buttonTextEn: 'Subscribe Now',
      buttonTextDv: 'ސަބްސްކްރައިބް ކުރައްވާ',
      buttonUrl: '#subscribe',
    },
  },
  {
    type: 'ad_space',
    category: 'editorial',
    nameEn: 'Advertisement Space',
    nameDv: 'އިސްތިހާރު ޖާގަ (އެޑް ސްޕޭސް)',
    descriptionEn: 'Styled banner slot with diagonal hatching matching the Ridhali newspaper references.',
    defaultStyle: { paddingY: 'md', rounded: 'xl', alignment: 'center' },
    defaultData: {
      adTextEn: 'ADVERTISEMENT SPACE',
      adTextDv: 'އިސްތިހާރު',
      url: '#',
    },
  },

  // --- INTERACTIVE & LISTS ---
  {
    type: 'accordion',
    category: 'interactive',
    nameEn: 'Accordion (FAQ)',
    nameDv: 'އެކޯޑިއަން (ސުވާލާއި ޖަވާބު)',
    descriptionEn: 'Collapsible accordion panels for FAQs or structured disclosures.',
    defaultStyle: { backgroundColor: '#ffffff', rounded: 'xl', border: true, borderColor: '#e2e8f0', paddingY: 'sm' },
    defaultData: {
      accordionItems: [
        {
          id: 'acc-1',
          titleEn: 'How does bilingual publishing work on Ridhali?',
          titleDv: 'ރިދަލީގައި ދެބަހުން ޝާއިޢުކުރުން މަސައްކަތްކުރަނީ ކިހިނެއް؟',
          contentEn: 'Every page and block independently manages English LTR and Dhivehi Faruma RTL typography.',
          contentDv: 'ކޮންމެ ޞަފްޙާއެއް އަދި ބްލޮކަކީވެސް އިނގިރޭސި (LTR) އަދި ދިވެހި ފަރޫމާ (RTL) ވަކިން ބަލަހައްޓާ ބައެކެވެ.',
        },
        {
          id: 'acc-2',
          titleEn: 'Can blocks be nested and reordered?',
          titleDv: 'ބްލޮކްތައް އެތެރޭގައި ހިމަނައި ތަރުތީބު ބަދަލުކުރެވޭނެތަ؟',
          contentEn: 'Yes! Sections and columns allow infinite nesting and smooth drag-and-drop rearrangement.',
          contentDv: 'އާދެ! ސެކްޝަންތަކާއި ކޮލަމްތަކުގެ އެތެރޭގައި ބްލޮކްތައް ހިމަނައި ޑްރެގް އެންޑް ޑްރޮޕް ކުރެވޭނެއެވެ.',
        },
      ],
    },
  },
  {
    type: 'icon_box',
    category: 'interactive',
    nameEn: 'Icon Highlight Box',
    nameDv: 'އައިކަން ބޮކްސް',
    descriptionEn: 'Visual feature box with customizable icon, badge, and descriptive text.',
    defaultStyle: { backgroundColor: '#f8fafc', rounded: 'xl', border: true, borderColor: '#e2e8f0', paddingY: 'md', paddingX: 'md' },
    defaultData: {
      iconName: 'ShieldCheck',
      titleEn: 'Verified Reporting',
      titleDv: 'ޔަޤީންކުރެވިފައިވާ މަޢުލޫމާތު',
      bodyEn: 'Rigorous fact-checking across all Maldivian policy and maritime affairs.',
      bodyDv: 'ދިވެހިރާއްޖޭގެ ސިޔާސަތާއި ކަނޑުފަޅުގެ ޚަބަރުތައް ޞައްޙަކަމާއެކު.',
    },
  },
  {
    type: 'list_block',
    category: 'interactive',
    nameEn: 'Bulleted / Numbered List',
    nameDv: 'ލިސްޓު (ޕޮއިންޓްތައް)',
    descriptionEn: 'Structured bulleted list items with bilingual support.',
    defaultStyle: { paddingY: 'sm', alignment: 'auto' },
    defaultData: {
      listItems: [
        { id: 'li-1', textEn: 'Verified sources and primary documentation', textDv: 'ޞައްޙަ މަޞްދަރުތަކާއި އަސްލު ލިޔުންތައް' },
        { id: 'li-2', textEn: 'Transparent editorial revisions and corrections', textDv: 'ދެފުށް ފެންނަ އެޑިޓޯރިއަލް އިޞްލާޙުތައް' },
        { id: 'li-3', textEn: 'Full support for Faruma Thaana typography', textDv: 'ދިވެހި ފަރޫމާ ތާނަ އަކުރުގެ ފުރިހަމަ ސަޕޯޓް' },
      ],
    },
  },
];

// Documented JSONB Page Layout Schema Version
export const RIDHALI_LAYOUT_SCHEMA_VERSION = '2.0.0';

export interface PageLayoutEnvelope {
  version: string;
  updatedAt: string;
  blocks: PageBuilderBlock[];
}

export function validateLayoutEnvelope(rawJson: string | unknown): { valid: boolean; blocks: PageBuilderBlock[]; error?: string } {
  try {
    let parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!parsed) return { valid: true, blocks: [] };

    // Support both direct array and envelope wrapper
    if (Array.isArray(parsed)) {
      return { valid: true, blocks: parsed };
    }

    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as PageLayoutEnvelope).blocks)) {
      return { valid: true, blocks: (parsed as PageLayoutEnvelope).blocks };
    }

    return { valid: false, blocks: [], error: 'Layout data must be an array of blocks or an envelope object.' };
  } catch (e) {
    return { valid: false, blocks: [], error: 'Malformed JSON layout data.' };
  }
}
