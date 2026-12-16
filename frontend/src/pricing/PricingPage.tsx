import React, { useState } from 'react';
import { ArrowRight, Check, Info, Sparkles } from 'lucide-react';
import {
  elderCareAddon,
  formatEtb,
  homeSizes,
  onDemandGroups,
  premiumPlans,
  subscriptionPlans,
  subscriptionRules,
  type HomeSize,
  type PriceValue,
} from './catalog';

type Props = { onBookService: (serviceId: string, requestDetails: string) => void };

const startingPriceNote = 'Starting price only. Final quote depends on the home and requested scope and is confirmed with you before work begins.';

function requestNote(title: string, details: string) {
  return `Pricing selection: ${title}. ${details}. ${startingPriceNote}`;
}

function Price({ value, suffix = '' }: { value: PriceValue; suffix?: string }) {
  return <>{formatEtb(value)}{suffix}</>;
}

export const PricingPage: React.FC<Props> = ({ onBookService }) => {
  const [homeSize, setHomeSize] = useState<HomeSize>('one-bedroom');
  const selectedHome = homeSizes.find((item) => item.id === homeSize)?.label || '1 bedroom';

  return (
    <div className="bg-[#FAFAF8] text-[#102A43]">
      <section className="bg-[#102A43] px-5 py-14 text-white sm:py-20 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-[#D4A853]">Meraki Services · Pricing</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">Care that fits your home and your routine.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
            Choose a one-time service or a recurring plan. Prices are shown in Ethiopian Birr and confirmed with you after we review the request.
          </p>
          <a href="#subscriptions" className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#D4A853] px-5 text-sm font-bold text-[#102A43] transition hover:bg-[#e1bb70]">
            Explore monthly plans <ArrowRight size={16} />
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:py-16 lg:px-8" aria-labelledby="ondemand-title">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8C6A2F]">Book as needed</p>
          <h2 id="ondemand-title" className="mt-2 text-2xl font-bold sm:text-3xl">On-demand services</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">Starting prices vary with home size and service scope. Choose a service to send a request for review.</p>
          </div>
          <label className="block w-full max-w-xs text-sm font-semibold">
            Home size for your request
            <select value={homeSize} onChange={(event) => setHomeSize(event.target.value as HomeSize)} className="mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[#102A43] shadow-sm focus:border-[#D4A853] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30">
              {homeSizes.map((size) => <option key={size.id} value={size.id}>{size.label}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {onDemandGroups.map((group) => (
            <section key={group.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(16,42,67,.06)]">
              <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                <h3 className="text-lg font-bold">{group.title}</h3>
              </div>
              {group.type === 'table' ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="bg-[#F3F5F7] text-xs uppercase tracking-wide text-slate-600">
                      <tr>{group.headers.map((header) => <th key={header} className="px-4 py-3 font-semibold">{header}</th>)}<th className="px-4 py-3"> </th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {group.rows.map((row) => (
                        <tr key={row.service}>
                          <th scope="row" className="whitespace-nowrap px-4 py-4 font-semibold">{row.service}</th>
                          {row.prices.map((price, index) => <td key={index} className="whitespace-nowrap px-4 py-4 text-slate-600">{formatEtb(price)}</td>)}
                          <td className="px-4 py-4"><button type="button" onClick={() => onBookService(row.serviceId, requestNote(row.service, `${selectedHome}, starting price ${formatEtb(row.prices[homeSizes.findIndex((size) => size.id === homeSize)] || row.prices[0])}`))} className="whitespace-nowrap text-sm font-bold text-[#8C6A2F] underline decoration-[#D4A853] underline-offset-4">Request</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 px-5 sm:px-6">
                  {group.rows.map((row) => (
                    <div key={row.service} className="flex items-center justify-between gap-4 py-4">
                      <div><p className="font-semibold">{row.service}</p><p className="mt-1 text-xs text-slate-500">{row.unit}</p></div>
                      <div className="text-right"><p className="whitespace-nowrap text-sm font-bold">From <Price value={row.price} /></p><button type="button" onClick={() => onBookService(row.serviceId, requestNote(row.service, `${formatEtb(row.price)} ${row.unit}`))} className="mt-1 text-sm font-bold text-[#8C6A2F] underline decoration-[#D4A853] underline-offset-4">Request</button></div>
                    </div>
                  ))}
                  {'note' in group && group.note ? <p className="pb-4 text-xs leading-5 text-slate-500">{group.note}</p> : null}
                </div>
              )}
            </section>
          ))}
        </div>
        <p className="mt-5 inline-flex items-start gap-2 text-xs leading-5 text-slate-500"><Info size={15} className="mt-0.5 shrink-0 text-[#8C6A2F]" />Handyman parts and materials are charged separately where applicable. Every price is an estimate until the requested scope is confirmed.</p>
      </section>

      <section id="subscriptions" className="scroll-mt-20 bg-white px-5 py-12 sm:py-16 lg:px-8" aria-labelledby="subscriptions-title">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8C6A2F]">A little more breathing room</p>
              <h2 id="subscriptions-title" className="mt-2 text-2xl font-bold sm:text-3xl">Monthly cleaning plans</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">All subscriptions use a 4-week billing cycle. Select your home size to see the monthly price.</p>
            </div>
            <label className="block w-full max-w-xs text-sm font-semibold">
              Home size
              <select value={homeSize} onChange={(event) => setHomeSize(event.target.value as HomeSize)} className="mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[#102A43] shadow-sm focus:border-[#D4A853] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30">
                {homeSizes.map((size) => <option key={size.id} value={size.id}>{size.label}</option>)}
              </select>
            </label>
          </div>

          <div className="mt-10 grid items-stretch gap-5 lg:grid-cols-3">
            {subscriptionPlans.map((plan) => {
              const monthlyPrice = plan.prices[homeSize];
              const highlighted = plan.popular;
              return (
                <article key={plan.id} className={`relative flex flex-col rounded-3xl border p-6 shadow-[0_16px_40px_rgba(16,42,67,.08)] sm:p-7 ${highlighted ? 'border-[#D4A853] bg-[#102A43] text-white lg:-my-3 lg:py-10' : 'border-slate-200 bg-white'}`}>
                  {highlighted ? <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-[#D4A853] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[#102A43]"><Sparkles size={14} /> Most popular</span> : null}
                  <div className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[.12em] ${highlighted ? 'bg-white/10 text-white/80' : 'bg-[#F4E9D2] text-[#8C6A2F]'}`}>{plan.frequency}</div>
                  <h3 className="mt-5 text-2xl font-bold">{plan.name}</h3>
                  <p className={`mt-2 text-sm ${highlighted ? 'text-white/70' : 'text-slate-600'}`}>{plan.visits} · {plan.discount}</p>
                  <div className="mt-6 border-b border-current/10 pb-6">
                    <p className={`text-xs font-semibold uppercase tracking-wide ${highlighted ? 'text-white/65' : 'text-slate-500'}`}>Monthly price · {selectedHome}</p>
                    <p className="mt-2 text-3xl font-extrabold tracking-tight">{formatEtb(monthlyPrice)}<span className={`ml-1 text-sm font-medium ${highlighted ? 'text-white/70' : 'text-slate-500'}`}>/ 4 weeks</span></p>
                  </div>
                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    {plan.benefits.map((benefit) => <li key={benefit} className="flex gap-2.5"><Check size={17} className={`mt-0.5 shrink-0 ${highlighted ? 'text-[#D4A853]' : 'text-[#8C6A2F]'}`} /><span>{benefit}</span></li>)}
                    <li className={`flex gap-2.5 pt-1 text-xs ${highlighted ? 'text-white/65' : 'text-slate-500'}`}><Info size={15} className="mt-0.5 shrink-0" /><span>{plan.minimum}</span></li>
                  </ul>
                  <button type="button" onClick={() => onBookService('premium_home_cleaning', requestNote(`${plan.name} subscription`, `${selectedHome}, ${plan.frequency}, ${plan.visits}, ${formatEtb(monthlyPrice)} per 4-week billing cycle`))} className={`mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${highlighted ? 'bg-[#D4A853] text-[#102A43] hover:bg-[#e1bb70]' : 'bg-[#102A43] text-white hover:bg-[#173b5b]'}`}>
                    Request this plan <ArrowRight size={16} />
                  </button>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">Plan requests are reviewed by our team. Your subscription and schedule start only after confirmation.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:py-16 lg:px-8" aria-labelledby="premium-title">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8C6A2F]">More support, made personal</p>
          <h2 id="premium-title" className="mt-2 text-2xl font-bold sm:text-3xl">Premium household plans</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">Expanded services for households that want a more complete level of care.</p>
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {premiumPlans.map((plan) => {
            const price = plan.prices[homeSize] as PriceValue;
            const villaStartingAt = 'villaStartingAt' in plan ? plan.villaStartingAt : undefined;
            const displayedPrice = price === null && villaStartingAt ? `Custom quote · from ${formatEtb(villaStartingAt)}` : formatEtb(price);
            return (
              <article key={plan.id} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_12px_36px_rgba(16,42,67,.06)] sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><span className="inline-flex rounded-full bg-[#F4E9D2] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#8C6A2F]">Premium</span><h3 className="mt-4 text-xl font-bold">{plan.name}</h3></div>
                  <div className="text-right"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{selectedHome} · monthly</p><p className="mt-1 text-lg font-extrabold">{displayedPrice}</p></div>
                </div>
                <ul className="mt-6 grid flex-1 gap-3 sm:grid-cols-2">
                  {plan.benefits.map((benefit) => <li key={benefit} className="flex gap-2 text-sm text-slate-700"><Check size={16} className="mt-0.5 shrink-0 text-[#8C6A2F]" />{benefit}</li>)}
                </ul>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <span className="text-xs text-slate-500">{plan.minimum} · quote confirmed after review</span>
                  <button type="button" onClick={() => onBookService('premium_home_cleaning', requestNote(plan.name, `${selectedHome}, ${displayedPrice} monthly`))} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#102A43]/20 px-4 text-sm font-bold text-[#102A43] transition hover:border-[#D4A853] hover:bg-[#FAFAF8]">Request plan <ArrowRight size={15} /></button>
                </div>
              </article>
            );
          })}
        </div>

        <article className="mt-5 rounded-3xl border border-[#D4A853]/50 bg-[#F4E9D2]/40 p-6 sm:p-8">
          <div className="grid gap-7 lg:grid-cols-[1fr_1.4fr_auto] lg:items-center">
            <div><p className="text-xs font-bold uppercase tracking-wide text-[#8C6A2F]">Optional add-on</p><h3 className="mt-2 text-xl font-bold">{elderCareAddon.name}</h3><p className="mt-2 text-sm text-slate-600">{elderCareAddon.visitLength}</p></div>
            <div><ul className="space-y-2 text-sm text-slate-700">{elderCareAddon.benefits.map((benefit) => <li key={benefit} className="flex gap-2"><Check size={16} className="shrink-0 text-[#8C6A2F]" />{benefit}</li>)}</ul></div>
            <div className="flex flex-wrap gap-2 lg:flex-col">{elderCareAddon.frequencies.map((option) => <button key={option.visits} type="button" onClick={() => onBookService('elder_companion', requestNote(elderCareAddon.name, `${option.visits}, ${formatEtb(option.monthlyPrice)} per month, ${elderCareAddon.visitLength}`))} className="min-h-11 rounded-lg bg-[#102A43] px-4 text-sm font-bold text-white transition hover:bg-[#173b5b]">{option.visits} · {formatEtb(option.monthlyPrice)}</button>)}</div>
          </div>
        </article>
      </section>

      <section className="bg-[#102A43] px-5 py-12 text-white sm:py-14 lg:px-8" aria-labelledby="subscription-rules-title">
        <div className="mx-auto max-w-7xl">
          <h2 id="subscription-rules-title" className="text-xl font-bold sm:text-2xl">Subscription terms</h2>
          <ul className="mt-5 grid gap-3 text-sm leading-6 text-white/75 sm:grid-cols-2">
            {subscriptionRules.map((rule) => <li key={rule} className="flex gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-[#D4A853]" />{rule}</li>)}
          </ul>
          <p className="mt-6 border-t border-white/15 pt-5 text-xs leading-5 text-white/55">Prices are indicative. Final scope and amount are agreed with you before an appointment or subscription is confirmed.</p>
        </div>
      </section>
    </div>
  );
};
