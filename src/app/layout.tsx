import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3636'),
  title: {
    default: 'Ridhali Online Media | ރިދަލި އޮންލައިން މީޑިއާ',
    template: '%s | Ridhali Online Media',
  },
  description:
    'Full-stack bilingual (English & Dhivehi) digital news publication, content management platform, and drag-and-drop visual page builder.',
  icons: {
    icon: '/ridhali-logo.png',
  },
  alternates: {
    canonical: 'http://localhost:3636',
    languages: {
      en: 'http://localhost:3636/?lang=en',
      dv: 'http://localhost:3636/?lang=dv',
      'x-default': 'http://localhost:3636',
    },
  },
  openGraph: {
    title: 'Ridhali Online Media | ރިދަލި އޮންލައިން މީޑިއާ',
    description:
      'Full-stack bilingual (English & Dhivehi) digital news publication, content management platform, and drag-and-drop visual page builder.',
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
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

