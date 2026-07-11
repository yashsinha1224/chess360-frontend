import type { ReactNode } from 'react';
import './globals.css';
import './chess.css';
import { AuthBootstrap } from '@/features/chess/online/components/AuthBootstrap';

export const metadata = {
  title: 'Chess',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#2a2d24]">
        <AuthBootstrap />
        {children}
      </body>
    </html>
  );
}
