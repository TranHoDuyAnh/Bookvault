import type { Metadata, Viewport } from "next";
import { AppToaster } from "@/components/ui/AppToaster";
import { Be_Vietnam_Pro } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { themeBootstrap } from "@/lib/appearance";
import { APP_NAME } from "@/config/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  applicationName: APP_NAME,
  description: "Ứng dụng quản lý cuộc sống toàn diện: sách, giải trí, ngày quan trọng và nhiều hơn nữa.",
  keywords: ["life management", "HomeBase", "quản lý cuộc sống", "personal os", "home manager"],
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`h-full antialiased ${beVietnamPro.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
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
