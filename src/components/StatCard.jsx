import React from 'react';
export default function StatCard({ label, value, change, icon: Icon }) {
  return <div className="card statCard"><div className="statIcon">{Icon && <Icon size={20}/>}</div><div><span>{label}</span><strong>{value}</strong><small>{change}</small></div></div>;
}
