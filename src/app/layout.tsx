import type { Metadata, Viewport } from "next";
import { EB_Garamond, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

/**
 * EB Garamond serves as the synchronized local + public webfont closest to
 * Agmena Pro (commercial Linotype serif unavailable on public CDNs).
 */
const agmenaFallback = EB_Garamond({
  variable: "--font-agmena",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "The Path Awakening",
    template: "%s | The Path Awakening",
  },
  description:
    "2D Pixel Dark Fantasy action RPG set in the village of Shivering Candle — Awaken your Pathway.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0c14",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${agmenaFallback.variable} ${geistMono.variable} dark min-h-dvh w-full overflow-x-hidden overflow-y-auto antialiased`}
    >
      <body className="flex min-h-dvh w-full flex-col overflow-x-hidden overflow-y-auto bg-background font-sans text-foreground selection:bg-primary/30 selection:text-foreground">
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
