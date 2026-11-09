'use client';
import {useEffect,useRef,useState} from 'react';
import {useLanguage} from './language';
export default function VoidSaleDialog({order,busy,onClose,onSave,error}){
 const {t}=useLanguage(),ref=useRef(null);const [reason,setReason]=useState('');
 useEffect(()=>{ref.current?.focus();},[]);
 useEffect(()=>{const handler=event=>{if(event.key==='Escape'&&!busy)onClose();};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler);},[busy,onClose]);
 return <div className="modal-backdrop"><form className="confirm-modal void-sale-modal" role="dialog" aria-modal="true" aria-label={t('Void sale')} onSubmit={event=>{event.preventDefault();if(reason.trim()&&!busy)onSave(reason.trim());}}><h2>{t('Void this sale?')}</h2><p>#{order.id.slice(0,8).toUpperCase()} · {order.day} · ${(order.total/100).toFixed(2)}</p><p>{t('This removes the amount from sales and staff totals. The order and payment record stay saved. It does not refund money or stop the service.')}</p><label className="field">{t('Void reason（作废理由）')}<textarea ref={ref} required maxLength={200} value={reason} onChange={event=>setReason(event.target.value)} placeholder={t('e.g. Entered the sale twice')} rows={3} disabled={busy}/></label><small>{reason.length}/200</small>{error&&<div className="alert error" role="alert">{t(error)}</div>}<div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t('Cancel')}</button><button type="submit" className="primary danger-fill" disabled={busy||!reason.trim()}>{t(busy?'Saving…':'Confirm void')}</button></div></form></div>;
}
