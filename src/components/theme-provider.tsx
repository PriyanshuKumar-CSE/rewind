"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Light, dark or the device's setting; stored per browser. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
