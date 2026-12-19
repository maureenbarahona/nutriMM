'use client';

import { LanguageProvider } from '@/context/language-context';
import { TokenProvider } from '@/context/token-context';
import { useAndroidBackButton } from '@/hooks/use-android-back-button';
import { ReactNode } from 'react';

function NativeLifecycleBridge() {
  useAndroidBackButton();
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <TokenProvider>
        <NativeLifecycleBridge />
        {children}
      </TokenProvider>
    </LanguageProvider>
  );
}
