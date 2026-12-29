import React from 'react';
import { useApp } from '../context/AppContext';
export default function ToastStack(){ const {toasts}=useApp(); return <div className="toastStack">{toasts.map(t=><div key={t.id} className={`toast ${t.tone}`}>{t.message}</div>)}</div> }
