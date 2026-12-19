'use client';

import { LanguageProvider } from '@/context/language-context';
import { ThemeProvider } from '@/context/theme-context';
import { TokenProvider } from '@/context/token-context';
import { useBackButton } from '@/hooks/use-back-button';
import { ReactNode } from 'react';

function NativeLifecycleBridge() {
  useBackButton();
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <TokenProvider>
          <NativeLifecycleBridge />
          {children}
        </TokenProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
