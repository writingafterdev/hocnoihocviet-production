import type { Metadata } from 'next';
import Script from 'next/script';
// The font ships with the app (Fontsource), so builds never download from Google. One font everywhere: Inter.
import '@fontsource-variable/inter';
import '@fontsource-variable/inter/standard-italic.css';
import './globals.css';
import { Toaster } from '@/components/ui/toast';
import { GrowBoxes } from '@/components/shell/GrowBoxes';
import { Analytics } from '@/features/shared/Analytics';
import { LoginOverlay } from '@/features/auth/LoginOverlay';

export const metadata: Metadata = {
  metadataBase: new URL('https://hocnoihocviet.com'),
  // The picture a shared link shows (Threads, Zalo, Facebook).
  openGraph: { siteName: 'Học Nói Học Viết', locale: 'vi_VN', type: 'website', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Học Nói Học Viết · Luyện viết IELTS bằng ý của chính bạn' }] },
  twitter: { card: 'summary_large_image' },
  title: 'hocnoihocviet',
  description: 'Luyện viết IELTS Task 2 theo mạch lập luận, chép sample và học từ vựng theo chủ đề.',
  // The H being placed by a hand, from the "Học Nói Học Viết" wordmark: SVG for browsers that take it, PNG for the rest.
  icons: {
    icon: [{ url: '/assets/brand/logo-mark.svg', type: 'image/svg+xml' }, { url: '/assets/brand/logo-mark-64.png', sizes: '64x64', type: 'image/png' }],
    apple: '/assets/brand/apple-touch-icon.png',
  },
};

/** Google Tag Manager container (a public id, not a secret). Loaded only on the live site, never on the dev server. */
const GTM_ID = 'GTM-N8BW6TW2';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        {process.env.NODE_ENV === 'production' && (
          <Script id="gtm" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}</Script>
        )}
        {process.env.NODE_ENV === 'production' && <Analytics />}
        {children}<GrowBoxes /><LoginOverlay /><Toaster position="bottom-right" />
      </body>
    </html>
  );
}
