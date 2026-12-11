import React,{useEffect,useRef,useState} from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, MapPin, Pencil, RefreshCw, Star, Trash2, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError, CustomerAccount, CustomerAddress, CustomerAddressInput, CustomerBookingDetail, CustomerPriceProposal, CustomerReceipt, createCustomerAddress, deleteCustomerAddress, decideCustomerApproval, getCustomerAccount, getCustomerAddresses, getCustomerBookingDetail, getCustomerBookings, getCustomerPriceProposals, getCustomerReceipt, getCustomerReceiptPdfUrl, initializeChapaPayment, loginCustomer, loginCustomerWithGoogle, logoutCustomer, registerCustomer, updateCustomerAddress, updateCustomerName, type WorkerProgressStatus } from '@shared/api';
import { NotificationPreferences } from '@shared/notifications/NotificationPreferences';
import { useNotificationLabels } from '../notifications/useNotificationLabels';
import { Link } from '../i18n/navigation';
import { useFormatters } from '../i18n/useFormatters';
import { BrandMark } from '../website/home/BrandMark';
import { isActiveBooking, visibleWorkers, WhoIsComing } from './WhoIsComing';
import { customerPaymentStatus, getChapaCallbackUrl, getChapaReturnUrl, isChapaPaymentEligible, redirectToChapaCheckout } from './chapaPayment';
import { customerPasswordsMatch } from './customerAuthValidation';

const input='mt-2 h-12 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30';
const payStatusKey={paid:'paid',partial:'partially_paid',unpaid:'unpaid'} as const;
const bookingStatusKeys=['requested','pending','confirmed','in_progress','completed','cancelled'];
const blankAddress:CustomerAddressInput={label:'',city:'Addis Ababa',subCity:'',area:'',streetBuilding:'',landmark:'',directions:'',latitude:null,longitude:null,isDefault:false};

const SavedLocations:React.FC=()=>{
 const [rows,setRows]=useState<CustomerAddress[]>([]),[form,setForm]=useState<CustomerAddressInput>(blankAddress),[editing,setEditing]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const refresh=async()=>setRows(await getCustomerAddresses());
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof ApiError?e.message:'Could not load saved locations.'));},[]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(!form.label.trim()||!form.subCity.trim()){setError('Enter a location name and choose a sub-city.');return;}setBusy(true);setError('');setNotice('');const payload={...form,city:'Addis Ababa',area:form.subCity,streetBuilding:form.streetBuilding.trim(),landmark:form.landmark.trim()};try{if(editing)await updateCustomerAddress(editing,payload);else await createCustomerAddress(payload);await refresh();setForm(blankAddress);setEditing(null);setNotice('Your location was saved.');}catch(e){setError(e instanceof ApiError?e.message:'Could not save this location.');}finally{setBusy(false);}};
 const edit=(row:CustomerAddress)=>{setEditing(row.id);setForm({...row,directions:''});setError('');setNotice('');};
 const remove=async(row:CustomerAddress)=>{setBusy(true);setError('');try{await deleteCustomerAddress(row.id);await refresh();setNotice('Location deleted.');}catch(e){setError(e instanceof ApiError?e.message:'Could not delete this location.');}finally{setBusy(false);}};
 const makeDefault=async(row:CustomerAddress)=>{setBusy(true);setError('');try{await updateCustomerAddress(row.id,{...row,directions:'',isDefault:true});await refresh();setNotice(`${row.label} is now your default location.`);}catch(e){setError(e instanceof ApiError?e.message:'Could not update the default location.');}finally{setBusy(false);}};
 return <section className="mt-6 space-y-4"><div><h2 className="text-xl font-semibold text-[#102A43]">Saved locations</h2><p className="mt-1 text-sm text-slate-600">Save addresses for faster booking and easier service visits.</p></div>{notice&&<p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error&&<p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}<form onSubmit={save} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2"><label className="text-sm font-medium">Location name<input required maxLength={60} placeholder="Home or office" value={form.label} onChange={e=>setForm(v=>({...v,label:e.target.value}))} className={input}/></label><label className="text-sm font-medium">Sub-city<input required maxLength={100} value={form.subCity} onChange={e=>setForm(v=>({...v,subCity:e.target.value,area:e.target.value}))} className={input}/></label><label className="text-sm font-medium sm:col-span-2">Street or building<input maxLength={240} value={form.streetBuilding} onChange={e=>setForm(v=>({...v,streetBuilding:e.target.value}))} className={input}/></label><label className="text-sm font-medium sm:col-span-2">Landmark<input maxLength={160} value={form.landmark} onChange={e=>setForm(v=>({...v,landmark:e.target.value}))} className={input}/></label><div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="min-h-10 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white">{busy?'Saving…':editing?'Update location':'Save location'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(blankAddress);}} className="min-h-10 rounded-md border border-slate-300 px-4 text-sm">Cancel</button>}</div></form>{rows.length===0?<p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500">No saved locations yet.</p>:<div className="grid gap-3 md:grid-cols-2">{rows.map(row=><article key={row.id} className="rounded-lg border border-slate-200 bg-white p-4"><h3 className="font-semibold text-[#102A43]">{row.label}{row.isDefault?' · Default':''}</h3><p className="mt-1 text-sm text-slate-600">{[row.streetBuilding,row.area,row.subCity,row.city,row.landmark].filter(Boolean).join(', ')}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy||row.isDefault} onClick={()=>void makeDefault(row)} className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-300 px-3 text-xs font-semibold disabled:opacity-50"><Star size={13}/>Make default</button><button type="button" disabled={busy} onClick={()=>edit(row)} className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-300 px-3 text-xs font-semibold"><Pencil size={13}/>Edit</button><button type="button" disabled={busy} onClick={()=>void remove(row)} className="inline-flex min-h-9 items-center gap-1 rounded border border-red-200 px-3 text-xs font-semibold text-red-700"><Trash2 size={13}/>Delete</button></div></article>)}</div>}</section>;
};
const workerProgressStatuses:WorkerProgressStatus[]=['assigned','on_the_way','arrived','work_started','work_completed'];
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }): void;
          renderButton(
            element: HTMLElement,
            options: {
              theme: 'outline';
              size: 'large';
              shape: 'rectangular';
              text: 'continue_with';
              width: number;
            },
          ): void;
        };
      };
    };
  }
}

export const CustomerAuthPage: React.FC<{ mode: 'login' | 'register'; onSignedIn: () => void }> = ({
  mode,
  onSignedIn,
}) => {
  const t = useTranslations('auth');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);
  const signedInCallback = useRef(onSignedIn);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || '';
  const googleFailureMessage = t('googleSignInFailed');
  const passwordsMismatch = mode === 'register' && confirmPassword.length > 0 && !customerPasswordsMatch(password, confirmPassword);

  useEffect(() => {
    signedInCallback.current = onSignedIn;
  }, [onSignedIn]);

  useEffect(() => {
    if (!googleClientId || !googleButton.current || (mode === 'register' && step !== 1)) return;
    let cancelled = false;
    const drawButton = () => {
      if (cancelled || !window.google || !googleButton.current) return;
      googleButton.current.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setBusy(true);
          setError('');
          try {
            await loginCustomerWithGoogle(credential);
            signedInCallback.current();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : googleFailureMessage);
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: Math.min(400, Math.max(200, googleButton.current.clientWidth)),
      });
    };
    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity="true"]');
    if (window.google) drawButton();
    else if (script) script.addEventListener('load', drawButton);
    else {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      script.addEventListener('load', drawButton);
      document.head.appendChild(script);
    }
    return () => {
      cancelled = true;
      script?.removeEventListener('load', drawButton);
    };
  }, [googleClientId, googleFailureMessage, mode, step]);

  const submitLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await loginCustomer(email, password);
      onSignedIn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('connectError'));
    } finally {
      setBusy(false);
    }
  };
  const submitDetails = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setStep(3);
  };
  const submitRegistration = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 10) {
      setError(t('passwordHint'));
      return;
    }
    if (!customerPasswordsMatch(password, confirmPassword)) {
      setError(t('passwordsMismatch'));
      return;
    }
    setBusy(true);
    try {
      await registerCustomer({ name, email, phone, password });
      onSignedIn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('connectError'));
    } finally {
      setBusy(false);
    }
  };
  const stepNames = [t('stepMethod'), t('stepDetails'), t('stepSecurity')];
  const renderGoogleButton = () =>
    googleClientId ? (
      <div
        ref={googleButton}
        aria-label={t('continueWithGoogle')}
        className={`flex min-h-12 w-full justify-center overflow-hidden rounded-md ${busy ? 'pointer-events-none opacity-60' : ''}`}
      />
    ) : (
      <button
        type="button"
        onClick={() => setError(t('googleNotConfigured'))}
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-[#202124] shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#D4A853]/50"
        aria-label={t('continueWithGoogle')}
      >
        <GoogleMark />
        <span>{t('continueWithGoogle')}</span>
      </button>
    );
  const fieldClass = `${input} pr-12`;

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-start justify-center bg-[#F7F8FA] px-4 py-8 sm:items-center sm:px-6 sm:py-12">
      <section className="mx-auto w-full max-w-[460px] rounded-[22px] border border-slate-200 bg-white px-5 py-6 shadow-[0_20px_60px_-34px_rgba(16,42,67,0.4)] sm:px-8 sm:py-8">
        <div className="flex min-h-[60px] items-center justify-between gap-3">
          <BrandMark />
          <Link href="/contact" className="shrink-0 text-xs font-medium text-slate-500 underline-offset-2 hover:text-[#102A43] hover:underline">
            {t('needHelp')}
          </Link>
        </div>
        {mode === 'register' && (
          <nav aria-label={t('registrationProgress')} className="mt-7 grid grid-cols-3">
            {stepNames.map((label, index) => {
              const itemStep = (index + 1) as 1 | 2 | 3;
              const done = step > itemStep;
              const current = step === itemStep;
              return (
                <div key={label} className="relative flex flex-col items-center text-center">
                  {index < 2 && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-1/2 top-4 h-px w-full ${step > itemStep ? 'bg-[#102A43]' : 'bg-slate-200'}`}
                    />
                  )}
                  <span
                    aria-current={current ? 'step' : undefined}
                    className={`relative z-10 grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold ${done ? 'border-[#102A43] bg-[#102A43] text-white' : current ? 'border-[#102A43] bg-[#F7F8FA] text-[#102A43] ring-2 ring-[#102A43]/10' : 'border-slate-200 bg-white text-slate-400'}`}
                  >
                    {done ? <Check size={15} /> : itemStep}
                  </span>
                  <span className={`mt-2 text-[11px] font-semibold sm:text-xs ${current || done ? 'text-[#102A43]' : 'text-slate-400'}`}>
                    {label}
                  </span>
                </div>
              );
            })}
          </nav>
        )}
        {error && <p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm leading-5 text-red-800">{error}</p>}
        {mode === 'login' && (
          <>
            <header className="mt-7">
              <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">{t('welcomeBack')}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('signInDescription')}</p>
            </header>
            <div className="mt-6">{renderGoogleButton()}</div>
            {!googleClientId && <p role="status" className="mt-2 text-center text-xs leading-5 text-amber-800">{t('googleSetupNeeded')}</p>}
            <Divider label={t('orContinueWithEmail')} />
            <form onSubmit={submitLogin} className="space-y-4">
              <TextField label={t('emailLabel')}>
                <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={input} />
              </TextField>
              <TextField label={t('passwordLabel')}>
                <input required type="password" minLength={10} maxLength={200} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={input} />
              </TextField>
              <div className="-mt-1 text-right">
                <Link href="/forgot-password" className="text-xs font-semibold text-[#102A43] underline underline-offset-2">{t('forgotPassword')}</Link>
              </div>
              <button disabled={busy} className="meraki-button mt-1 w-full">{busy ? t('wait') : t('submitButton')} <ArrowRight size={16} /></button>
            </form>
            <Link href="/register" className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#102A43]/20 bg-[#F7F8FA] px-3 text-center text-sm text-slate-600 transition hover:border-[#102A43]/40 hover:bg-slate-50">
              <span>{t('noAccountPrompt')}</span><span className="font-semibold text-[#102A43]">{t('createAccount')}</span><ArrowRight size={15} className="text-[#102A43]" />
            </Link>
          </>
        )}
        {mode === 'register' && step === 1 && (
          <>
            <header className="mt-7">
              <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">{t('registerWelcomeTitle')}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('registerWelcomeDescription')}</p>
            </header>
            <div className="mt-6">{renderGoogleButton()}</div>
            {!googleClientId && <p role="status" className="mt-2 text-center text-xs leading-5 text-amber-800">{t('googleSetupNeeded')}</p>}
            <Divider label={t('orContinueWithEmail')} />
            <button type="button" onClick={() => { setError(''); setStep(2); }} className="meraki-button w-full">{t('continueWithEmail')} <ArrowRight size={16} /></button>
            <p className="mt-6 border-t border-slate-100 pt-5 text-left text-sm text-slate-600">{t('haveAccount')} <Link className="font-semibold text-[#102A43] underline underline-offset-2" href="/login">{t('signInLink')}</Link></p>
          </>
        )}
        {mode === 'register' && step === 2 && (
          <>
            <header className="mt-7">
              <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">{t('detailsTitle')}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('detailsDescription')}</p>
            </header>
            <form onSubmit={submitDetails} className="mt-6 space-y-4">
              <TextField label={t('fullNameLabel')}>
                <input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className={input} />
              </TextField>
              <TextField label={t('phoneLabel')}>
                <input required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={input} />
              </TextField>
              <TextField label={t('emailAddressLabel')}>
                <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={input} />
              </TextField>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setError(''); setStep(1); }} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"><ArrowLeft size={16} />{t('back')}</button>
                <button type="submit" className="meraki-button flex-1">{t('continue')} <ArrowRight size={16} /></button>
              </div>
            </form>
            <AccountSignInPrompt text={t('haveAccount')} signInLabel={t('signInLink')} />
          </>
        )}
        {mode === 'register' && step === 3 && (
          <>
            <header className="mt-7">
              <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">{t('securityTitle')}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('securityDescription')}</p>
            </header>
            <form onSubmit={submitRegistration} className="mt-6 space-y-4">
              <PasswordField value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((value) => !value)} label={t('passwordLabel')} />
              <p className="-mt-2 text-xs text-slate-500">{t('passwordHint')}</p>
              <PasswordField value={confirmPassword} onChange={setConfirmPassword} visible={showConfirmPassword} onToggle={() => setShowConfirmPassword((value) => !value)} label={t('confirmPasswordLabel')} error={passwordsMismatch} />
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setError(''); setStep(2); }} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"><ArrowLeft size={16} />{t('back')}</button>
                <button type="submit" disabled={busy} className="meraki-button flex-1 disabled:opacity-60">{busy ? t('wait') : t('createButton')} <ArrowRight size={16} /></button>
              </div>
            </form>
            <AccountSignInPrompt text={t('haveAccount')} signInLabel={t('signInLink')} />
          </>
        )}
      </section>
    </main>
  );
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z" />
      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18z" />
      <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z" />
    </svg>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="my-5 flex items-center gap-3 text-[10px] font-semibold tracking-[0.12em] text-slate-400">
      <span className="h-px flex-1 bg-slate-200" /><span>{label}</span><span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

function TextField({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}{children}</label>;
}

function PasswordField({
  value,
  onChange,
  visible,
  onToggle,
  label,
  error = false,
}: {
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  label: string;
  error?: boolean;
}) {
  const t = useTranslations('auth');
  return (
    <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      {label}
      <span className="relative mt-1 block">
        <input
          required
          type={visible ? 'text' : 'password'}
          minLength={10}
          maxLength={200}
          autoComplete="new-password"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error}
          className={`${input} pr-12`}
        />
        <button type="button" onClick={onToggle} aria-label={visible ? t('hidePassword') : t('showPassword')} aria-pressed={visible} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-2 text-slate-500 hover:text-[#102A43]">
          <span className="sr-only">{visible ? t('hidePassword') : t('showPassword')}</span>
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {error && <span role="alert" className="mt-1 block text-xs font-normal normal-case text-red-700">{t('passwordsMismatch')}</span>}
    </label>
  );
}

function AccountSignInPrompt({ text, signInLabel }: { text: string; signInLabel: string }) {
  return (
    <p className="mt-6 border-t border-slate-100 pt-5 text-left text-sm text-slate-600">
      {text} <Link className="font-semibold text-[#102A43] underline underline-offset-2" href="/login">{signInLabel}</Link>
    </p>
  );
}

export const CustomerAccountPage:React.FC<{bookings:boolean;locations?:boolean;onSignOut:()=>void}>=({bookings,locations,onSignOut})=>{ const t=useTranslations('auth');
 const tb=useTranslations('booking');
 const tc=useTranslations('common');
 const {formatDateTime,formatNumber}=useFormatters();
 const notificationLabels=useNotificationLabels();
 const [customer,setCustomer]=useState<CustomerAccount|null>(null);
 const [rows,setRows]=useState<Awaited<ReturnType<typeof getCustomerBookings>>>([]);
 const [proposals,setProposals]=useState<CustomerPriceProposal[]>([]);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [signedOut,setSignedOut]=useState(false);
 const [error,setError]=useState('');
 const [paymentError,setPaymentError]=useState('');
 const [proposalError,setProposalError]=useState('');
 const [proposalNotice,setProposalNotice]=useState('');
 const [decidingProposalId,setDecidingProposalId]=useState<string|null>(null);
 const [initializingReference,setInitializingReference]=useState<string|null>(null);
 const [bookingDetails,setBookingDetails]=useState<Record<string,CustomerBookingDetail>>({});
 const [expandedReference,setExpandedReference]=useState<string|null>(null);
 const [detailLoading,setDetailLoading]=useState<string|null>(null);
 const [detailErrors,setDetailErrors]=useState<Record<string,string>>({});
 const [receipts,setReceipts]=useState<Record<string,CustomerReceipt>>({});
 const [receiptLoading,setReceiptLoading]=useState<string|null>(null);
 const [editingProfile,setEditingProfile]=useState(false);
 const [profileFirstName,setProfileFirstName]=useState('');
 const [profileLastName,setProfileLastName]=useState('');
 const [savingProfile,setSavingProfile]=useState(false);
 const [profileError,setProfileError]=useState('');
 const [profileNotice,setProfileNotice]=useState('');
 const initializationInProgress=useRef(false);
 const proposalDecisionInProgress=useRef(false);
 const money=(amount:number|string|null|undefined,currency:string)=>`${formatNumber(Number(amount)||0)} ${currency}`;
 const bookingStatus=(status:string)=>bookingStatusKeys.includes(status)?tb(`statusShort.${status}` as 'statusShort.pending'):status;

 const refreshAccount=async()=>{
  setRefreshing(true);
  setPaymentError('');
  setProposalError('');
  try{
   const [bookings,priceProposals]=await Promise.all([getCustomerBookings(),getCustomerPriceProposals()]);
   setRows(bookings);
   setProposals(priceProposals);
  }catch(e){
   setPaymentError(e instanceof ApiError?e.message:t('account.refreshError'));
  }finally{setRefreshing(false);}
 };

 const loadAccount=()=>{
  let active=true;
  setLoading(true);setError('');
  Promise.all([getCustomerAccount(),getCustomerBookings(),getCustomerPriceProposals()])
   .then(([account,bookings,priceProposals])=>{if(active){setCustomer(account);setRows(bookings);setProposals(priceProposals);}})
   .catch(e=>{if(!active)return;if(e instanceof ApiError&&(e.status===401||e.status===403))setSignedOut(true);else setError(e instanceof ApiError?e.message:t('account.loadError'));})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 };
 useEffect(loadAccount,[]);

 useEffect(()=>{
  const refreshWhenRestored=(event:PageTransitionEvent)=>{
   if(!event.persisted)return;
   void getCustomerBookings().then(setRows).catch(e=>setPaymentError(e instanceof ApiError?e.message:t('account.refreshError')));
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
   setProposalNotice(decision==='accepted'?t('account.priceAccepted'):t('account.priceRejected'));
   try{
    const [bookings,priceProposals]=await Promise.all([getCustomerBookings(),getCustomerPriceProposals()]);
    setRows(bookings);
    setProposals(priceProposals);
   }catch{
    setProposalError(t('account.decisionRefreshError'));
   }
  }catch(e){
   setProposalError(e instanceof ApiError?e.message:t('account.decisionError'));
  }finally{proposalDecisionInProgress.current=false;setDecidingProposalId(null);}
 };

 const payNow=async(bookingReference:string)=>{
  if(initializationInProgress.current||!customer)return;
  if(!customer.firstName.trim()||!customer.lastName.trim()){setPaymentError(t('account.nameRequired'));return;}
  initializationInProgress.current=true;setInitializingReference(bookingReference);setPaymentError('');
  try{
   const result=await initializeChapaPayment({bookingReference,callbackUrl:getChapaCallbackUrl(window.location.origin),returnUrl:getChapaReturnUrl(window.location.origin)});
   redirectToChapaCheckout(result.checkoutUrl);
  }catch(e){
   if(e instanceof ApiError&&e.status===409)setPaymentError(e.message);
   else if(e instanceof ApiError&&e.status===0)setPaymentError(t('account.checkoutUnknown'));
   else setPaymentError(e instanceof ApiError?e.message:t('account.checkoutError'));
  }finally{initializationInProgress.current=false;setInitializingReference(null);}
 };

 const openProfileEditor=()=>{setProfileFirstName(customer?.firstName||'');setProfileLastName(customer?.lastName||'');setProfileError('');setProfileNotice('');setEditingProfile(true);};
 const saveProfile=async(e:React.FormEvent)=>{e.preventDefault();if(savingProfile)return;setSavingProfile(true);setProfileError('');setProfileNotice('');try{const updated=await updateCustomerName({firstName:profileFirstName.trim(),lastName:profileLastName.trim()});setCustomer(updated);setProfileFirstName(updated.firstName);setProfileLastName(updated.lastName);setEditingProfile(false);setProfileNotice(t('account.profileSaved'));}catch(err){setProfileError(err instanceof ApiError?err.message:t('account.profileSaveError'));}finally{setSavingProfile(false);}};

 const signOut=async()=>{await logoutCustomer();onSignOut();};
 const toggleBookingDetail=async(reference:string)=>{
  if(expandedReference===reference){setExpandedReference(null);return;}
  setExpandedReference(reference);
  if(bookingDetails[reference])return;
  setDetailLoading(reference);setDetailErrors(current=>({...current,[reference]:''}));
  try{const detail=await getCustomerBookingDetail(reference);setBookingDetails(current=>({...current,[reference]:detail}));}
  catch(e){setDetailErrors(current=>({...current,[reference]:e instanceof ApiError?e.message:'Could not load request details.'}));}
  finally{setDetailLoading(null);}
 };
 const saveReceipt=async(reference:string)=>{
  if(receiptLoading)return;
  setReceiptLoading(reference);
  try{const receipt=await getCustomerReceipt(reference);setReceipts(current=>({...current,[reference]:receipt}));}
  catch(e){setDetailErrors(current=>({...current,[reference]:e instanceof ApiError?e.message:'Could not save the receipt.'}));}
  finally{setReceiptLoading(null);}
 };
 if(loading)return <div className="mx-auto max-w-4xl px-5 py-12 text-sm text-slate-600" role="status">{t('account.loading')}</div>;
 if(signedOut)return <div className="px-5 py-12"><section className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-6 sm:p-8"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4A853]/20 text-[#102A43]"><UserRound size={19} aria-hidden/></span><h1 className="mt-4 text-2xl font-semibold text-[#102A43]">{t('account.signedOutTitle')}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{t('account.signedOutBody')}</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/login" className="meraki-button">{t('submitButton')} <ArrowRight size={16} aria-hidden/></Link><Link href="/register" className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50">{t('createAccount')}</Link></div><p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">{t('account.guestPrompt')} <Link href="/track-booking" className="font-semibold text-[#102A43] underline">{t('account.trackBooking')}</Link></p></section></div>;
 if(error)return <div className="mx-auto max-w-2xl px-5 py-12"><div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-50 p-4 text-sm text-red-800"><span>{error}</span><button type="button" onClick={loadAccount} className="min-h-10 rounded-md border border-red-200 bg-white px-3 font-semibold">{t('account.refresh')}</button></div></div>;

 if(locations)return <div className="mx-auto max-w-5xl px-5 py-10"><div className="flex items-center justify-between gap-4"><h1 className="text-2xl font-semibold text-[#102A43]">{t('account.hello',{name:customer?.name||''})}</h1><button onClick={()=>void signOut()} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold">{t('account.signOut')}</button></div><nav className="mt-6 flex gap-4 border-b border-slate-200"><Link href="/my-account" className="pb-3 text-sm">{t('account.overview')}</Link><Link href="/my-account/bookings" className="pb-3 text-sm">{t('account.myBookings',{count:rows.length})}</Link><Link href="/my-account/locations" aria-current="page" className="border-b-2 border-[#D4A853] pb-3 text-sm font-semibold">My locations</Link></nav><SavedLocations/></div>;

 return <div className="mx-auto max-w-5xl px-5 py-10">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-[#8C6A2F]">{t('account.eyebrow')}</p><h1 className="mt-1 text-3xl font-semibold text-[#102A43]">{t('account.hello',{name:customer?.name||''})}</h1><p className="mt-2 text-sm text-slate-600">{customer?.email}</p></div><button onClick={()=>void signOut()} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold">{t('account.signOut')}</button></div>
  <nav className="mt-8 flex gap-4 border-b border-slate-200"><Link href="/my-account" aria-current={!bookings?'page':undefined} className={`pb-3 text-sm ${!bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>{t('account.overview')}</Link><Link href="/my-account/bookings" aria-current={bookings?'page':undefined} className={`pb-3 text-sm ${bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>{t('account.myBookings',{count:rows.length})}</Link><Link href="/my-account/locations" className="pb-3 text-sm">My locations</Link></nav>

  {!bookings&&<section className="mt-6 rounded-lg border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#102A43]">{t('account.profile')}</h2><p className="mt-1 text-sm text-slate-600">{customer?.firstName} {customer?.lastName}</p></div>{!editingProfile&&<button type="button" onClick={openProfileEditor} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold">{t('account.editProfile')}</button>}</div>{profileNotice&&<p role="status" className="mt-3 text-sm text-emerald-800">{profileNotice}</p>}{profileError&&<p role="alert" className="mt-3 text-sm text-red-800">{profileError}</p>}{editingProfile&&<form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">{t('account.firstName')}<input required maxLength={60} autoComplete="given-name" value={profileFirstName} onChange={e=>setProfileFirstName(e.target.value)} className={input}/></label><label className="text-sm font-medium">{t('account.lastName')}<input required maxLength={60} autoComplete="family-name" value={profileLastName} onChange={e=>setProfileLastName(e.target.value)} className={input}/></label><div className="flex gap-2 sm:col-span-2"><button type="submit" disabled={savingProfile} className="min-h-10 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:opacity-60">{savingProfile?t('account.saving'):t('account.saveProfile')}</button><button type="button" disabled={savingProfile} onClick={()=>setEditingProfile(false)} className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold">{tc('cancel')}</button></div></form>}</section>}

  <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
   <h2 className="font-semibold text-[#102A43]">{t('account.proposalsTitle')}</h2>
   <p className="mt-1 text-sm text-slate-600">{t('account.proposalsBody')}</p>
   {proposalNotice&&<p role="status" className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{proposalNotice}</p>}
   {proposalError&&<p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{proposalError}</p>}
   {proposals.length===0?<p className="py-5 text-sm text-slate-500">{t('account.noProposals')}</p>:<div className="mt-3 divide-y divide-slate-200">{proposals.map(proposal=>{
    const pending=proposal.status==='sent',busy=decidingProposalId===proposal.id;
    return <article key={proposal.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
     <div className="min-w-0"><p className="text-xs text-slate-500">{t('account.bookingReference',{reference:proposal.bookingReference})}</p><h3 className="mt-1 font-semibold text-[#102A43]">{proposal.serviceName}</h3><p className="mt-1 text-lg font-semibold">{money(proposal.amount,proposal.currency)}</p><p className="mt-2 text-sm leading-6 text-slate-600">{proposal.reason}</p><p className="mt-2 text-xs text-slate-500">{t('account.proposalStatus',{status:t(`account.proposalStatuses.${proposal.status}`)})}</p></div>
     {pending&&<div className="flex shrink-0 gap-2"><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'accepted')} className="min-h-10 rounded-md bg-[#102A43] px-3 text-sm font-semibold text-white disabled:opacity-60">{busy?t('account.saving'):t('account.acceptPrice')}</button><button type="button" disabled={decidingProposalId!==null} onClick={()=>void decidePrice(proposal,'rejected')} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-60">{t('account.rejectPrice')}</button></div>}
    </article>;
   })}</div>}
  </section>

  {!bookings?<><section className="mt-6 rounded-lg border border-slate-200 bg-white p-6"><h2 className="font-semibold text-[#102A43]">{t('account.yourBookings')}</h2><p className="mt-2 text-sm text-slate-600">{t('account.overviewBody')}</p><Link href="/booking" className="btn-primary mt-5">{tc('bookNow')}</Link></section><div className="mt-6"><NotificationPreferences audience="customer" labels={notificationLabels}/></div></>:<>
   <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{t('account.checkoutNote')}</p><button type="button" onClick={()=>void refreshAccount()} disabled={refreshing} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium disabled:opacity-60"><RefreshCw size={15} aria-hidden className={refreshing?'animate-spin':''}/>{t('account.refresh')}</button></div>
   {paymentError&&<p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{paymentError}</p>}
   <section className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-5">{rows.length===0?<p className="py-8 text-sm text-slate-600">{t('account.noBookings')}</p>:rows.map(b=>{
    const eligible=isChapaPaymentEligible(b),approved=b.agreedAmount!==null,paymentStatus=customerPaymentStatus(b),paymentLabel=tb(`payStatus.${payStatusKey[paymentStatus]}`);
    const detail=bookingDetails[b.reference];
    return <article key={b.reference} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="text-xs text-slate-500">{b.reference}</p><h2 className="mt-1 font-semibold">{b.service_name}</h2><p className="mt-1 text-sm text-slate-600">{t('account.preferred',{date:formatDateTime(b.requested_start)})}</p><dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-3"><div><dt className="inline">{t('account.approvedAmount')}: </dt><dd className="inline">{approved?money(b.agreedAmount,b.currency):t('account.awaitingPrice')}</dd></div><div><dt className="inline">{t('account.paid')}: </dt><dd className="inline">{money(b.amountPaid,b.currency)}</dd></div><div><dt className="inline">{t('account.remaining')}: </dt><dd className="inline">{approved?money(b.remainingBalance,b.currency):t('account.notPayable')}</dd></div></dl></div><div className="flex flex-wrap items-center gap-2"><p className="h-fit rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{t('account.bookingStatus',{status:bookingStatus(b.status)})}</p><p className={`h-fit rounded-sm px-2 py-1 text-xs font-semibold ${paymentStatus==='paid'?'bg-emerald-100 text-emerald-800':paymentStatus==='partial'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700'}`}>{t('account.paymentStatus',{status:paymentLabel})}</p>{eligible&&<button type="button" onClick={()=>void payNow(b.reference)} disabled={initializingReference!==null} className="min-h-11 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{initializingReference===b.reference?t('account.startingCheckout'):t('account.payNow')}</button>}<button type="button" onClick={()=>void toggleBookingDetail(b.reference)} aria-expanded={expandedReference===b.reference} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold">{expandedReference===b.reference?'Hide details':'Request details'}</button></div><section aria-label={t('account.workerProgress')} className="w-full border-t border-slate-100 pt-3"><h3 className="text-sm font-semibold text-[#102A43]">{t('account.workerProgress')}</h3>{b.items?.length?<div className="mt-2 grid gap-2">{b.items.map(item=>{const statusLabel=item.workerStatus&&workerProgressStatuses.includes(item.workerStatus)?t(`account.workerProgressStatuses.${item.workerStatus}` as `account.workerProgressStatuses.${WorkerProgressStatus}`):null;return <div key={item.id} className="flex min-w-0 flex-col gap-2 rounded-md border border-slate-100 bg-[#F7F8FA] p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-medium text-slate-800">{item.serviceName}{item.packageName?` · ${item.packageName}`:''}</p>{statusLabel&&item.workerStatus?<span className="mt-1 inline-flex rounded-full bg-[#D4A853]/20 px-2.5 py-1 text-xs font-semibold text-[#102A43]">{statusLabel}</span>:<p className="mt-1 text-xs text-slate-500">{t('account.noWorkerProgress')}</p>}</div>{statusLabel&&item.workerStatusUpdatedAt?<p className="shrink-0 text-xs text-slate-500">{t('account.workerStatusUpdated',{date:formatDateTime(item.workerStatusUpdatedAt)})}</p>:null}</div>})}</div>:<p className="mt-2 text-xs text-slate-500">{t('account.noWorkerProgress')}</p>}</section>{(isActiveBooking(b.status)||visibleWorkers(b.workers,b.status).length>0)&&<div className="w-full border-t border-slate-100 pt-3"><WhoIsComing workers={b.workers} status={b.status}/></div>}{expandedReference===b.reference&&<section className="w-full border-t border-slate-100 pt-4" aria-label="Request details">{detailLoading===b.reference?<p role="status" className="text-sm text-slate-600">Loading request details…</p>:detailErrors[b.reference]&&<p role="alert" className="text-sm text-red-700">{detailErrors[b.reference]}</p>}{detail&&<><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Service address</dt><dd>{[detail.booking.address,detail.booking.neighborhood,detail.booking.nearbyLandmark].filter(Boolean).join(', ')||'Not provided'}</dd></div><div><dt className="text-xs text-slate-500">Request status</dt><dd>{bookingStatus(detail.booking.status)}</dd></div><div className="sm:col-span-2"><dt className="text-xs text-slate-500">Requested items</dt><dd>{detail.items.map(item=>`${item.serviceName}${item.packageName?` — ${item.packageName}`:''}`).join(', ')||'No item details'}</dd></div></dl>{detail.receiptAvailable&&<div className="mt-4 border-t border-slate-100 pt-4">{receipts[b.reference]?<><p className="text-sm font-semibold">Receipt {receipts[b.reference].receiptNumber} saved</p><p className="mt-1 text-sm text-slate-600">Received {formatNumber(receipts[b.reference].amountReceived)} {receipts[b.reference].currency}</p><a href={getCustomerReceiptPdfUrl(b.reference)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white">Download receipt PDF</a></>:<button type="button" disabled={receiptLoading!==null} onClick={()=>void saveReceipt(b.reference)} className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold">{receiptLoading===b.reference?'Saving receipt…':'Save receipt'}</button>}</div>}</>}</section>}</article>;   })}</section>
  </>}
 </div>;
};
