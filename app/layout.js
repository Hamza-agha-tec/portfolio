import localFont from 'next/font/local';
import './globals.css';

// Fraunces Bold with its softest corners. See fonts/fraunces-OFL.txt for the license.
const display = localFont({
  src: './fonts/fraunces-soft-bold.woff2',
  weight: '700',
  variable: '--display',
  adjustFontFallback: 'Times New Roman',
  fallback: ['Georgia', 'serif'],
});

// Geist Bold, for all other text. See fonts/geist-OFL.txt for the license.
const text = localFont({
  src: './fonts/geist-bold.woff2',
  weight: '700',
  variable: '--text',
  fallback: ['system-ui', 'Arial', 'sans-serif'],
});

export const metadata = {
  title: 'Hamza — developer, Rabat',
  description:
    'Web and mobile products built end to end with Go, Next.js, Flutter and Supabase. Explore Hamza’s interactive 3D portfolio.',
};

// The scene reaches into the corners of a phone. The styles keep the text clear of a notch.
export const viewport = { themeColor: '#05050d', viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={display.variable + ' ' + text.variable}>
      <body>{children}</body>
    </html>
  );
}
