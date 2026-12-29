import React from 'react';
import { X } from 'lucide-react';
export default function Modal({ open, onClose, title, children, wide=false }) {
  if (!open) return null;
  return <div className="modalBackdrop" onMouseDown={onClose}><div className={`modal ${wide?'wide':''}`} onMouseDown={e=>e.stopPropagation()}><div className="modalHeader"><h3>{title}</h3><button className="iconBtn" onClick={onClose}><X size={18}/></button></div>{children}</div></div>;
}
