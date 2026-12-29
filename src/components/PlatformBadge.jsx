import React, { useState } from 'react';

export default function PlatformBadge({ platform, small = false }) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`platformBadge ${small ? 'small' : ''}`}
      data-platform={platform.id}
      style={{ '--platform': platform.color }}
      title={platform.name}
      aria-label={platform.name}
    >
      {!failed && platform.icon ? (
        <img src={platform.icon} alt="" onError={() => setFailed(true)} />
      ) : (
        <span className="platformFallback">{platform.short}</span>
      )}
    </span>
  );
}
