import './globals.css';
import { CartProvider } from './CartContext';
import CartDrawer from './CartDrawer';
import Footer from './Footer';

import { SITE_URL } from '../lib/seo';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'PocketMountz | Fine art collectibles, sealed on Bitcoin', template: '%s | PocketMountz' },
  description: 'Fine art collectibles, sealed on Bitcoin.',
  openGraph: { type: 'website', siteName: 'PocketMountz', images: [{ url: '/og.png', width: 1200, height: 630, alt: 'PocketMountz' }] },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem('theme')==='light'){document.body.classList.add('lightmode');}}catch(e){}` }} />
        <CartProvider>
          {children}
          <Footer />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
