import { SITE } from "@/constants/site";
import QueryProvider from "@/providers/query-provider";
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
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
