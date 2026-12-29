import React from 'react';

export default function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'compact' : ''}`}>
      <div className="brandLogo brandLogoImageWrap">
        <img src="/kickstartx-logo.jpeg" alt="KickStartX logo" className="brandLogoImage" />
      </div>
      {!compact && (
        <div>
          <h2>KickStartX</h2>
          <span>Athlete & Academic Gateway</span>
        </div>
      )}
    </div>
  );
}
