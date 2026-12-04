import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono, Pixelify_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cinzelAncient = Cinzel({
  variable: "--font-ancient",
  subsets: ["latin"],
  weight: ["600", "700", "900"],
});

const pixelifySans = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "The Path Awakening",
    template: "%s | The Path Awakening",
  },
  description:
    "Web game nhập vai hành động 2D Pixel Dark Fantasy tại làng Shivering Candle — Thức tỉnh Pathway của bạn.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${cinzelAncient.variable} ${pixelifySans.variable} dark h-dvh w-screen overflow-hidden antialiased`}
    >
      <body className="flex h-dvh w-screen flex-col overflow-hidden bg-background text-foreground selection:bg-primary/30 selection:text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
