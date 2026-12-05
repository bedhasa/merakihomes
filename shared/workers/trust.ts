// The public trust payload clients see for a worker. Mirrors backend/worker-trust.mjs toPublicTrust().
// Never carries private data: only a display name ("Tigist A.") and verification badges.
export type WorkerLanguage = 'am' | 'om' | 'ti' | 'en';

export type TrustBadges = {
  faydaVerified: boolean;
  policeClearance: boolean;
  guarantor: boolean;
  medical: boolean;
};

export type PublicTrust = {
  name: string;
  bio: string;
  yearsExperience: number | null;
  languages: WorkerLanguage[];
  languagesOther: string;
  liveArrangement: 'live_in' | 'live_out' | 'either' | null;
  workSchedule: 'full_time' | 'part_time' | 'either' | null;
  badges: TrustBadges;
  jobsCompleted: number;
  /** ISO timestamp the worker joined Meraki. */
  memberSince: string;
};
