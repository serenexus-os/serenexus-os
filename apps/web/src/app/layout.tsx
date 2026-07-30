import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SereneXus OS',
  description:
    'Open-source virtual tabletop platform — event-sourced, rule-agnostic, community-extensible.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
