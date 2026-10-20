'use client';

import {createContext, useContext, useEffect, useState} from 'react';
import {LANGUAGE_KEY, translate, validLanguage} from '../lib/i18n.mjs';

const LanguageContext=createContext(null);

export function LanguageProvider({children}) {
  const [locale,setLocale]=useState('en');

  useEffect(()=>{
    try {
      const saved=localStorage.getItem(LANGUAGE_KEY);
      if(validLanguage(saved)) setLocale(saved);
    } catch { /* The switch still works when browser storage is blocked. */ }
    const sync=event=>{if(event.key===LANGUAGE_KEY&&validLanguage(event.newValue))setLocale(event.newValue);};
    window.addEventListener('storage',sync);
    return()=>window.removeEventListener('storage',sync);
  },[]);

  useEffect(()=>{
    document.documentElement.lang=locale==='zh'?'zh-CN':'en';
    document.title=translate('Massage Shop · Workspace',locale);
  },[locale]);

  function setLanguage(next) {
    if(!validLanguage(next))return;
    setLocale(next);
    try {localStorage.setItem(LANGUAGE_KEY,next);} catch { /* Device preference only. */ }
  }

  return <LanguageContext.Provider value={{locale,setLanguage,t:value=>translate(value,locale)}}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context=useContext(LanguageContext);
  if(!context)throw new Error('LanguageProvider is missing.');
  return context;
}

export function LanguageSwitch() {
  const {locale,setLanguage}=useLanguage();
  return <div className="language-switch" role="group" aria-label="Language / 语言">
    <button type="button" lang="zh-CN" aria-label="切换为中文" aria-pressed={locale==='zh'} onClick={()=>setLanguage('zh')}>中文</button>
    <button type="button" lang="en" aria-label="Switch to English" aria-pressed={locale==='en'} onClick={()=>setLanguage('en')}>English</button>
  </div>;
}
