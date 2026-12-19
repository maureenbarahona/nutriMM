'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/**
 * Handles the hardware Android Back button when running inside Capacitor.
 * No-op on web browsers.
 */
export function useAndroidBackButton() {
  useEffect(() => {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;

    let removeListener: (() => Promise<void>) | undefined;
    App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back();
      } else {
        void App.exitApp();
      }
    }).then((handle) => {
      removeListener = () => handle.remove();
    });

    return () => {
      void removeListener?.();
    };
  }, []);
}
