import React, { useEffect, useState } from 'react';
import { BadgeCheck, HeartPulse, ShieldCheck, Star, UserCheck } from 'lucide-react';
import type { PublicTrust, TrustBadges, WorkerLanguage } from './trust';

// Plain React with no i18n dependency: the admin (Vite) and the website (Next.js) both render it,
// so every string arrives through `labels`.
export type TrustCardLabels = {
  faydaVerified: string;
  policeClearance: string;
  guarantor: string;
  medical: string;
  yearsExperience: (years: number) => string;
  languages: Record<WorkerLanguage, string>;
  noReviews: string;
  rating: (rating: number, reviewCount: number) => string;
  jobsCompleted: (count: number) => string;
  memberSince: (date: string) => string;
  /** Optional: shown in the full card only when provided. */
  liveArrangement?: Record<'live_in' | 'live_out' | 'either', string>;
  workSchedule?: Record<'full_time' | 'part_time' | 'either', string>;
};

export type TrustCardWorker = {
  name: string;
  photoUrl: string | null;
  rating: number | null;
  reviewCount: number;
} & Partial<PublicTrust>;

export type WorkerTrustCardProps = {
  worker: TrustCardWorker;
  labels: TrustCardLabels;
  /** `compact` is the booking-card size; `full` adds bio, arrangement, jobs and member since. */
  size?: 'compact' | 'full';
  /** Slot for a button or link, such as "Choose this professional". */
  action?: React.ReactNode;
};

const BADGES: Array<{ key: keyof TrustBadges; icon: React.ElementType }> = [
  { key: 'faydaVerified', icon: BadgeCheck },
  { key: 'policeClearance', icon: ShieldCheck },
  { key: 'guarantor', icon: UserCheck },
  { key: 'medical', icon: HeartPulse },
];

function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => [...part][0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}

const Avatar: React.FC<{ name: string; photoUrl: string | null; large: boolean }> = ({
  name,
  photoUrl,
  large,
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photoUrl]);
  const size = large ? 'h-20 w-20 text-xl' : 'h-14 w-14 text-base';
  if (photoUrl && !failed)
    return (
      <img
        src={photoUrl}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${size} shrink-0 rounded-full border border-slate-200 object-cover`}
      />
    );
  return (
    <span
      role="img"
      aria-label={name}
      className={`${size} flex shrink-0 items-center justify-center rounded-full bg-[#102A43] font-semibold text-[#D4A853]`}
    >
      {initialsOf(name)}
    </span>
  );
};

export const WorkerTrustCard: React.FC<WorkerTrustCardProps> = ({
  worker,
  labels,
  size = 'compact',
  action,
}) => {
  const full = size === 'full';
  const badges = worker.badges;
  const shownBadges = BADGES.filter(({ key }) => badges?.[key] === true);
  const languageNames = [
    ...(worker.languages ?? []).map((code) => labels.languages[code]).filter(Boolean),
    ...(worker.languagesOther ? [worker.languagesOther] : []),
  ];
  const facts = [
    typeof worker.yearsExperience === 'number' ? labels.yearsExperience(worker.yearsExperience) : '',
    languageNames.join(', '),
  ].filter(Boolean);
  const arrangement = full
    ? [
        worker.liveArrangement && labels.liveArrangement?.[worker.liveArrangement],
        worker.workSchedule && labels.workSchedule?.[worker.workSchedule],
      ].filter((text): text is string => Boolean(text))
    : [];
  const memberSince = full && worker.memberSince ? labels.memberSince(worker.memberSince) : '';
  const jobs = full && (worker.jobsCompleted ?? 0) > 0 ? labels.jobsCompleted(worker.jobsCompleted ?? 0) : '';
  const history = [jobs, memberSince].filter(Boolean);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 text-[#102A43]">
      <div className="flex items-start gap-3">
        <Avatar name={worker.name} photoUrl={worker.photoUrl} large={full} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[#102A43]">{worker.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
            <Star
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${worker.rating === null ? 'text-slate-300' : 'fill-[#D4A853] text-[#D4A853]'}`}
            />
            <span>
              {worker.rating === null
                ? labels.noReviews
                : labels.rating(worker.rating, worker.reviewCount)}
            </span>
          </p>
          {facts.length > 0 && <p className="mt-1 text-xs text-slate-600">{facts.join(' · ')}</p>}
        </div>
      </div>

      {shownBadges.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {shownBadges.map(({ key, icon: Icon }) => (
            <li
              key={key}
              className="inline-flex items-center gap-1 rounded-full border border-[#D4A853]/50 bg-[#D4A853]/10 px-2 py-0.5 text-xs font-medium text-[#8C6A2F]"
            >
              <Icon aria-hidden="true" className="h-3.5 w-3.5" />
              {labels[key]}
            </li>
          ))}
        </ul>
      )}

      {full && worker.bio && <p className="mt-3 text-sm leading-6 text-slate-700">{worker.bio}</p>}
      {arrangement.length > 0 && <p className="mt-2 text-xs text-slate-600">{arrangement.join(' · ')}</p>}
      {history.length > 0 && <p className="mt-1 text-xs text-slate-500">{history.join(' · ')}</p>}

      {action && <div className="mt-3">{action}</div>}
    </article>
  );
};

export default WorkerTrustCard;
