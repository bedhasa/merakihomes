import React,{useEffect,useRef,useState} from 'react';
import { ArrowRight, RefreshCw, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError, CustomerAccount, CustomerPriceProposal, decideCustomerApproval, getCustomerAccount, getCustomerBookings, getCustomerPriceProposals, initializeChapaPayment, loginCustomer, logoutCustomer, registerCustomer, updateCustomerName } from '@shared/api';
import { NotificationPreferences } from '@shared/notifications/NotificationPreferences';
import { useNotificationLabels } from '../notifications/useNotificationLabels';
import { Link } from '../i18n/navigation';
import { useFormatters } from '../i18n/useFormatters';
import { isActiveBooking, visibleWorkers, WhoIsComing } from './WhoIsComing';
import { customerPaymentStatus, getChapaCallbackUrl, getChapaReturnUrl, isChapaPaymentEligible, redirectToChapaCheckout } from './chapaPayment';

const input='mt-2 h-12 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30';
const payStatusKey={paid:'paid',partial:'partially_paid',unpaid:'unpaid'} as const;
const bookingStatusKeys=['requested','pending','confirmed','in_progress','completed','cancelled'];

export const CustomerAuthPage:React.FC<{mode:'login'|'register';onSignedIn:()=>void}>=({mode,onSignedIn})=>{
 const t=useTranslations('auth');
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[phone,setPhone]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');try{if(mode==='register')await registerCustomer({name,email,phone,password});else await loginCustomer(email,password);onSignedIn();}catch(err){setError(err instanceof ApiError?err.message:t('connectError'));}finally{setBusy(false);}};
 return <div className="min-h-[calc(100vh-4rem)] bg-[#F7F8FA] px-5 py-12"><section className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4A853]/20 text-[#102A43]"><UserRound size={19} aria-hidden/></span><div><p className="text-sm font-medium text-[#8C6A2F]">{t('eyebrow')}</p><h1 className="mt-0.5 text-2xl font-semibold text-[#102A43]">{mode==='login'?t('loginTitle'):t('createAccount')}</h1></div></div><p className="mt-4 text-sm leading-6 text-slate-600">{t('guestNote')}</p>
 {error&&<p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
 <form onSubmit={submit} className="mt-6 space-y-4">{mode==='register'&&<><label className="block text-sm font-medium">{t('fullNameLabel')}<input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} className={input}/></label><label className="block text-sm font-medium">{t('phoneLabel')}<input required type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className={input}/></label></>}<label className="block text-sm font-medium">{t('emailLabel')}<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className={input}/></label><label className="block text-sm font-medium">{t('passwordLabel')}<input required type="password" minLength={10} maxLength={200} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} className={input}/>{mode==='register'&&<span className="mt-1 block text-xs text-slate-500">{t('passwordHint')}</span>}</label><button disabled={busy} className="meraki-button w-full">{busy?t('wait'):mode==='login'?t('submitButton'):t('createButton')} <ArrowRight size={16} aria-hidden/></button></form><p className="mt-5 text-center text-sm text-slate-600">{mode==='login'?<>{t('newHere')} <Link className="font-semibold text-[#102A43] underline" href="/register">{t('createAccount')}</Link></>:<>{t('haveAccount')} <Link className="font-semibold text-[#102A43] underline" href="/login">{t('submitButton')}</Link></>}</p></section></div>;
};

export const CustomerAccountPage:React.FC<{bookings:boolean;onSignOut:()=>void}>=({bookings,onSignOut})=>{
 const t=useTranslations('auth');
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
 if(loading)return <div className="mx-auto max-w-4xl px-5 py-12 text-sm text-slate-600" role="status">{t('account.loading')}</div>;
 if(signedOut)return <div className="px-5 py-12"><section className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-6 sm:p-8"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4A853]/20 text-[#102A43]"><UserRound size={19} aria-hidden/></span><h1 className="mt-4 text-2xl font-semibold text-[#102A43]">{t('account.signedOutTitle')}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{t('account.signedOutBody')}</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/login" className="meraki-button">{t('submitButton')} <ArrowRight size={16} aria-hidden/></Link><Link href="/register" className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50">{t('createAccount')}</Link></div><p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">{t('account.guestPrompt')} <Link href="/track-booking" className="font-semibold text-[#102A43] underline">{t('account.trackBooking')}</Link></p></section></div>;
 if(error)return <div className="mx-auto max-w-2xl px-5 py-12"><div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-50 p-4 text-sm text-red-800"><span>{error}</span><button type="button" onClick={loadAccount} className="min-h-10 rounded-md border border-red-200 bg-white px-3 font-semibold">{t('account.refresh')}</button></div></div>;

 return <div className="mx-auto max-w-5xl px-5 py-10">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-[#8C6A2F]">{t('account.eyebrow')}</p><h1 className="mt-1 text-3xl font-semibold text-[#102A43]">{t('account.hello',{name:customer?.name||''})}</h1><p className="mt-2 text-sm text-slate-600">{customer?.email}</p></div><button onClick={()=>void signOut()} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold">{t('account.signOut')}</button></div>
  <nav className="mt-8 flex gap-4 border-b border-slate-200"><Link href="/my-account" aria-current={!bookings?'page':undefined} className={`pb-3 text-sm ${!bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>{t('account.overview')}</Link><Link href="/my-account/bookings" aria-current={bookings?'page':undefined} className={`pb-3 text-sm ${bookings?'border-b-2 border-[#D4A853] font-semibold':''}`}>{t('account.myBookings',{count:rows.length})}</Link></nav>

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

  {!bookings?<><section className="mt-6 rounded-lg border border-slate-200 bg-white p-6"><h2 className="font-semibold text-[#102A43]">{t('account.yourBookings')}</h2><p className="mt-2 text-sm text-slate-600">{t('account.overviewBody')}</p><Link href="/booking" className="meraki-button mt-5">{t('account.requestService')} <ArrowRight size={16} aria-hidden/></Link></section><div className="mt-6"><NotificationPreferences audience="customer" labels={notificationLabels}/></div></>:<>
   <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{t('account.checkoutNote')}</p><button type="button" onClick={()=>void refreshAccount()} disabled={refreshing} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium disabled:opacity-60"><RefreshCw size={15} aria-hidden className={refreshing?'animate-spin':''}/>{t('account.refresh')}</button></div>
   {paymentError&&<p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{paymentError}</p>}
   <section className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-5">{rows.length===0?<p className="py-8 text-sm text-slate-600">{t('account.noBookings')}</p>:rows.map(b=>{
    const eligible=isChapaPaymentEligible(b),approved=b.agreedAmount!==null,paymentStatus=customerPaymentStatus(b),paymentLabel=tb(`payStatus.${payStatusKey[paymentStatus]}`);
    return <article key={b.reference} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="text-xs text-slate-500">{b.reference}</p><h2 className="mt-1 font-semibold">{b.service_name}</h2><p className="mt-1 text-sm text-slate-600">{t('account.preferred',{date:formatDateTime(b.requested_start)})}</p><dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-3"><div><dt className="inline">{t('account.approvedAmount')}: </dt><dd className="inline">{approved?money(b.agreedAmount,b.currency):t('account.awaitingPrice')}</dd></div><div><dt className="inline">{t('account.paid')}: </dt><dd className="inline">{money(b.amountPaid,b.currency)}</dd></div><div><dt className="inline">{t('account.remaining')}: </dt><dd className="inline">{approved?money(b.remainingBalance,b.currency):t('account.notPayable')}</dd></div></dl></div><div className="flex flex-wrap items-center gap-2"><p className="h-fit rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{t('account.bookingStatus',{status:bookingStatus(b.status)})}</p><p className={`h-fit rounded-sm px-2 py-1 text-xs font-semibold ${paymentStatus==='paid'?'bg-emerald-100 text-emerald-800':paymentStatus==='partial'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700'}`}>{t('account.paymentStatus',{status:paymentLabel})}</p>{eligible&&<button type="button" onClick={()=>void payNow(b.reference)} disabled={initializingReference!==null} className="min-h-11 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{initializingReference===b.reference?t('account.startingCheckout'):t('account.payNow')}</button>}</div>{(isActiveBooking(b.status)||visibleWorkers(b.workers,b.status).length>0)&&<div className="w-full border-t border-slate-100 pt-3"><WhoIsComing workers={b.workers} status={b.status}/></div>}</article>;
   })}</section>
  </>}
 </div>;
};
