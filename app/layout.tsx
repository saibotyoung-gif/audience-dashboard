import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Audience Dashboard | Industry Slice',
  description: 'Weekly subscriber metrics across all Industry Slice newsletters',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
