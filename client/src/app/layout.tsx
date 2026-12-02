import type { Metadata } from 'next';
import { Darker_Grotesque } from 'next/font/google';
import '@/styles/theme.css';

const darkerGrotesque = Darker_Grotesque({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-darker-grotesque',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Loki's Skillset",
  description: 'Visual skill tree and knowledge network',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={darkerGrotesque.variable}>
      <body className="bg-canvas text-text-1 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
