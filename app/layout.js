import './globals.css';

export const metadata = {
  title: "Hamza — developer, Rabat",
  description:
    'Web and mobile products built end to end with Go, Next.js, Flutter and Supabase. Explore Hamza’s interactive 3D portfolio.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
