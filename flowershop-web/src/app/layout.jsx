import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import { SITE } from "@/constants/site";
import ChatAlerts from "@/features/chat/chat-alerts";
import ChatBubble from "@/features/chat/chat-bubble";
import PageLoader from "@/components/layouts/page-loader";
import SessionRouteBoundary from "@/features/auth/session-route-boundary";
import AuthProvider from "@/providers/auth-provider";
import QueryProvider from "@/providers/query-provider";
import ToastProvider from "@/providers/toast-provider";
import "./globals.css";

// Georgia lacks stacked Vietnamese diacritics (ầ, ồ, ấ). Self-hosted at build time by Next.js.
const displayFont = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-playfair",
});

const textFont = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-be-vietnam",
});

export const metadata = {
  title: {
    default: SITE.name,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  // Next.js fills the Open Graph title and description from each page.
  openGraph: { type: "website", siteName: SITE.name, locale: "vi_VN" },
};

export default function RootLayout({ children }) {
  return (
    <html lang={SITE.locale} className={`${displayFont.variable} ${textFont.variable}`}>
      <body>
        <QueryProvider>
          <AuthProvider>
            <PageLoader />
            <SessionRouteBoundary>{children}</SessionRouteBoundary>
            <ChatAlerts />
            <ChatBubble />
          </AuthProvider>
          <ToastProvider />
        </QueryProvider>
      </body>
    </html>
  );
}
