import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ridhali.mv';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'ރިދަލި އޮންލައިން މީޑިއާ | Ridhali Online Media',
    template: '%s | ރިދަލި އޮންލައިން މީޑިއާ',
  },
  description:
    'ދިވެހިރާއްޖޭގެ އެންމެ ފަހުގެ ޚަބަރާއި މަޢުލޫމާތު ގެނެސްދޭ މިނިވަން ޑިޖިޓަލް ނޫސް — Ridhali Online Media.',
  icons: {
    icon: '/ridhali-logo.png',
  },
  other: {
    google: 'notranslate',
  },
  alternates: {
    canonical: siteUrl,
  },
  openGraph: {
    title: 'ރިދަލި އޮންލައިން މީޑިއާ | Ridhali Online Media',
    description:
      'ދިވެހިރާއްޖޭގެ އެންމެ ފަހުގެ ޚަބަރާއި މަޢުލޫމާތު ގެނެސްދޭ މިނިވަން ޑިޖިޓަލް ނޫސް — Ridhali Online Media.',
    images: ['/ridhali-logo.png'],
    siteName: 'Ridhali',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="dv" dir="rtl" translate="no" className="notranslate" suppressHydrationWarning>
      <body translate="no" className="notranslate">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

