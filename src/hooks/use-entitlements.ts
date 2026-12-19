'use client';

import { useToken } from '@/context/token-context';

export interface Entitlements {
  advancedPortions: boolean;
  advancedProfile: boolean;
  authorize: (token: string) => boolean;
}

/**
 * Single point of control for feature entitlements.
 * Wraps TokenProvider today so future server claims / paywall swap in one place.
 */
export function useEntitlements(): Entitlements {
  const { isAuthorized, authorize } = useToken();
  return {
    advancedPortions: isAuthorized,
    advancedProfile: isAuthorized,
    authorize,
  };
}
