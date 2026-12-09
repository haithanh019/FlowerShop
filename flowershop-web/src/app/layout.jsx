import { SITE } from "@/constants/site";
import SessionRouteBoundary from "@/features/auth/session-route-boundary";
import AuthProvider from "@/providers/auth-provider";
import QueryProvider from "@/providers/query-provider";
import ToastProvider from "@/providers/toast-provider";
import "./globals.css";

export const metadata = {
  title: {
    default: SITE.name,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
};

export default function RootLayout({ children }) {
  return (
    <html lang={SITE.locale}>
      <body>
        <QueryProvider>
          <AuthProvider>
            <SessionRouteBoundary>{children}</SessionRouteBoundary>
          </AuthProvider>
          <ToastProvider />
        </QueryProvider>
      </body>
    </html>
  );
}
