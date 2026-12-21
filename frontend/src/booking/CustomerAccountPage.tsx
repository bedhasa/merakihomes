import React,{useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LayoutDashboard,
  Mail,
  MapPin,
  MapPinned,
  Pencil,
  Phone,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserRound,
} from 'lucide-react';
import { ApiError, CustomerAccount, CustomerAddress, CustomerAddressInput, CustomerBookingDetail, CustomerPriceProposal, CustomerReceipt, createCustomerAddress, deleteCustomerAddress, getCustomerAddresses, decideCustomerApproval, getCustomerAccount, getCustomerBookingDetail, getCustomerBookings, getCustomerPriceProposals, getCustomerReceipt, getCustomerReceiptPdfUrl, initializeChapaPayment, loginCustomer, loginCustomerWithGoogle, logoutCustomer, registerCustomer, updateCustomerAddress, updateCustomerProfile, type WorkerProgressStatus } from '@shared/api';
import { NotificationPreferences } from '@shared/notifications/NotificationPreferences';
import { useNotificationLabels } from '../notifications/useNotificationLabels';
import { customerPaymentLabel, customerPaymentStatus, getChapaCallbackUrl, getChapaReturnUrl, isChapaPaymentEligible, redirectToChapaCheckout } from './chapaPayment';
import type { AddressValue } from './LocationPicker';
import { ADDIS_SUB_CITIES } from '@shared/addisSubCities';
import { Link } from '../i18n/navigation';
import { customerPasswordsMatch } from './customerAuthValidation';

const input='mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#102A43] focus:border-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white';
const workerProgressStatuses:WorkerProgressStatus[]=['assigned','on_the_way','arrived','work_started','work_completed'];
const GoogleMark:React.FC=()=> <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.71 7.18l7.62 5.91c4.45-4.1 7.13-10.15 7.13-17.56Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.94-2.13 15.92-5.89l-7.62-5.91c-2.12 1.42-4.84 2.27-8.3 2.27-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>;
declare global { interface Window { google?: { accounts: { id: { initialize(options:{client_id:string;callback:(response:{credential:string})=>void}):void; renderButton(element:HTMLElement,options:{theme:'outline';size:'large';shape:'rectangular';text:'continue_with';width:number}):void } } } } }
const LocationPicker=dynamic(()=>import('./LocationPicker').then(module=>module.LocationPicker),{ssr:false,loading:()=> <div className="grid min-h-28 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">Loading map...</div>});
const blankAddress:CustomerAddressInput={label:'',city:'Addis Ababa',subCity:'',area:'',streetBuilding:'',landmark:'',directions:'',latitude:null,longitude:null,isDefault:false};
const MyLocations:React.FC=()=>{
 const [rows,setRows]=useState<CustomerAddress[]>([]),[editing,setEditing]=useState<string|null>(null),[form,setForm]=useState<CustomerAddressInput>(blankAddress),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [pin,setPin]=useState<AddressValue>({landmark:'',area:'',latitude:null,longitude:null,method:'manual'});
 const refresh=async()=>setRows(await getCustomerAddresses());
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof ApiError?e.message:'Could not load saved locations.'));},[]);
 const start=(row?:CustomerAddress)=>{setEditing(row?.id||'new');const value=row?{label:row.label,city:'Addis Ababa',subCity:row.subCity,area:row.area,streetBuilding:row.streetBuilding,landmark:row.landmark,directions:'',latitude:row.latitude,longitude:row.longitude,isDefault:row.isDefault}:{...blankAddress};setForm(value);setPin({landmark:value.landmark,area:value.subCity,latitude:value.latitude,longitude:value.longitude,method:value.latitude===null?'manual':'map'});setError('');setNotice('');};
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(!form.label.trim()||!form.subCity||!form.area.trim()){setError('Enter a location name and choose a sub-city.');return;}setBusy(true);setError('');setNotice('');const payload={...form,city:'Addis Ababa',streetBuilding:form.streetBuilding.trim(),landmark:form.landmark.trim(),directions:'',area:form.subCity,latitude:pin.latitude,longitude:pin.longitude};try{if(editing&&editing!=='new')await updateCustomerAddress(editing,payload);else await createCustomerAddress(payload);await refresh();setEditing(null);setNotice('Your location was saved.');}catch(e){setError(e instanceof ApiError?e.message:'Could not save this location.');}finally{setBusy(false);}};
 const remove=async(row:CustomerAddress)=>{setBusy(true);setError('');try{await deleteCustomerAddress(row.id);await refresh();setNotice('Location deleted.');}catch(e){setError(e instanceof ApiError?e.message:'Could not delete this location.');}finally{setBusy(false);}};
 const makeDefault=async(row:CustomerAddress)=>{setBusy(true);setError('');try{await updateCustomerAddress(row.id,{label:row.label,city:row.city,subCity:row.subCity,area:row.area,streetBuilding:row.streetBuilding,landmark:row.landmark,directions:'',latitude:row.latitude,longitude:row.longitude,isDefault:true});await refresh();setNotice(`${row.label} is now your default location.`);}catch(e){setError(e instanceof ApiError?e.message:'Could not update the default location.');}finally{setBusy(false);}};
 return <section className="mt-2 space-y-5 text-[#102A43] dark:text-white">
  <header className="overflow-hidden rounded-[1.5rem] border border-[#E8E1D3] bg-gradient-to-r from-[#FBF8F0] via-white to-white p-6 dark:border-slate-700 dark:from-[#14283b] dark:via-[#14283b] dark:to-[#14283b] sm:p-8">
   <div className="flex flex-wrap items-center justify-between gap-5"><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6A2F]">Your places</p><h2 className="mt-2 text-2xl font-semibold text-[#102A43] sm:text-3xl">My Locations</h2><p className="mt-2 text-sm leading-6 text-slate-600">Save the places you book most often. Add a short label and landmark so your service team can find you easily.</p></div><div className="flex items-center gap-3">{!editing&&<button type="button" onClick={()=>start()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173A5A]"><MapPin size={16}/>Add location</button>}</div></div>
  </header>
  {notice&&<p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error&&<p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
  {editing&&<form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#8C6A2F]">{editing==='new'?'New saved place':'Update saved place'}</p><h3 className="mt-1 text-lg font-semibold text-[#102A43]">Location details</h3><p className="mt-1 text-sm text-slate-500">A label and sub-city are required. You can add a map pin too.</p></div><MapPin className="mt-1 text-[#8C6A2F]" size={20}/></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Location name<input required minLength={1} maxLength={60} placeholder="Home, Office, Parents' Home" value={form.label} onChange={e=>setForm(v=>({...v,label:e.target.value}))} className={input}/></label><label className="text-sm font-medium">City<input readOnly value="Addis Ababa" className={`${input} bg-slate-50 text-slate-600`}/><span className="mt-1 block text-xs font-normal text-slate-500">More cities can be added later.</span></label><label className="text-sm font-medium">Sub-city<select required value={form.subCity} onChange={e=>setForm(v=>({...v,subCity:e.target.value,area:e.target.value}))} className={input}><option value="">Choose a sub-city</option>{ADDIS_SUB_CITIES.map(city=><option key={city}>{city}</option>)}</select></label><label className="text-sm font-medium">Street / building <span className="font-normal text-slate-500">(optional)</span><input maxLength={240} placeholder="Building, floor, or house number" value={form.streetBuilding} onChange={e=>setForm(v=>({...v,streetBuilding:e.target.value}))} className={input}/></label><label className="text-sm font-medium sm:col-span-2">Landmark <span className="font-normal text-slate-500">(optional, helps your service professional find you)</span><input maxLength={160} placeholder="Near Edna Mall, next to…" value={form.landmark} onChange={e=>setForm(v=>({...v,landmark:e.target.value}))} className={input}/></label></div><div className="rounded-xl border border-slate-200 bg-[#FAFAF8] p-4 sm:p-5"><div className="mb-3"><h4 className="font-semibold text-[#102A43]">Map pin <span className="font-normal text-slate-500">(optional)</span></h4><p className="mt-1 text-xs text-slate-500">Pin the exact spot when it helps with arrival.</p></div><LocationPicker value={{...pin,landmark:form.landmark,area:pin.area||form.subCity}} onChange={patch=>{setPin(value=>({...value,...patch}));if(patch.landmark!==undefined)setForm(value=>({...value,landmark:patch.landmark??''}));}} areaLabel={area=>area} errors={{}} onAreaBlur={()=>{}} onLandmarkBlur={()=>{}}/><p className="mt-2 text-xs text-slate-500">You can save without a pin if the map is unavailable.</p></div><div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4"><label className="flex min-h-10 items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={!!form.isDefault} onChange={e=>setForm(v=>({...v,isDefault:e.target.checked}))} className="h-4 w-4 accent-[#102A43]"/>Set as default location</label><div className="flex gap-2"><button disabled={busy} className="min-h-11 rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white disabled:opacity-60">{busy?'Saving…':'Save location'}</button><button type="button" disabled={busy} onClick={()=>setEditing(null)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Cancel</button></div></div></form>}
  {!editing&&rows.length===0?<div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#F5F0E5] text-[#8C6A2F]"><MapPin size={21}/></span><h3 className="mt-4 font-semibold text-[#102A43]">No saved locations yet</h3><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">Add your home, office, or another place to make your next booking quicker.</p><button type="button" onClick={()=>start()} className="mt-5 min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-[#102A43]">Add your first location</button></div>:!editing&&<div className="grid gap-4 md:grid-cols-2">{rows.map(row=><article key={row.id} className={`rounded-2xl border bg-white p-5 shadow-sm transition ${row.isDefault?'border-[#D4A853] ring-1 ring-[#D4A853]/20':'border-slate-200'}`}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${row.isDefault?'bg-[#F7EED7] text-[#8C6A2F]':'bg-slate-100 text-slate-600'}`}><MapPin size={18}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-[#102A43]">{row.label}</h3>{row.isDefault&&<span className="rounded-full bg-[#F7EED7] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#72521B]">Default</span>}</div><p className="mt-2 text-sm leading-5 text-slate-700">{[row.streetBuilding,row.area,row.subCity,row.city].filter(Boolean).join(', ')}</p>{row.landmark&&<p className="mt-2 text-xs text-slate-500">Landmark: {row.landmark}</p>}{row.latitude!==null&&row.longitude!==null&&<p className="mt-2 text-xs text-emerald-700">Map pin saved</p>}</div></div></div><div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4"><button disabled={busy||row.isDefault} type="button" onClick={()=>void makeDefault(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-45"><Star size={13}/>{row.isDefault?'Default location':'Make default'}</button><button disabled={busy} type="button" onClick={()=>start(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-60"><Pencil size={13}/>Edit</button><button disabled={busy} type="button" onClick={()=>void remove(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 disabled:opacity-60"><Trash2 size={13}/>Delete</button></div></article>)}</div>}
 </section>;
};
export const CustomerAuthPage: React.FC<{ mode: 'login' | 'register'; onSignedIn: () => void; onRegistered?: (result?: { won: boolean; winnerSequence?: number } | null) => void; showcase?: boolean }> = ({
  mode: initialMode,
  onSignedIn,
  onRegistered,
  showcase = false,
}) => {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [phone, setPhone] = useState(''),
    [password, setPassword] = useState(''),
    [confirmPassword, setConfirmPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [checkingSession, setCheckingSession] = useState(true),
    [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || '';

  useEffect(() => {
    if (!googleClientId || !googleButton.current) return;
    let cancelled = false;
    const drawButton = () => {
      if (cancelled || !window.google || !googleButton.current) return;
      googleButton.current.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setBusy(true); setError('');
          try { await loginCustomerWithGoogle(credential); onSignedIn(); }
          catch (err) { setError(err instanceof ApiError ? err.message : 'Google sign-in failed. Please try again.'); }
          finally { setBusy(false); }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, { theme:'outline', size:'large', shape:'rectangular', text:'continue_with', width:Math.min(400,Math.max(200,googleButton.current.clientWidth)) });
    };
    let script=document.querySelector<HTMLScriptElement>('script[data-google-identity="true"]');
    if(window.google) drawButton();
    else if(script) script.addEventListener('load',drawButton);
    else { script=document.createElement('script'); script.src='https://accounts.google.com/gsi/client'; script.async=true; script.defer=true; script.dataset.googleIdentity='true'; script.addEventListener('load',drawButton); document.head.appendChild(script); }
    return ()=>{ cancelled=true; script?.removeEventListener('load',drawButton); };
  },[googleClientId,onSignedIn]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setError('');
    setMode(nextMode);
  };

  useEffect(() => {
    let active = true;
    void getCustomerAccount()
      .then(() => {
        if (active) onSignedIn();
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'register' && !customerPasswordsMatch(password, confirmPassword)) { setError('Passwords do not match.'); return; }
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        const result = await registerCustomer({ name, email, phone, password }, { showcase });
        await getCustomerAccount();
        if (onRegistered) { onRegistered(result.giveaway); return; }
      } else {
        await loginCustomer(email, password);
      }
      onSignedIn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not connect. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (checkingSession) {
    return (
      <main className="grid min-h-[calc(100vh-4rem)] place-items-center bg-gradient-to-br from-[#FBF9F4] via-white to-[#F3EEE3] px-5 py-12 dark:from-[#071a30] dark:via-[#0b1724] dark:to-[#102A43]">
        <section
          className="w-full max-w-md rounded-3xl border border-[#E8E1D3] bg-white/90 p-8 text-center shadow-[0_24px_70px_-28px_rgba(16,42,67,0.22)] backdrop-blur dark:border-slate-700 dark:bg-[#14283b]/90"
          role="status"
        >
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#102A43] text-[#D4A853] shadow-md">
            <Sparkles size={20} className="animate-pulse" />
          </span>
          <p className="mt-4 text-sm font-medium text-[#102A43]">Checking your Meraki Services session…</p>
          <p className="mt-1 text-xs text-slate-500">Just a moment while we verify your account.</p>
        </section>
      </main>
    );
  }

  const fieldClass =
    'meraki-auth-input h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-[#102A43] placeholder:text-slate-400 transition-all duration-200 hover:border-slate-300 focus:border-[#102A43] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#D4A853]/15 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white dark:focus:bg-[#102A43]';

  return (
    <main className="meraki-auth flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gradient-to-br from-[#FBF9F4] via-white to-[#F3EEE3] px-3 py-6 transition-colors sm:px-6 sm:py-12 dark:from-[#071a30] dark:via-[#0b1724] dark:to-[#102A43]">
      <section
        className={`meraki-auth-shell mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E8E1D3]/90 bg-white shadow-[0_32px_90px_-30px_rgba(16,42,67,0.26)] dark:border-slate-700 dark:bg-[#14283b] md:min-h-[640px] md:grid-cols-12 ${
          mode === 'register' ? 'meraki-auth-register' : ''
        }`}
      >
        {/* Left Visual Brand Panel */}
        <aside className="meraki-auth-visual relative order-2 flex min-h-[260px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B1F33] via-[#102A43] to-[#183C5E] p-7 text-white sm:p-10 md:order-1 md:col-span-5 md:min-h-0 lg:p-11">
          <div className="meraki-auth-orb meraki-auth-orb-one pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#D4A853]/20 blur-3xl" />
          <div className="meraki-auth-orb meraki-auth-orb-two pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="meraki-auth-copy relative z-10">
            <div className="mb-7 flex items-center gap-3 sm:mb-9">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#E2B866] to-[#C29238] text-[#102A43] shadow-lg shadow-[#D4A853]/25">
                <UserRound size={20} />
              </span>
              <div>
                <span className="block text-sm font-semibold tracking-[0.18em]">
                  MERAKI <span className="text-[#D4A853]">HOMES</span>
                </span>
                <span className="block text-[11px] text-slate-300/80">Home care, thoughtfully handled</span>
              </div>
            </div>

            <h2 className="max-w-sm text-2xl font-semibold leading-tight tracking-tight sm:text-3xl lg:text-[2rem]">
              {mode === 'login' ? 'Welcome back to effortless home care.' : 'Your home, cared for by trusted pros.'}
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-200/90">
              {mode === 'login'
                ? 'Log in to manage bookings, saved locations, and price proposals in one place.'
                : 'Create your account in seconds and let Meraki take care of the details at home.'}
            </p>

            <ul className="mt-6 space-y-2.5 text-xs text-slate-200/95 sm:mt-8">
              <li className="flex items-center gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-[#D4A853] backdrop-blur-sm">
                  <CheckCircle2 size={14} />
                </span>
                Vetted &amp; trained home service professionals
              </li>
              <li className="flex items-center gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-[#D4A853] backdrop-blur-sm">
                  <ShieldCheck size={14} />
                </span>
                Transparent pricing &amp; instant booking updates
              </li>
            </ul>
          </div>

          <div className="meraki-auth-cleaner-wrap relative z-10 mt-6" aria-hidden="true">
            <img className="meraki-auth-cleaner" src="/meraki-professional-cleaner.png" alt="" />
          </div>
          <div className="meraki-auth-image-glow" aria-hidden="true" />
          <div className="meraki-auth-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="order-1 flex min-w-0 items-center bg-white px-6 py-9 dark:bg-[#14283b] sm:px-10 sm:py-12 md:order-2 md:col-span-7 lg:px-14">
          <div className="meraki-auth-form mx-auto w-full max-w-md">
            {/* Mode Switcher Pill */}
            <div className="mb-7 inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1" role="group" aria-label="Account access">
              <button
                type="button"
                aria-pressed={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all duration-200 motion-reduce:transition-none ${
                  mode === 'login'
                    ? 'bg-white text-[#102A43] shadow-sm dark:bg-[#102A43] dark:text-white'
                    : 'text-slate-500 hover:text-[#102A43] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all duration-200 motion-reduce:transition-none ${
                  mode === 'register'
                    ? 'bg-white text-[#102A43] shadow-sm dark:bg-[#102A43] dark:text-white'
                    : 'text-slate-500 hover:text-[#102A43] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Create account
              </button>
            </div>

            <div key={mode} className="meraki-auth-mode-content">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6A2F] dark:text-[#edca7d]">
                Meraki Services account
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#102A43] dark:text-white sm:text-3xl">
                {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">
                {mode === 'login'
                  ? 'Enter your credentials to access your bookings and saved places.'
                  : 'Fill in your details below to book the home services you need.'}
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
              >
                {error}
              </p>
            )}

            <form onSubmit={submit} className="mt-7 space-y-4">
              {mode === 'register' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Full name
                    <div className="relative mt-2">
                      <UserRound
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="name"
                        placeholder="Abebe Kebede"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={fieldClass}
                      />
                    </div>
                  </label>

                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Phone number
                    <div className="relative mt-2">
                      <Phone
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        required
                        type="tel"
                        autoComplete="tel"
                        placeholder="+251 9..."
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={fieldClass}
                      />
                    </div>
                  </label>
                </div>
              )}

              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Email address
                <div className="relative mt-2">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={fieldClass}
                  />
                </div>
              </label>

              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Password
                <div className="relative mt-2">
                  <Lock
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    minLength={10}
                    maxLength={200}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${fieldClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-[#102A43]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {mode === 'register' && (
                  <span className="mt-1.5 block text-[11px] font-normal normal-case tracking-normal text-slate-500 dark:text-slate-400">
                    Use at least 10 characters for a stronger password.
                  </span>
                )}
              </label>

              {mode === 'register' && (
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Confirm password
                  <div className="relative mt-2">
                    <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input required type={showConfirmPassword ? 'text' : 'password'} minLength={10} maxLength={200} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className={fieldClass} />
                    <button type="button" onClick={()=>setShowConfirmPassword(v=>!v)} aria-label={showConfirmPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400">{showConfirmPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button>
                  </div>
                  {confirmPassword && !customerPasswordsMatch(password,confirmPassword) && <span className="mt-1 block text-xs font-normal normal-case tracking-normal text-red-600">Passwords do not match.</span>}
                </label>
              )}

              <button
                disabled={busy}
                className="meraki-button meraki-auth-submit group mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#102A43] to-[#1A3D5E] px-6 text-sm font-semibold text-white shadow-lg shadow-[#102A43]/20 transition-all duration-200 hover:from-[#163656] hover:to-[#214B73] hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</span>
                <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </form>

            {mode === 'login' && <div className="mt-3 text-right"><Link href="/forgot-password" className="text-sm font-semibold text-[#8C6A2F] underline decoration-[#D4A853] underline-offset-4 transition hover:text-[#102A43] dark:text-[#edca7d] dark:hover:text-white">Forgot password?</Link></div>}
            <div className="my-6 flex items-center gap-3" aria-hidden="true"><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700"/><span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">or continue with</span><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700"/></div>
            <div className="rounded-2xl border border-[#E8E1D3] bg-gradient-to-br from-[#FBF9F4] to-white p-2 shadow-sm transition hover:border-[#D4A853]/70 hover:shadow-md dark:border-slate-700 dark:from-[#102A43] dark:to-[#14283b]">
              {googleClientId ? <div ref={googleButton} aria-label="Continue with Google" className={`flex min-h-12 w-full justify-center overflow-hidden ${busy?'pointer-events-none opacity-60':''}`} /> : <button type="button" disabled className="flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#102A43] opacity-75 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"><GoogleMark/><span>Continue with Google</span><span className="ml-auto rounded-full bg-[#F7EED7] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#72521B] dark:bg-white/10 dark:text-[#edca7d]">Setup needed</span></button>}
            </div>
            {!googleClientId&&<p className="mt-2 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">Add your Google Web client ID to the local environment to enable this option.</p>}

            <div className="mt-7 border-t border-slate-100 pt-5 text-center">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                {mode === 'login' ? (
                  <>
                    New to Meraki Services?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-[#8C6A2F] underline decoration-[#D4A853] decoration-2 underline-offset-4 transition hover:text-[#102A43]"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#8C6A2F] underline decoration-[#D4A853] decoration-2 underline-offset-4 transition hover:text-[#102A43]"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export const CustomerAccountPage:React.FC<{bookings:boolean;locations?:boolean;settings?:boolean;onSignOut:()=>void}>=({bookings,locations=false,settings=false,onSignOut})=>{
 const notificationLabels=useNotificationLabels();
 const [customer,setCustomer]=useState<CustomerAccount|null>(null);
 const [rows,setRows]=useState<Awaited<ReturnType<typeof getCustomerBookings>>>([]);
 const [proposals,setProposals]=useState<CustomerPriceProposal[]>([]);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [error,setError]=useState('');
 const [paymentError,setPaymentError]=useState('');
 const [proposalError,setProposalError]=useState('');
 const [proposalNotice,setProposalNotice]=useState('');
 const [decidingProposalId,setDecidingProposalId]=useState<string|null>(null);
 const [initializingReference,setInitializingReference]=useState<string|null>(null);
 const [editingProfile,setEditingProfile]=useState(false);
 const [profileFirstName,setProfileFirstName]=useState('');
 const [profileLastName,setProfileLastName]=useState('');
 const [profileEmail,setProfileEmail]=useState('');
 const [profilePhone,setProfilePhone]=useState('');
 const [savingProfile,setSavingProfile]=useState(false);
 const [profileError,setProfileError]=useState('');
 const [profileNotice,setProfileNotice]=useState('');
 const initializationInProgress=useRef(false);
 const proposalDecisionInProgress=useRef(false);

 const refreshAccount=async()=>{
  setRefreshing(true);
  setPaymentError('');
  setProposalError('');
  try{
   const [bookings,priceProposals]=await Promise.all([getCustomerBookings(),getCustomerPriceProposals()]);
   setRows(bookings);
   setProposals(priceProposals);
  }catch(e){
   setPaymentError(e instanceof ApiError?e.message:'Could not refresh your booking and payment status.');
  }finally{setRefreshing(false);}
 };

 useEffect(()=>{
  let active=true;
  Promise.all([getCustomerAccount(),getCustomerBookings(),getCustomerPriceProposals()])
   .then(([account,bookings,priceProposals])=>{if(active){setCustomer(account);setRows(bookings);setProposals(priceProposals);}})
   .catch(e=>{if(active)setError(e instanceof ApiError?e.message:'Could not load account details.');})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[]);

 useEffect(()=>{
  const refreshWhenRestored=(event:PageTransitionEvent)=>{
   if(!event.persisted)return;
   void getCustomerBookings().then(setRows).catch(e=>setPaymentError(e instanceof ApiError?e.message:'Could not refresh your booking and payment status.'));
  };
  window.addEventListener('pageshow',refreshWhenRestored);
  return()=>window.removeEventListener('pageshow',refreshWhenRestored);
 },[]);

 const decidePrice=async(proposal:CustomerPriceProposal,decision:'accepted'|'rejected')=>{
  if(proposalDecisionInProgress.current||proposal.status!=='sent')return;
  proposalDecisionInProgress.current=true;
  setDecidingProposalId(proposal.id);
  setProposalError('');
  setProposalNotice('');
  try{
   await decideCustomerApproval('price',proposal.id,decision);
   setProposals(current=>current.map(row=>row.id===proposal.id?{...row,status:decision,decidedAt:new Date().toISOString()}:row));
   setProposalNotice(decision==='accepted'?'Price accepted. Your booking amount has been updated.':'Price rejected. The proposed amount was not approved.');
   try{
    const [bookings,priceProposals]=await Promise.all([getCustomerBookings(),getCustomerPriceProposals()]);
    setRows(bookings);
    setProposals(priceProposals);
   }catch{
    setProposalError('Your decision was saved, but the account could not refresh. Use Refresh status to reload your booking.');
   }
  }catch(e){
   setProposalError(e instanceof ApiError?e.message:'Could not save your decision. Refresh proposals and try again.');
  }finally{proposalDecisionInProgress.current=false;setDecidingProposalId(null);}
 };

 const payNow=async(bookingReference:string)=>{
  if(initializationInProgress.current||!customer)return;
  if(!customer.firstName.trim()||!customer.lastName.trim()){setPaymentError('Add both your first and last name in Edit Profile before starting checkout.');return;}
  initializationInProgress.current=true;setInitializingReference(bookingReference);setPaymentError('');
  try{
   const result=await initializeChapaPayment({bookingReference,callbackUrl:getChapaCallbackUrl(window.location.origin),returnUrl:getChapaReturnUrl(window.location.origin)});
   redirectToChapaCheckout(result.checkoutUrl);
  }catch(e){
   if(e instanceof ApiError&&e.status===409)setPaymentError(e.message);
   else if(e instanceof ApiError&&e.status===0)setPaymentError('We could not confirm whether payment initialization reached the server. Refresh booking status before trying again.');
   else setPaymentError(e instanceof ApiError?e.message:'Could not start Chapa sandbox checkout. Please try again.');
  }finally{initializationInProgress.current=false;setInitializingReference(null);}
 };

 const openProfileEditor=()=>{setProfileFirstName(customer?.firstName||'');setProfileLastName(customer?.lastName||'');setProfileEmail(customer?.email||'');setProfilePhone(customer?.phone||'');setProfileError('');setProfileNotice('');setEditingProfile(true);};
 const saveProfile=async(e:React.FormEvent)=>{e.preventDefault();if(savingProfile)return;setSavingProfile(true);setProfileError('');setProfileNotice('');try{const updated=await updateCustomerProfile({name:`${profileFirstName.trim()} ${profileLastName.trim()}`.trim(),email:profileEmail.trim(),phone:profilePhone.trim()});setCustomer(updated);setProfileFirstName(updated.firstName);setProfileLastName(updated.lastName);setProfileEmail(updated.email);setProfilePhone(updated.phone||'');setEditingProfile(false);setProfileNotice('Your profile details were updated.');}catch(err){setProfileError(err instanceof ApiError?err.message:'Could not save your profile. Please try again.');}finally{setSavingProfile(false);}};

 const signOut=async()=>{try{await logoutCustomer();}catch{/* Always clear local account UI when signing out. */}finally{onSignOut();}};
 if(loading)return <main className="mx-auto max-w-4xl px-5 py-12 text-[#102A43] dark:text-white" role="status">Loading your account...</main>;
 if(error)return <main className="mx-auto max-w-2xl px-5 py-12"><div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error} <Link className="underline" href="/login">Sign in</Link></div></main>;

 const navLink=(active:boolean)=>`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${active?'bg-[#102A43] text-white shadow-sm dark:bg-[#D4A853] dark:text-[#102A43]':'text-slate-600 hover:bg-[#102A43]/5 hover:text-[#102A43] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'}`;
 return (
  <main className="min-h-[70vh] bg-[#FBF9F4] px-4 py-7 text-[#102A43] transition-colors dark:bg-[#0b1724] dark:text-white sm:px-6 sm:py-10 lg:px-8">
   <div className="mx-auto max-w-7xl">
    <header className="relative isolate overflow-hidden rounded-[2rem] bg-[#102A43] px-6 py-7 text-white shadow-xl shadow-[#102A43]/15 sm:px-9 sm:py-9">
     <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[2.5rem] border-[#D4A853]/15" />
     <div className="flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0">
       <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#edca7d]"><span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#D4A853]"/>Customer portal</p>
       <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Hello, {customer?.name}</h1>
       <p className="mt-1 text-sm text-white/75">{customer?.email}</p>
      </div>
      <button type="button" onClick={()=>void signOut()} className="inline-flex min-h-11 items-center rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15">Sign out</button>
     </div>
    </header>

    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-8">
     <aside className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-[#14283b] lg:sticky lg:top-24 lg:p-4">
      <p className="hidden px-3 pb-3 pt-2 text-[11px] font-bold uppercase tracking-[.18em] text-slate-400 lg:block">Your account</p>
      <nav aria-label="Customer portal" className="grid grid-cols-3 gap-1 lg:grid-cols-1 lg:gap-1.5">
       <Link href="/my-account" className={navLink(!bookings&&!locations)}><LayoutDashboard size={17} aria-hidden="true"/><span>Overview</span></Link>
       <Link href="/my-account/bookings" className={navLink(bookings)}><CalendarDays size={17} aria-hidden="true"/><span>Bookings</span><span className="ml-auto hidden text-xs opacity-70 sm:inline">{rows.length}</span></Link>
       <Link href="/my-account/locations" className={navLink(locations)}><MapPinned size={17} aria-hidden="true"/><span>Locations</span></Link>
       <Link href="/my-account/settings" className={navLink(settings)}><Settings size={17} aria-hidden="true"/><span>Settings</span></Link>
      </nav>
      <div className="mt-4 hidden rounded-2xl bg-[#FBF9F4] p-4 dark:bg-[#0b1724] lg:block">
       <p className="text-xs font-bold uppercase tracking-[.14em] text-[#80601f] dark:text-[#edca7d]">Profile</p>
       <p className="mt-2 text-sm font-semibold">{customer?.firstName} {customer?.lastName}</p>
       <p className="mt-1 break-all text-xs leading-5 text-slate-500 dark:text-slate-400">{customer?.email}</p>
      </div>
     </aside>

     <div className="min-w-0">
      {locations ? <MyLocations/> : settings ? (
       <section className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-7"><p className="text-xs font-bold uppercase tracking-[.18em] text-[#80601f] dark:text-[#edca7d]">Account settings</p><h2 className="mt-2 text-2xl font-bold">Notification preferences</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Choose how Meraki Services sends updates about your account and bookings.</p><div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-700"><NotificationPreferences audience="customer" labels={notificationLabels}/></div></section>
      ) : bookings ? (
       <>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#80601f] dark:text-[#edca7d]">Booking activity</p><h2 className="mt-2 text-2xl font-bold">My bookings</h2></div><button type="button" onClick={()=>void refreshAccount()} disabled={refreshing} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold transition hover:border-[#D4A853] disabled:opacity-60 dark:border-slate-600 dark:bg-[#14283b]"><RefreshCw size={15} className={refreshing?'animate-spin':''}/>Refresh status</button></div>
        <p className="mb-4 text-sm leading-6 text-slate-600 dark:text-slate-300">Chapa sandbox checkout is available for bookings with an approved price and an unpaid balance.</p>
        {paymentError&&<p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{paymentError}</p>}
        <section className="space-y-4">
         {rows.length===0?<div className="rounded-[1.5rem] border border-[#e9e4da] bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-[#14283b]"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#D4A853]/15 text-[#80601f] dark:text-[#edca7d]"><CalendarDays size={21}/></span><h3 className="mt-4 font-bold">No account bookings yet</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Guest requests are not automatically linked to an account. You can track them with their reference and phone number.</p><Link href="/booking" className="meraki-button mt-5 inline-flex">Request a service <ArrowRight size={16}/></Link></div>:rows.map(b=>{
          const eligible=isChapaPaymentEligible(b),approved=b.agreedAmount!==null,paymentStatus=customerPaymentStatus(b),paid=Number(b.amountPaid)||0,balance=Number(b.remainingBalance)||0;
          return <article key={b.reference} className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><p className="font-mono text-xs text-slate-500 dark:text-slate-400">{b.reference}</p><h3 className="mt-2 text-lg font-bold">{b.service_name}</h3><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Preferred {new Date(b.requested_start).toLocaleString()}</p></div><span className="rounded-full bg-[#D4A853]/15 px-3 py-1.5 text-xs font-bold capitalize text-[#76571F] dark:text-[#edca7d]">{b.status}</span></div><dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm dark:border-slate-700 sm:grid-cols-3"><div><dt className="text-xs text-slate-500 dark:text-slate-400">Approved amount</dt><dd className="mt-1 font-semibold">{approved?`${Number(b.agreedAmount).toLocaleString()} ${b.currency}`:'Awaiting approved price'}</dd></div><div><dt className="text-xs text-slate-500 dark:text-slate-400">Paid</dt><dd className="mt-1 font-semibold">{paid.toLocaleString()} {b.currency}</dd></div><div><dt className="text-xs text-slate-500 dark:text-slate-400">Remaining</dt><dd className="mt-1 font-semibold">{approved?`${balance.toLocaleString()} ${b.currency}`:'Not payable yet'}</dd></div></dl><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className={`rounded-full px-3 py-1.5 text-xs font-bold ${paymentStatus==='paid'?'bg-emerald-100 text-emerald-800':paymentStatus==='partial'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>Payment: {customerPaymentLabel(paymentStatus)}</p>{eligible&&<button type="button" onClick={()=>void payNow(b.reference)} disabled={initializingReference!==null} className="min-h-11 rounded-xl bg-[#102A43] px-4 text-sm font-bold text-white transition hover:bg-[#173b5c] disabled:cursor-wait disabled:opacity-60 dark:bg-[#D4A853] dark:text-[#102A43] dark:hover:bg-[#e3bd70]">{initializingReference===b.reference?'Starting checkout...':'Pay Now - Chapa test mode'}</button>}</div><div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-700"><h4 className="text-sm font-semibold">Worker progress</h4>{b.items?.length?<div className="mt-3 grid gap-2">{b.items.map(item=>{const progress=item.workerStatus&&workerProgressStatuses.includes(item.workerStatus)?item.workerStatus:null;return <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#0b1724]"><p className="text-sm font-medium">{item.serviceName}{item.packageName?` · ${item.packageName}`:''}</p><div className="text-right">{progress?<><p className="text-sm font-semibold capitalize text-[#80601f] dark:text-[#edca7d]">{progress.replaceAll('_',' ')}</p>{item.workerStatusUpdatedAt&&<p className="mt-1 text-xs text-slate-500">Updated {new Date(item.workerStatusUpdatedAt).toLocaleString()}</p>}</>:<p className="text-xs text-slate-500">Progress updates will appear here when available.</p>}</div></div>})}</div>:<p className="mt-2 text-sm text-slate-500">Progress updates will appear here when available.</p>}</div></article>;
         })}
        </section>
       </>
      ) : (
       <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><article className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b]"><p className="text-sm text-slate-500 dark:text-slate-400">Total requests</p><p className="mt-2 text-3xl font-bold">{rows.length}</p><Link href="/my-account/bookings" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#80601f] dark:text-[#edca7d]">View bookings <ArrowRight size={15}/></Link></article><article className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b]"><p className="text-sm text-slate-500 dark:text-slate-400">Completed</p><p className="mt-2 text-3xl font-bold">{rows.filter(item=>item.status.toLowerCase()==='completed').length}</p><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Requests completed</p></article><article className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b]"><p className="text-sm text-slate-500 dark:text-slate-400">In progress</p><p className="mt-2 text-3xl font-bold">{rows.filter(item=>item.status.toLowerCase()==='in_progress'||item.status.toLowerCase()==='in progress').length}</p><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Active service requests</p></article></div>
        <section className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Profile</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{customer?.firstName} {customer?.lastName}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{customer?.email}{customer?.phone ? ` · ${customer.phone}` : ''}</p></div>{!editingProfile&&<button type="button" onClick={openProfileEditor} className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm font-semibold transition hover:border-[#D4A853] dark:border-slate-600">Edit profile</button>}</div>{profileNotice&&<p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{profileNotice}</p>}{profileError&&<p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{profileError}</p>}{editingProfile&&<form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">First name<input required maxLength={60} autoComplete="given-name" value={profileFirstName} onChange={e=>setProfileFirstName(e.target.value)} className={input}/></label><label className="text-sm font-medium">Last name<input required maxLength={60} autoComplete="family-name" value={profileLastName} onChange={e=>setProfileLastName(e.target.value)} className={input}/></label><label className="text-sm font-medium">Email address<input required type="email" maxLength={254} autoComplete="email" value={profileEmail} onChange={e=>setProfileEmail(e.target.value)} className={input}/></label><label className="text-sm font-medium">Phone number<input required type="tel" maxLength={24} autoComplete="tel" value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} className={input}/></label><div className="flex gap-2 sm:col-span-2"><button type="submit" disabled={savingProfile} className="min-h-10 rounded-xl bg-[#102A43] px-4 text-sm font-bold text-white disabled:opacity-60 dark:bg-[#D4A853] dark:text-[#102A43]">{savingProfile?'Saving…':'Save profile'}</button><button type="button" disabled={savingProfile} onClick={()=>setEditingProfile(false)} className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold dark:border-slate-600">Cancel</button></div></form>}</section>
        <section className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-6"><h2 className="font-bold">Price proposals</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Review proposed prices from Meraki Services Operations.</p>{proposalNotice&&<p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{proposalNotice}</p>}{proposalError&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{proposalError}</p>}{proposals.length===0?<p className="py-5 text-sm text-slate-500 dark:text-slate-400">You have no price proposals yet.</p>:<div className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">{proposals.map(proposal=>{const pending=proposal.status==='sent',busy=decidingProposalId===proposal.id;return <article key={proposal.id} className="flex flex-wrap items-start justify-between gap-4 py-4"><div className="min-w-0"><p className="font-mono text-xs text-slate-500 dark:text-slate-400">Booking {proposal.bookingReference}</p><h3 className="mt-1 font-semibold">{proposal.serviceName}</h3><p className="mt-1 text-lg font-semibold">{Number(proposal.amount).toLocaleString()} {proposal.currency}</p><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{proposal.reason}</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Proposal status: <span className="font-semibold capitalize">{proposal.status}</span></p></div>{pending&&<div className="flex shrink-0 gap-2"><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'accepted')} className="min-h-10 rounded-xl bg-[#102A43] px-3 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#D4A853] dark:text-[#102A43]">{busy?'Saving…':'Accept price'}</button><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'rejected')} className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm font-semibold disabled:opacity-60 dark:border-slate-600">Reject price</button></div>}</article>;})}</div>}</section>
        <section className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-6"><h2 className="font-bold">Need home service?</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Signed-in requests appear in your account. Guest requests can be tracked with the booking reference and phone number.</p><Link href="/booking" className="meraki-button mt-5 inline-flex">Request a service <ArrowRight size={16}/></Link></section>
       </div>
      )}
     </div>
    </div>
   </div>
  </main>
 );
};
