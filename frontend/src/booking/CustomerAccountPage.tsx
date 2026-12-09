import React,{useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserRound,
} from 'lucide-react';
import { ApiError, CustomerAccount, CustomerAddress, CustomerAddressInput, CustomerBookingDetail, CustomerPriceProposal, CustomerReceipt, createCustomerAddress, deleteCustomerAddress, getCustomerAddresses, decideCustomerApproval, getCustomerAccount, getCustomerBookingDetail, getCustomerBookings, getCustomerPriceProposals, getCustomerReceipt, getCustomerReceiptPdfUrl, initializeChapaPayment, loginCustomer, logoutCustomer, registerCustomer, updateCustomerAddress, updateCustomerName } from '@shared/api';
import { NotificationPreferences } from '@shared/notifications/NotificationPreferences';
import { useNotificationLabels } from '../notifications/useNotificationLabels';
import { customerPaymentLabel, customerPaymentStatus, getChapaCallbackUrl, getChapaReturnUrl, isChapaPaymentEligible, redirectToChapaCheckout } from './chapaPayment';
import type { AddressValue } from './LocationPicker';
import { ADDIS_SUB_CITIES } from '@shared/addisSubCities';

const input='mt-2 h-12 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30';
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
 return <section className="mt-6 space-y-5">
  <header className="overflow-hidden rounded-2xl border border-[#E8E1D3] bg-gradient-to-r from-[#FBF8F0] via-white to-white p-6 sm:p-8">
   <div className="flex flex-wrap items-center justify-between gap-5"><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6A2F]">Your places</p><h2 className="mt-2 text-2xl font-semibold text-[#102A43] sm:text-3xl">My Locations</h2><p className="mt-2 text-sm leading-6 text-slate-600">Save the places you book most often. Add a short label and landmark so your service team can find you easily.</p></div><div className="flex items-center gap-3">{!editing&&<button type="button" onClick={()=>start()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173A5A]"><MapPin size={16}/>Add location</button>}</div></div>
  </header>
  {notice&&<p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error&&<p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
  {editing&&<form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#8C6A2F]">{editing==='new'?'New saved place':'Update saved place'}</p><h3 className="mt-1 text-lg font-semibold text-[#102A43]">Location details</h3><p className="mt-1 text-sm text-slate-500">A label and sub-city are required. You can add a map pin too.</p></div><MapPin className="mt-1 text-[#8C6A2F]" size={20}/></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Location name<input required minLength={1} maxLength={60} placeholder="Home, Office, Parents' Home" value={form.label} onChange={e=>setForm(v=>({...v,label:e.target.value}))} className={input}/></label><label className="text-sm font-medium">City<input readOnly value="Addis Ababa" className={`${input} bg-slate-50 text-slate-600`}/><span className="mt-1 block text-xs font-normal text-slate-500">More cities can be added later.</span></label><label className="text-sm font-medium">Sub-city<select required value={form.subCity} onChange={e=>setForm(v=>({...v,subCity:e.target.value,area:e.target.value}))} className={input}><option value="">Choose a sub-city</option>{ADDIS_SUB_CITIES.map(city=><option key={city}>{city}</option>)}</select></label><label className="text-sm font-medium">Street / building <span className="font-normal text-slate-500">(optional)</span><input maxLength={240} placeholder="Building, floor, or house number" value={form.streetBuilding} onChange={e=>setForm(v=>({...v,streetBuilding:e.target.value}))} className={input}/></label><label className="text-sm font-medium sm:col-span-2">Landmark <span className="font-normal text-slate-500">(optional, helps your service professional find you)</span><input maxLength={160} placeholder="Near Edna Mall, next to…" value={form.landmark} onChange={e=>setForm(v=>({...v,landmark:e.target.value}))} className={input}/></label></div><div className="rounded-xl border border-slate-200 bg-[#FAFAF8] p-4 sm:p-5"><div className="mb-3"><h4 className="font-semibold text-[#102A43]">Map pin <span className="font-normal text-slate-500">(optional)</span></h4><p className="mt-1 text-xs text-slate-500">Pin the exact spot when it helps with arrival.</p></div><LocationPicker value={{...pin,landmark:form.landmark,area:pin.area||form.subCity}} onChange={patch=>{setPin(value=>({...value,...patch}));if(patch.landmark!==undefined)setForm(value=>({...value,landmark:patch.landmark??''}));}} areaLabel={area=>area} errors={{}} onAreaBlur={()=>{}} onLandmarkBlur={()=>{}}/><p className="mt-2 text-xs text-slate-500">You can save without a pin if the map is unavailable.</p></div><div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4"><label className="flex min-h-10 items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={!!form.isDefault} onChange={e=>setForm(v=>({...v,isDefault:e.target.checked}))} className="h-4 w-4 accent-[#102A43]"/>Set as default location</label><div className="flex gap-2"><button disabled={busy} className="min-h-11 rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white disabled:opacity-60">{busy?'Saving…':'Save location'}</button><button type="button" disabled={busy} onClick={()=>setEditing(null)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Cancel</button></div></div></form>}
  {!editing&&rows.length===0?<div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#F5F0E5] text-[#8C6A2F]"><MapPin size={21}/></span><h3 className="mt-4 font-semibold text-[#102A43]">No saved locations yet</h3><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">Add your home, office, or another place to make your next booking quicker.</p><button type="button" onClick={()=>start()} className="mt-5 min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-[#102A43]">Add your first location</button></div>:!editing&&<div className="grid gap-4 md:grid-cols-2">{rows.map(row=><article key={row.id} className={`rounded-2xl border bg-white p-5 shadow-sm transition ${row.isDefault?'border-[#D4A853] ring-1 ring-[#D4A853]/20':'border-slate-200'}`}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${row.isDefault?'bg-[#F7EED7] text-[#8C6A2F]':'bg-slate-100 text-slate-600'}`}><MapPin size={18}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-[#102A43]">{row.label}</h3>{row.isDefault&&<span className="rounded-full bg-[#F7EED7] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#72521B]">Default</span>}</div><p className="mt-2 text-sm leading-5 text-slate-700">{[row.streetBuilding,row.area,row.subCity,row.city].filter(Boolean).join(', ')}</p>{row.landmark&&<p className="mt-2 text-xs text-slate-500">Landmark: {row.landmark}</p>}{row.latitude!==null&&row.longitude!==null&&<p className="mt-2 text-xs text-emerald-700">Map pin saved</p>}</div></div></div><div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4"><button disabled={busy||row.isDefault} type="button" onClick={()=>void makeDefault(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-45"><Star size={13}/>{row.isDefault?'Default location':'Make default'}</button><button disabled={busy} type="button" onClick={()=>start(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-60"><Pencil size={13}/>Edit</button><button disabled={busy} type="button" onClick={()=>void remove(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 disabled:opacity-60"><Trash2 size={13}/>Delete</button></div></article>)}</div>}
 </section>;
};
export const CustomerAuthPage: React.FC<{ mode: 'login' | 'register'; onSignedIn: () => void }> = ({
  mode,
  onSignedIn,
}) => {
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [phone, setPhone] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [checkingSession, setCheckingSession] = useState(true),
    [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await registerCustomer({ name, email, phone, password });
      else await loginCustomer(email, password);
      onSignedIn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not connect. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (checkingSession) {
    return (
      <main className="grid min-h-[calc(100vh-4rem)] place-items-center bg-gradient-to-br from-[#F8F6F1] via-[#F4F6F9] to-[#EFECE4] px-5 py-12">
        <section
          className="w-full max-w-md rounded-3xl border border-[#E8E1D3] bg-white/90 p-8 text-center shadow-[0_24px_70px_-28px_rgba(16,42,67,0.22)] backdrop-blur"
          role="status"
        >
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#102A43] text-[#D4A853] shadow-md">
            <Sparkles size={20} className="animate-pulse" />
          </span>
          <p className="mt-4 text-sm font-medium text-[#102A43]">Checking your Meraki Homes session…</p>
          <p className="mt-1 text-xs text-slate-500">Just a moment while we verify your account.</p>
        </section>
      </main>
    );
  }

  const fieldClass =
    'meraki-auth-input h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm text-[#102A43] placeholder:text-slate-400 transition-all duration-200 hover:border-slate-300 focus:border-[#102A43] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#D4A853]/15';

  return (
    <main className="meraki-auth flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gradient-to-br from-[#F8F6F1] via-[#F4F6F9] to-[#EFECE4] px-3 py-6 sm:px-6 sm:py-12">
      <section
        className={`meraki-auth-shell mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E8E1D3]/90 bg-white shadow-[0_32px_90px_-30px_rgba(16,42,67,0.26)] md:min-h-[640px] md:grid-cols-12 ${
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
        <div className="order-1 flex min-w-0 items-center bg-white px-6 py-9 sm:px-10 sm:py-12 md:order-2 md:col-span-7 lg:px-14">
          <div className="meraki-auth-form mx-auto w-full max-w-md">
            {/* Mode Switcher Pill */}
            <div className="mb-7 inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
              <a
                href="/login"
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-[#102A43] shadow-sm'
                    : 'text-slate-500 hover:text-[#102A43]'
                }`}
              >
                Sign in
              </a>
              <a
                href="/register"
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-[#102A43] shadow-sm'
                    : 'text-slate-500 hover:text-[#102A43]'
                }`}
              >
                Create account
              </a>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6A2F]">
                Meraki Homes account
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#102A43] sm:text-3xl">
                {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {mode === 'login'
                  ? 'Enter your credentials to access your bookings and saved places.'
                  : 'Fill in your details below to book the home services you need.'}
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </p>
            )}

            <form onSubmit={submit} className="mt-7 space-y-4">
              {mode === 'register' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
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

                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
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

              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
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

              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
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
                  <span className="mt-1.5 block text-[11px] font-normal normal-case tracking-normal text-slate-500">
                    Use at least 10 characters for a stronger password.
                  </span>
                )}
              </label>

              <button
                disabled={busy}
                className="meraki-button meraki-auth-submit group mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#102A43] to-[#1A3D5E] px-6 text-sm font-semibold text-white shadow-lg shadow-[#102A43]/20 transition-all duration-200 hover:from-[#163656] hover:to-[#214B73] hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</span>
                <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </form>

            <div className="mt-7 border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-600">
                {mode === 'login' ? (
                  <>
                    New to Meraki Homes?{' '}
                    <a
                      className="font-semibold text-[#8C6A2F] underline decoration-[#D4A853] decoration-2 underline-offset-4 transition hover:text-[#102A43]"
                      href="/register"
                    >
                      Create an account
                    </a>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <a
                      className="font-semibold text-[#8C6A2F] underline decoration-[#D4A853] decoration-2 underline-offset-4 transition hover:text-[#102A43]"
                      href="/login"
                    >
                      Sign in
                    </a>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export const CustomerAccountPage:React.FC<{bookings:boolean;locations?:boolean;onSignOut:()=>void}>=({bookings,onSignOut})=>{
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

 const openProfileEditor=()=>{setProfileFirstName(customer?.firstName||'');setProfileLastName(customer?.lastName||'');setProfileError('');setProfileNotice('');setEditingProfile(true);};
 const saveProfile=async(e:React.FormEvent)=>{e.preventDefault();if(savingProfile)return;setSavingProfile(true);setProfileError('');setProfileNotice('');try{const updated=await updateCustomerName({firstName:profileFirstName.trim(),lastName:profileLastName.trim()});setCustomer(updated);setProfileFirstName(updated.firstName);setProfileLastName(updated.lastName);setEditingProfile(false);setProfileNotice('Your profile name was updated.');}catch(err){setProfileError(err instanceof ApiError?err.message:'Could not save your profile. Please try again.');}finally{setSavingProfile(false);}};

 const signOut=async()=>{await logoutCustomer();onSignOut();};
 if(loading)return <main className="mx-auto max-w-4xl px-5 py-12" role="status">Loading your account...</main>;
 if(error)return <main className="mx-auto max-w-2xl px-5 py-12"><div role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error} <a className="underline" href="/login">Sign in</a></div></main>;

 return <main className="mx-auto max-w-5xl px-5 py-10">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#8C6A2F]">My account</p><h1 className="mt-2 text-3xl font-semibold text-[#102A43]">Hello, {customer?.name}</h1><p className="mt-2 text-sm text-slate-600">{customer?.email}</p></div><button onClick={()=>void signOut()} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold">Sign out</button></div>
  <div className="mt-8 flex gap-4 border-b border-slate-200"><a href="/my-account" className={`pb-3 text-sm ${!bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>Overview</a><a href="/my-account/bookings" className={`pb-3 text-sm ${bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>My bookings ({rows.length})</a></div>

  {!bookings&&<section className="mt-6 rounded-lg border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#102A43]">Profile</h2><p className="mt-1 text-sm text-slate-600">{customer?.firstName} {customer?.lastName}</p></div>{!editingProfile&&<button type="button" onClick={openProfileEditor} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold">Edit Profile</button>}</div>{profileNotice&&<p role="status" className="mt-3 text-sm text-emerald-800">{profileNotice}</p>}{profileError&&<p role="alert" className="mt-3 text-sm text-red-800">{profileError}</p>}{editingProfile&&<form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">First name<input required maxLength={60} autoComplete="given-name" value={profileFirstName} onChange={e=>setProfileFirstName(e.target.value)} className={input}/></label><label className="text-sm font-medium">Last name<input required maxLength={60} autoComplete="family-name" value={profileLastName} onChange={e=>setProfileLastName(e.target.value)} className={input}/></label><div className="flex gap-2 sm:col-span-2"><button type="submit" disabled={savingProfile} className="min-h-10 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:opacity-60">{savingProfile?'Saving?':'Save Profile'}</button><button type="button" disabled={savingProfile} onClick={()=>setEditingProfile(false)} className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold">Cancel</button></div></form>}</section>}

  <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
   <h2 className="font-semibold text-[#102A43]">Price proposals</h2>
   <p className="mt-1 text-sm text-slate-600">Review proposed prices from Meraki Homes Operations.</p>
   {proposalNotice&&<p role="status" className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{proposalNotice}</p>}
   {proposalError&&<p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{proposalError}</p>}
   {proposals.length===0?<p className="py-5 text-sm text-slate-500">You have no price proposals yet.</p>:<div className="mt-3 divide-y divide-slate-200">{proposals.map(proposal=>{
    const pending=proposal.status==='sent',busy=decidingProposalId===proposal.id;
    return <article key={proposal.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
     <div className="min-w-0"><p className="font-mono text-xs text-slate-500">Booking {proposal.bookingReference}</p><h3 className="mt-1 font-semibold text-[#102A43]">{proposal.serviceName}</h3><p className="mt-1 text-lg font-semibold">{Number(proposal.amount).toLocaleString()} {proposal.currency}</p><p className="mt-2 text-sm leading-6 text-slate-600">{proposal.reason}</p><p className="mt-2 text-xs text-slate-500">Proposal status: <span className="font-semibold capitalize">{proposal.status}</span></p></div>
     {pending&&<div className="flex shrink-0 gap-2"><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'accepted')} className="min-h-10 rounded-md bg-[#102A43] px-3 text-sm font-semibold text-white disabled:opacity-60">{busy?'Saving?':'Accept Price'}</button><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'rejected')} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-60">Reject Price</button></div>}
    </article>;
   })}</div>}
  </section>

  {!bookings?<><section className="mt-6 rounded-lg border border-slate-200 bg-white p-6"><h2 className="font-semibold text-[#102A43]">Your bookings</h2><p className="mt-2 text-sm text-slate-600">Requests submitted while signed in appear here. Guest requests can be tracked with the reference and phone used at booking.</p><a href="/booking" className="meraki-button mt-5">Request a service <ArrowRight size={16}/></a></section><div className="mt-6"><NotificationPreferences audience="customer" labels={notificationLabels}/></div></>:<>
   <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Chapa sandbox checkout is available for bookings with an approved price and an unpaid balance.</p><button type="button" onClick={()=>void refreshAccount()} disabled={refreshing} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium disabled:opacity-60"><RefreshCw size={15} className={refreshing?'animate-spin':''}/>Refresh status</button></div>
   {paymentError&&<p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{paymentError}</p>}
   <section className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-5">{rows.length===0?<p className="py-8 text-sm text-slate-600">No account bookings yet. Guest requests are not automatically linked to an account.</p>:rows.map(b=>{
    const eligible=isChapaPaymentEligible(b),approved=b.agreedAmount!==null,paymentStatus=customerPaymentStatus(b),paid=Number(b.amountPaid)||0,balance=Number(b.remainingBalance)||0;
    return <article key={b.reference} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="font-mono text-xs text-slate-500">{b.reference}</p><h2 className="mt-1 font-semibold">{b.service_name}</h2><p className="mt-1 text-sm text-slate-600">Preferred {new Date(b.requested_start).toLocaleString()}</p><dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-3"><div><dt className="inline">Approved amount: </dt><dd className="inline">{approved?`${Number(b.agreedAmount).toLocaleString()} ${b.currency}`:'Awaiting approved price'}</dd></div><div><dt className="inline">Paid: </dt><dd className="inline">{`${paid.toLocaleString()} ${b.currency}`}</dd></div><div><dt className="inline">Remaining: </dt><dd className="inline">{approved?`${balance.toLocaleString()} ${b.currency}`:'Not payable yet'}</dd></div></dl></div><div className="flex items-center gap-2"><p className="h-fit rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">Booking: {b.status}</p><p aria-label={`Payment: ${customerPaymentLabel(paymentStatus)}`} className={`h-fit rounded-sm px-2 py-1 text-xs font-semibold ${paymentStatus==='paid'?'bg-emerald-100 text-emerald-800':paymentStatus==='partial'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700'}`}>Payment: {customerPaymentLabel(paymentStatus)}</p>{eligible&&<button type="button" onClick={()=>void payNow(b.reference)} disabled={initializingReference!==null} className="min-h-11 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{initializingReference===b.reference?'Starting checkout...':'Pay Now - Chapa test mode'}</button>}</div></article>;
   })}</section>
  </>}
 </main>;
};
