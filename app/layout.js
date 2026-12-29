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

// Departure Mono, for the navigation. It is also the small type on the display of the
// computer. See fonts/departure-mono-OFL.txt for the license.
const retro = localFont({
  src: './fonts/departure-mono.woff2',
  weight: '400',
  variable: '--retro',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'Consolas', 'monospace'],
});

export const metadata = {
  title: 'Hamza — developer, Rabat',
  description:
    'Web and mobile products built end to end with Go, Next.js, Flutter and Supabase. Explore Hamza’s interactive 3D portfolio.',
};

// The scene reaches into the corners of a phone. The styles keep the text clear of a notch.
export const viewport = { themeColor: '#0d0603', viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={[display, text, retro].map((font) => font.variable).join(' ')}>
      <body>{children}</body>
    </html>
  );
}
