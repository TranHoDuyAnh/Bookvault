import type { Metadata, Viewport } from "next";
import { AppToaster } from "@/components/ui/AppToaster";
import { Be_Vietnam_Pro } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeProvider } from "@/contexts/ThemeContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "HomeBase — Trung Tâm Cuộc Sống",
  description: "Ứng dụng quản lý cuộc sống toàn diện: sách, giải trí, ngày quan trọng và nhiều hơn nữa.",
  keywords: ["life management", "homebase", "quản lý cuộc sống", "personal os", "home manager"],
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HomeBase",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6fa" },
    { media: "(prefers-color-scheme: dark)", color: "#10141c" },
  ],
};

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const themeScript = `
  (function() {
    try {
      var saved = localStorage.getItem('homebase-theme');
      var isDark = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch(e) {}
  })();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`h-full antialiased ${beVietnamPro.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <QueryProvider>
          <ThemeProvider>
            {children}
            <AppToaster />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
