import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'InternZhaoJob · 实习岗位看板' };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
