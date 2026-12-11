import React, { useEffect, useState } from 'react';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationAudience,
  type NotificationPreference,
} from '../api';
import { defaultNotificationLabels, type NotificationLabels } from './labels';

type Channel = 'email' | 'push';

/** Email / push toggles per category. In-app notifications are always on and are not listed. */
export const NotificationPreferences: React.FC<{
  audience: NotificationAudience;
  labels?: NotificationLabels;
  /** Hide the push column where the audience has no mobile app (staff). */
  channels?: Channel[];
}> = ({ audience, labels = defaultNotificationLabels, channels = ['email', 'push'] }) => {
  const [preferences, setPreferences] = useState<NotificationPreference[] | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    let active = true;
    getNotificationPreferences(audience)
      .then((rows) => active && setPreferences(rows))
      .catch(() => active && setStatus('error'));
    return () => {
      active = false;
    };
  }, [audience]);

  const toggle = async (preference: NotificationPreference, channel: Channel) => {
    const enabled = !preference[channel];
    setStatus('saving');
    setPreferences(
      (rows) =>
        rows?.map((row) => (row.category === preference.category ? { ...row, [channel]: enabled } : row)) ??
        rows,
    );
    try {
      setPreferences(
        await updateNotificationPreferences(audience, [{ category: preference.category, channel, enabled }]),
      );
      setStatus('saved');
    } catch {
      setPreferences(
        (rows) =>
          rows?.map((row) =>
            row.category === preference.category ? { ...row, [channel]: !enabled } : row,
          ) ?? rows,
      );
      setStatus('error');
    }
  };

  const channelLabel = (channel: Channel) => (channel === 'email' ? labels.channelEmail : labels.channelPush);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-[#14283b] sm:p-6">
      <h2 className="font-semibold text-[#102A43] dark:text-white">{labels.preferencesTitle}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{labels.preferencesHint}</p>
      {preferences === null && status !== 'error' && (
        <div className="mt-4 h-24 animate-pulse rounded bg-slate-100 dark:bg-slate-700" />
      )}
      {preferences && (
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th scope="col" className="py-2 font-semibold">
                <span className="sr-only">{labels.title}</span>
              </th>
              {channels.map((channel) => (
                <th key={channel} scope="col" className="w-20 py-2 text-center font-semibold">
                  {channelLabel(channel)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {preferences.map((preference) => (
              <tr key={preference.category}>
                <th scope="row" className="py-3 pr-3 text-left font-medium text-slate-700 dark:text-slate-200">
                  {labels.categories[preference.category]}
                  {preference.locked && (
                    <span className="ml-2 rounded-sm bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                      {labels.alwaysOn}
                    </span>
                  )}
                </th>
                {channels.map((channel) => (
                  <td key={channel} className="py-3 text-center">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#102A43] dark:accent-[#D4A853]"
                      checked={preference[channel]}
                      disabled={preference.locked || status === 'saving'}
                      onChange={() => void toggle(preference, channel)}
                      aria-label={`${labels.categories[preference.category]}: ${channelLabel(channel)}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p aria-live="polite" className="mt-3 min-h-5 text-xs">
        {status === 'saved' && <span className="text-emerald-700">{labels.preferencesSaved}</span>}
        {status === 'error' && <span className="text-red-700">{labels.preferencesError}</span>}
      </p>
    </section>
  );
};
