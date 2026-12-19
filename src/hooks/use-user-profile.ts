'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computePersonalizedPlan,
  loadUserProfile,
  saveUserProfile,
  type PersonalizedPlan,
  type UserProfile,
} from '@/lib/profile';
import { DEFAULT_DAILY_GOALS, type DailyGoals } from '@/lib/score';
import { useLanguage } from '@/context/language-context';

export interface UseUserProfileResult {
  profile: UserProfile | null;
  plan: PersonalizedPlan | null;
  dailyGoals: DailyGoals;
  isLoaded: boolean;
  updateProfile: (next: UserProfile) => void;
  refreshProfile: () => void;
}

export function useUserProfile(): UseUserProfileResult {
  const { locale } = useLanguage();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshProfile = useCallback(() => {
    setProfile(loadUserProfile());
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const updateProfile = useCallback((next: UserProfile) => {
    saveUserProfile(next);
    setProfile(next);
  }, []);

  const plan = useMemo<PersonalizedPlan | null>(() => {
    if (!profile) return null;
    return computePersonalizedPlan(profile, locale === 'en' ? 'en' : 'es');
  }, [profile, locale]);

  const dailyGoals = useMemo<DailyGoals>(
    () => (plan ? plan.dailyGoals : DEFAULT_DAILY_GOALS),
    [plan]
  );

  return {
    profile,
    plan,
    dailyGoals,
    isLoaded,
    updateProfile,
    refreshProfile,
  };
}
