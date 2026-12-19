'use client';

import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

export function isNativeMobile(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

/**
 * Captures a food photo via @capacitor/camera on native platforms (max 1024px, quality 75).
 * Returns null on web or if the user cancels so the caller falls back to <input type="file">.
 */
export async function captureNativeFoodPhoto(): Promise<string | null> {
  if (!isNativeMobile()) return null;

  try {
    const photo = await Camera.getPhoto({
      quality: 75,
      width: 1024,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Prompt,
    });
    return photo.dataUrl ?? null;
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('cancel')) return null;
    throw error;
  }
}
