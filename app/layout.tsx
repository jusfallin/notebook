import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/nunito-sans';
import '@fontsource/caveat/latin-500.css';
import './journal.css';
import './glass-motion.css';
export const metadata: Metadata = {
  title: 'DEKA · Our Little Universe',
  description: 'A diary for two, one page at a time.',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#191a37',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
