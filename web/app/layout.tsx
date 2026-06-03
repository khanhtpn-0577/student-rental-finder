import type { Metadata } from 'next';
import './globals.css';
import Providers from './providers';
import NotificationCenter from '@/components/NotificationCenter';

export const metadata: Metadata = {
  title: 'Student Rental Finder',
  description: 'Nền tảng tìm phòng trọ dành cho sinh viên',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">
        <Providers>
          {children}
          <NotificationCenter />
        </Providers>
      </body>
    </html>
  );
}
