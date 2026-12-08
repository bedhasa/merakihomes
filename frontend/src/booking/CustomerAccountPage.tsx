import React,{useEffect,useRef,useState} from 'react';
import { ArrowRight, MapPin, Pencil, RefreshCw, Star, Trash2, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError, CustomerAccount, CustomerAddress, CustomerAddressInput, CustomerBookingDetail, CustomerPriceProposal, CustomerReceipt, createCustomerAddress, deleteCustomerAddress, decideCustomerApproval, getCustomerAccount, getCustomerAddresses, getCustomerBookingDetail, getCustomerBookings, getCustomerPriceProposals, getCustomerReceipt, getCustomerReceiptPdfUrl, initializeChapaPayment, loginCustomer, logoutCustomer, registerCustomer, updateCustomerAddress, updateCustomerName } from '@shared/api';
import { NotificationPreferences } from '@shared/notifications/NotificationPreferences';
import { useNotificationLabels } from '../notifications/useNotificationLabels';
import { Link } from '../i18n/navigation';
import { useFormatters } from '../i18n/useFormatters';
import { isActiveBooking, visibleWorkers, WhoIsComing } from './WhoIsComing';
import { customerPaymentStatus, getChapaCallbackUrl, getChapaReturnUrl, isChapaPaymentEligible, redirectToChapaCheckout } from './chapaPayment';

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

export const CustomerAuthPage:React.FC<{mode:'login'|'register';onSignedIn:()=>void}>=({mode,onSignedIn})=>{
 const t=useTranslations('auth');
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[phone,setPhone]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');try{if(mode==='register')await registerCustomer({name,email,phone,password});else await loginCustomer(email,password);onSignedIn();}catch(err){setError(err instanceof ApiError?err.message:t('connectError'));}finally{setBusy(false);}};
 return <div className="min-h-[calc(100vh-4rem)] bg-[#F7F8FA] px-5 py-12"><section className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4A853]/20 text-[#102A43]"><UserRound size={19} aria-hidden/></span><div><p className="text-sm font-medium text-[#8C6A2F]">{t('eyebrow')}</p><h1 className="mt-0.5 text-2xl font-semibold text-[#102A43]">{mode==='login'?t('loginTitle'):t('createAccount')}</h1></div></div><p className="mt-4 text-sm leading-6 text-slate-600">{t('guestNote')}</p>
 {error&&<p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
 <form onSubmit={submit} className="mt-6 space-y-4">{mode==='register'&&<><label className="block text-sm font-medium">{t('fullNameLabel')}<input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} className={input}/></label><label className="block text-sm font-medium">{t('phoneLabel')}<input required type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} className={input}/></label></>}<label className="block text-sm font-medium">{t('emailLabel')}<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className={input}/></label><label className="block text-sm font-medium">{t('passwordLabel')}<input required type="password" minLength={10} maxLength={200} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} className={input}/>{mode==='register'&&<span className="mt-1 block text-xs text-slate-500">{t('passwordHint')}</span>}</label><button disabled={busy} className="meraki-button w-full">{busy?t('wait'):mode==='login'?t('submitButton'):t('createButton')} <ArrowRight size={16} aria-hidden/></button></form><p className="mt-5 text-center text-sm text-slate-600">{mode==='login'?<>{t('newHere')} <Link className="font-semibold text-[#102A43] underline" href="/register">{t('createAccount')}</Link></>:<>{t('haveAccount')} <Link className="font-semibold text-[#102A43] underline" href="/login">{t('submitButton')}</Link></>}</p></section></div>;
};

export const CustomerAccountPage:React.FC<{bookings:boolean;locations?:boolean;onSignOut:()=>void}>=({bookings,locations,onSignOut})=>{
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
    return <article key={b.reference} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="text-xs text-slate-500">{b.reference}</p><h2 className="mt-1 font-semibold">{b.service_name}</h2><p className="mt-1 text-sm text-slate-600">{t('account.preferred',{date:formatDateTime(b.requested_start)})}</p><dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-3"><div><dt className="inline">{t('account.approvedAmount')}: </dt><dd className="inline">{approved?money(b.agreedAmount,b.currency):t('account.awaitingPrice')}</dd></div><div><dt className="inline">{t('account.paid')}: </dt><dd className="inline">{money(b.amountPaid,b.currency)}</dd></div><div><dt className="inline">{t('account.remaining')}: </dt><dd className="inline">{approved?money(b.remainingBalance,b.currency):t('account.notPayable')}</dd></div></dl></div><div className="flex flex-wrap items-center gap-2"><p className="h-fit rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{t('account.bookingStatus',{status:bookingStatus(b.status)})}</p><p className={`h-fit rounded-sm px-2 py-1 text-xs font-semibold ${paymentStatus==='paid'?'bg-emerald-100 text-emerald-800':paymentStatus==='partial'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700'}`}>{t('account.paymentStatus',{status:paymentLabel})}</p>{eligible&&<button type="button" onClick={()=>void payNow(b.reference)} disabled={initializingReference!==null} className="min-h-11 rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{initializingReference===b.reference?t('account.startingCheckout'):t('account.payNow')}</button>}<button type="button" onClick={()=>void toggleBookingDetail(b.reference)} aria-expanded={expandedReference===b.reference} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm font-semibold">{expandedReference===b.reference?'Hide details':'Request details'}</button></div>{(isActiveBooking(b.status)||visibleWorkers(b.workers,b.status).length>0)&&<div className="w-full border-t border-slate-100 pt-3"><WhoIsComing workers={b.workers} status={b.status}/></div>}{expandedReference===b.reference&&<section className="w-full border-t border-slate-100 pt-4" aria-label="Request details">{detailLoading===b.reference?<p role="status" className="text-sm text-slate-600">Loading request details…</p>:detailErrors[b.reference]&&<p role="alert" className="text-sm text-red-700">{detailErrors[b.reference]}</p>}{detail&&<><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Service address</dt><dd>{[detail.booking.address,detail.booking.neighborhood,detail.booking.nearbyLandmark].filter(Boolean).join(', ')||'Not provided'}</dd></div><div><dt className="text-xs text-slate-500">Request status</dt><dd>{bookingStatus(detail.booking.status)}</dd></div><div className="sm:col-span-2"><dt className="text-xs text-slate-500">Requested items</dt><dd>{detail.items.map(item=>`${item.serviceName}${item.packageName?` — ${item.packageName}`:''}`).join(', ')||'No item details'}</dd></div></dl>{detail.receiptAvailable&&<div className="mt-4 border-t border-slate-100 pt-4">{receipts[b.reference]?<><p className="text-sm font-semibold">Receipt {receipts[b.reference].receiptNumber} saved</p><p className="mt-1 text-sm text-slate-600">Received {formatNumber(receipts[b.reference].amountReceived)} {receipts[b.reference].currency}</p><a href={getCustomerReceiptPdfUrl(b.reference)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center rounded-md bg-[#102A43] px-4 text-sm font-semibold text-white">Download receipt PDF</a></>:<button type="button" disabled={receiptLoading!==null} onClick={()=>void saveReceipt(b.reference)} className="min-h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold">{receiptLoading===b.reference?'Saving receipt…':'Save receipt'}</button>}</div>}</>}</section>}</article>;
   })}</section>
  </>}
 </div>;
};
