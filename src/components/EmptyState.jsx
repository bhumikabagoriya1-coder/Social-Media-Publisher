import React from 'react';
export default function EmptyState({ icon: Icon, title, text, action }) {
  return <div className="emptyState">{Icon && <div className="emptyIcon"><Icon size={28}/></div>}<h3>{title}</h3><p>{text}</p>{action}</div>;
}
