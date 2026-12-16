/**
 * Renders notification text from the shared/locales `notifications` namespace.
 * One source of text for every channel: the feed and push use {title, body}; email wraps the same
 * text in a branded layout. Only simple `{param}` placeholders are supported (no ICU plural/select);
 * values for keys in LABEL_PARAMS are themselves translated through notifications.labels.*.
 */
import { catalogValue, isUiLocale } from '../i18n.mjs';

const LABEL_PARAMS = new Set(['decision', 'kind']);
const TIME_ZONE = 'Africa/Addis_Ababa';

const intlLocale = (locale) => (locale === 'am' ? 'am-ET' : 'en-US');

export function normalizeLocale(locale) {
  return isUiLocale(locale) ? locale : 'en';
}

export function formatDate(value, locale) {
  const time = value instanceof Date ? value.getTime() : Date.parse(String(value ?? ''));
  if (!Number.isFinite(time)) return '';
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(new Date(time));
}

export function formatAmount(amount, currency, locale) {
  const value = Number(amount);
  if (amount === null || amount === undefined || amount === '' || !Number.isFinite(value)) return '';
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      style: 'currency',
      currency: currency || 'ETB',
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency || ''}`.trim();
  }
}

/** Turns raw event data into display strings for `locale`. */
export function displayParams(data, locale) {
  const out = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (value === null || value === undefined) continue;
    if (key === 'date') out.date = formatDate(value, locale);
    else if (key === 'amount') out.amount = formatAmount(value, data.currency, locale);
    else if (LABEL_PARAMS.has(key))
      out[key] = catalogValue(locale, `notifications.labels.${value}`) ?? String(value);
    else out[key] = String(value);
  }
  return out;
}

export function interpolate(template, params) {
  return String(template ?? '')
    .replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );

/** Feed / push text for an event in `locale`. */
export function renderText(eventDef, data, locale) {
  const params = displayParams(data, locale);
  const base = `notifications.events.${eventDef.key}`;
  return {
    title: interpolate(catalogValue(locale, `${base}.title`) ?? eventDef.key, params),
    body: interpolate(catalogValue(locale, `${base}.body`) ?? '', params),
  };
}

/** Email subject + plain text + HTML around the same title/body. `actionUrl` must be absolute or null. */
export function renderEmail({ title, body, name, actionUrl, locale, showPreferencesHint }) {
  const t = (key) => catalogValue(locale, `notifications.email.${key}`) ?? '';
  const greeting = name ? interpolate(t('greeting'), { name }) : t('greetingNoName');
  const brand = catalogValue(locale, 'common.brand') ?? 'Meraki Services';
  const lines = [greeting, '', body];
  if (actionUrl) lines.push('', `${t('cta')}: ${actionUrl}`);
  lines.push('', '—', brand, t('footer'));
  if (showPreferencesHint) lines.push(t('preferencesHint'));

  const button = actionUrl
    ? `<tr><td style="padding:8px 0 24px"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#142B4A;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">${escapeHtml(t('cta'))}</a></td></tr>`
    : '';
  const html = `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f5f3ee;font-family:'Segoe UI',Roboto,'Noto Sans Ethiopic',Arial,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3ee;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#142B4A;padding:18px 28px;font-size:16px;font-weight:800;letter-spacing:.4px;color:#ffffff">MERAKI <span style="color:#d4a853">HOMES</span></td></tr>
<tr><td style="padding:28px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font-size:20px;font-weight:700;color:#142B4A;padding-bottom:16px">${escapeHtml(title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:8px">${escapeHtml(greeting)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:20px">${escapeHtml(body)}</td></tr>
${button}
</table></td></tr>
<tr><td style="padding:18px 28px 24px;border-top:1px solid #eee;font-size:12px;line-height:1.5;color:#6b7280">${escapeHtml(t('footer'))}${showPreferencesHint ? `<br>${escapeHtml(t('preferencesHint'))}` : ''}</td></tr>
</table></td></tr></table></body></html>`;

  return { subject: title, text: lines.join('\n'), html };
}
