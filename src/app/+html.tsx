import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
import type { PropsWithChildren } from "react";

import brand from "@/constants/brand.json";

export default function Document({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>{brand.name}</title>
        <meta name="theme-color" content="#14291E" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={brand.name} />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/icons/launcher-180.png"
        />
        <link rel="manifest" href="/manifest.webmanifest" />
        <ScrollViewStyleReset />
        <style>{`
          html, body { background: #14291E; overscroll-behavior: none }
          #root { height: 100dvh; box-sizing: border-box;
            padding-inline: env(safe-area-inset-left) env(safe-area-inset-right) }
          /* With a translucent status bar, iOS can exclude its height from
             Expo's 100% layout. Fill the installed app's full viewport. */
          @media (display-mode: standalone) {
            html, body, #root { height: 100vh }
          }
          input, textarea { font-size: max(16px, 1em) }
        `}</style>
        {headNodes}
        {!__DEV__ && <script defer src="/install.js" />}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
