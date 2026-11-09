import { PageBuilderBlock } from './builder-types';

export interface PageTemplate {
  id: string;
  nameEn: string;
  nameDv: string;
  category: 'landing' | 'content' | 'contact' | 'news';
  descriptionEn: string;
  blocks: PageBuilderBlock[];
}

export const BUILDER_PAGE_TEMPLATES: PageTemplate[] = [
  {
    id: 'tpl-news-landing',
    nameEn: 'Digital Media Newspaper Landing',
    nameDv: 'ޑިޖިޓަލް މީޑިއާ ނިއުސްޕޭޕަރ ލޭންޑިންގ',
    category: 'landing',
    descriptionEn: 'Full newspaper homepage layout with hero story and featured editorial sections.',
    blocks: [
      {
        id: 'blk-hero-main',
        type: 'hero',
        label: 'Cover Headline Hero',
        style: { backgroundColor: '#0f172a', textColor: '#ffffff', paddingY: 'xl', alignment: 'auto', rounded: '2xl' },
        data: {
          badgeEn: 'COVER STORY',
          badgeDv: 'މުހިންމު ޚަބަރު',
          titleEn: 'Transforming Maritime Infrastructure Across the Atolls',
          titleDv: 'އަތޮޅުތަކުގެ ކަނޑުދަތުރުފަތުރާއި އިޤްތިޞާދަށް އަންނަ އައު ބަދަލު',
          subtitleEn: 'In-depth bilingual investigative dispatch exploring island connectivity and marine sustainability.',
          subtitleDv: 'ދިވެހިރާއްޖޭގެ ޖަޒީރާ ރަށްތަކުގެ ދަތުރުފަތުރާއި ކަނޑުފަޅުގެ ދިރުންތަކާ ގުޅޭ ޚާއްޞަ ރިޕޯޓް.',
          buttonTextEn: 'Read Full Investigation',
          buttonTextDv: 'މަޒުމޫނު ވިދާޅުވޭ',
          buttonUrl: '/',
          imageUrl: '',
        },
      },
      {
        id: 'blk-cols-content',
        type: 'columns',
        label: '2-Column Editorial Grid',
        style: { gap: 'md', paddingY: 'md' },
        data: {
          columnCount: 2,
          columnRatio: '1:1',
          columns: [
            [
              {
                id: 'blk-card-left',
                type: 'card',
                label: 'National Affairs Card',
                style: { backgroundColor: '#ffffff', border: true, borderColor: '#e2e8f0', rounded: 'xl', paddingY: 'none' },
                data: {
                  badgeEn: 'POLITICS',
                  badgeDv: 'ސިޔާސީ',
                  titleEn: 'Parliamentary Fiscal Reforms and Local Councils',
                  titleDv: 'ރައްޔިތުންގެ މަޖިލީހާއި ކައުންސިލްތަކުގެ މާލީ ބާރުވެރިކަން',
                  bodyEn: 'Analysis of recent legislative amendments impacting community public financing.',
                  bodyDv: 'ލާމަރުކަޒީ ޤާނޫނަށް ގެނެވުނު އިޞްލާޙުތަކުގެ ތަފްޞީލީ ދިރާސާ.',
                  buttonTextEn: 'Read More',
                  buttonTextDv: 'ވިދާޅުވޭ',
                  buttonUrl: '/',
                },
              },
            ],
            [
              {
                id: 'blk-card-right',
                type: 'card',
                label: 'Economy Card',
                style: { backgroundColor: '#ffffff', border: true, borderColor: '#e2e8f0', rounded: 'xl', paddingY: 'none' },
                data: {
                  badgeEn: 'ECONOMY',
                  badgeDv: 'އިޤްތިޞާދު',
                  titleEn: 'Sustainable Fisheries and Yellowfin Export Standards',
                  titleDv: 'ކަނޑުމަހުގެ މަސްވެރިކަމާއި އެކްސްޕޯޓް މިންގަނޑުތައް',
                  bodyEn: 'European export compliance and international traceability certification updates.',
                  bodyDv: 'ޔޫރަޕްގެ މާކެޓަށް މަސް ބޭރުކުރުމުގައި ގެންގުޅޭ އައު އުޞޫލުތައް.',
                  buttonTextEn: 'Read More',
                  buttonTextDv: 'ވިދާޅުވޭ',
                  buttonUrl: '/',
                },
              },
            ],
          ],
        },
      },
      {
        id: 'blk-cta-sub',
        type: 'cta_banner',
        label: 'Subscriber Callout',
        style: { backgroundColor: '#c81e1e', textColor: '#ffffff', paddingY: 'lg', alignment: 'center', rounded: '2xl' },
        data: {
          titleEn: 'Subscribe to Ridhali Online Media',
          titleDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ޚަބަރު ސިޓީ',
          subtitleEn: 'Receive morning bilingual briefings and unlock exclusive investigative reporting.',
          subtitleDv: 'ކޮންމެ ދުވަހެއްގެ ޚަބަރުތަކާއި ޚާއްޞަ ތަޙުޤީޤީ ރިޕޯޓްތައް ވަގުތުން ހޯއްދަވާ.',
          buttonTextEn: 'Subscribe to Newsletter',
          buttonTextDv: 'ސަބްސްކްރައިބް ކުރައްވާ',
          buttonUrl: '#newsletter',
        },
      },
    ],
  },
  {
    id: 'tpl-standard-content',
    nameEn: 'Standard Article / Editorial Dossier',
    nameDv: 'މަޒުމޫނު / ރިޕޯޓް ޞަފްޙާ',
    category: 'content',
    descriptionEn: 'Standard editorial layout with structured headings, rich body prose, and highlight boxes.',
    blocks: [
      {
        id: 'blk-title',
        type: 'heading',
        label: 'Main Document Title',
        style: { fontSize: '4xl', fontWeight: 'extrabold', textColor: '#0f172a', paddingY: 'sm' },
        data: {
          titleEn: 'The Architectural Heritage of Maldivian Coral Stone Mosques',
          titleDv: 'ދިވެހިރާއްޖޭގެ ހިރިގަލު މިސްކިތްތަކުގެ ފަރުމާއާއި އާސާރީ ތާރީޚު',
        },
      },
      {
        id: 'blk-intro',
        type: 'rich_text',
        label: 'Introductory Paragraph',
        style: { fontSize: 'lg', textColor: '#334155', paddingY: 'xs' },
        data: {
          bodyEn: 'Centuries-old interlocking coral architecture showcases master carpentry and traditional lacquer calligraphy unique to the archipelago.',
          bodyDv: 'ރާއްޖޭގެ އެކި ރަށްރަށުގައިވާ ހިރިގަލު މިސްކިތްތަކަކީ ކާބަފައިންގެ ފަންނުވެރިކަމާއި ތާރީޚީ މުއްސަނދިކަން ހާމަކޮށްދޭ އަގުހުރި ތަރިކައެކެވެ.',
        },
      },
      {
        id: 'blk-img-feature',
        type: 'image',
        label: 'Featured Illustration',
        style: { alignment: 'center', rounded: '2xl', maxWidth: '7xl', paddingY: 'sm' },
        data: {
          imageUrl: '/ridhali-logo.png',
          imageAltEn: 'Coral Stone Mosque Architecture',
          imageAltDv: 'ހިރިގަލު މިސްކިތް',
          captionEn: 'Detailed relief carvings carved from marine porites stone.',
          captionDv: 'ހިރިގަލުގައި ކަނޑައިނަގާފައިވާ ރީތި ކުރެހުންތައް.',
        },
      },
      {
        id: 'blk-body-2',
        type: 'rich_text',
        label: 'Analytical Section',
        style: { fontSize: 'base', textColor: '#475569', paddingY: 'sm' },
        data: {
          bodyEn: 'Preservation initiatives coordinated with UNESCO and local island councils are actively cataloging fragile stone structures to protect against sea spray and rising salinity.',
          bodyDv: 'މި އާސާރުތައް ރައްކާތެރިކޮށް އަންނަން އޮތް ޖީލުތަކަށް ފޯރުކޮށްދިނުމަކީ ޤައުމީ ފެންވަރުގައި ކުރަންޖެހިފައިވާ މުހިންމު މަސައްކަތެކެވެ.',
        },
      },
    ],
  },
  {
    id: 'tpl-contact-portal',
    nameEn: 'Contact & Editorial Desk Information',
    nameDv: 'ގުޅުއްވުމާއި އެޑިޓޯރިއަލް ޑެސްކް',
    category: 'contact',
    descriptionEn: 'Contact page with FAQ accordions, editorial contacts, and office directions.',
    blocks: [
      {
        id: 'blk-cnt-head',
        type: 'heading',
        label: 'Contact Header',
        style: { fontSize: '3xl', fontWeight: 'bold', textColor: '#0f172a', paddingY: 'sm', alignment: 'center' },
        data: {
          titleEn: 'Contact Ridhali Online Media Newsroom',
          titleDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ނިއުސްރޫމާ ގުޅުއްވުމަށް',
        },
      },
      {
        id: 'blk-cnt-intro',
        type: 'rich_text',
        label: 'Office Details',
        style: { fontSize: 'base', textColor: '#64748b', alignment: 'center', paddingY: 'xs' },
        data: {
          bodyEn: 'Have an investigative lead, editorial inquiry, or correction? Reach out directly to our desk.',
          bodyDv: 'ޚަބަރެއް ޙިއްޞާކުރެއްވުމަށް ނުވަތަ އިތުރު މަޢުލޫމާތެއް ހޯއްދެވުމަށް މެއިލް ކުރައްވާ.',
        },
      },
      {
        id: 'blk-cnt-faq',
        type: 'accordion',
        label: 'Frequently Asked Questions',
        style: { backgroundColor: '#ffffff', rounded: 'xl', border: true, borderColor: '#e2e8f0', paddingY: 'md' },
        data: {
          accordionItems: [
            {
              id: 'faq-1',
              titleEn: 'How can whistleblowers securely submit documents?',
              titleDv: 'ސިއްރު މަޢުލޫމާތު ނިއުސްރޫމާ ޙިއްޞާކުރާނީ ކިހިނެއް؟',
              contentEn: 'You can reach our senior editors via PGP-encrypted mail at tips@ridhali.mv or Signal.',
              contentDv: 'ރައްކާތެރިކަމާއެކު tips@ridhali.mv މެއިލް މެދުވެރިކޮށް ލިޔުންތައް ފޮނުއްވޭނެއެވެ.',
            },
            {
              id: 'faq-2',
              titleEn: 'What are Ridhali’s fact-checking and revision standards?',
              titleDv: 'ރިދަލީގެ ޚަބަރުތަކުގެ ޞައްޙަކަން ކަށަވަރުކުރާ މިންގަނޑަކީ ކޮބައިތަ؟',
              contentEn: 'Every claim requires independent dual-source verification before publication. Any correction is clearly timestamped.',
              contentDv: 'ކޮންމެ ޚަބަރަކީވެސް މަދުވެގެން ދެ މަޞްދަރަކުން ޔަޤީންކޮށް، ރިވިޜަން ތާރީޚާއެކު ޝާއިޢުކުރެވޭ ޚަބަރެކެވެ.',
            },
          ],
        },
      },
    ],
  },
];

