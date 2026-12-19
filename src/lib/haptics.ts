/**
 * Lightweight haptic feedback wrapper.
 * Intentionally a safe no-op on web browsers; single plug-in point to connect
 * `@capacitor/haptics` when native feedback is enabled in Android/iOS builds.
 */
export type HapticKind = 'light' | 'success';

export function haptic(_kind: HapticKind = 'light'): void {
  void _kind;
  // No-op on web. Future native bridge: Capacitor Haptics.impact / notification.
}
