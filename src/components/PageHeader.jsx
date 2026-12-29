import React from 'react';
export default function PageHeader({ title, description, action }) {
  return <div className="pageHeader"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
