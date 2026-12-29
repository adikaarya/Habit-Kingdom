import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Silkscreen } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const silkscreen = Silkscreen({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-silkscreen',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kerajaan Habit — Pelacak Kebiasaan Pixel Art Nusantara',
  description:
    'Jadilah Raja di kerajaan Nusantara pixel art yang hidup. Bangun kebiasaan baik bersama 4 penasihat Dewan Kerajaan.',
  applicationName: 'Kerajaan Habit',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Kerajaan Habit',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#5C3A21',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${silkscreen.variable}`}
    >
      <body className="antialiased selection:bg-amber-200 selection:text-amber-950">
        {children}
      </body>
    </html>
  );
}
