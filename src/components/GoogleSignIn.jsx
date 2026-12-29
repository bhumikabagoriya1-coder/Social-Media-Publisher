import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const decodeJwtPayload = (token) => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(payload).split('').map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`).join(''));
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export default function GoogleSignIn({ next = '/app/dashboard' }) {
  const buttonRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const { googleLogin, notify } = useApp();
  const navigate = useNavigate();
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) {
      setStatus('missing');
      return;
    }

    const renderButton = () => {
      if (!window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          const profile = decodeJwtPayload(response.credential);
          if (!profile?.email) {
            notify('Google sign-in response could not be read', 'error');
            return;
          }
          googleLogin({ name: profile.name, email: profile.email, picture: profile.picture });
          navigate(next);
        },
      });
      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        shape: 'pill',
        width: Math.min(420, buttonRef.current.clientWidth || 380),
        text: 'continue_with',
      });
      setStatus('ready');
    };

    if (window.google?.accounts?.id) {
      renderButton();
      return;
    }

    const existing = document.querySelector('script[data-kx-google-gsi="true"]');
    if (existing) {
      existing.addEventListener('load', renderButton, { once: true });
      return () => existing.removeEventListener('load', renderButton);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.kxGoogleGsi = 'true';
    script.onload = renderButton;
    script.onerror = () => setStatus('error');
    document.head.appendChild(script);
  }, [clientId, googleLogin, navigate, next, notify]);

  if (status === 'missing') {
    return (
      <button
        type="button"
        className="googleSetupBtn"
        onClick={() => notify('Add VITE_GOOGLE_CLIENT_ID in .env to enable real Google Sign-In', 'error')}
      >
        <span className="googleG">G</span> Continue with Google
      </button>
    );
  }

  if (status === 'error') return <div className="googleAuthHint">Google Sign-In could not load. Check your internet connection.</div>;

  return <div className="googleButtonWrap"><div ref={buttonRef}/>{status === 'loading' && <span>Loading Google Sign-In…</span>}</div>;
}
