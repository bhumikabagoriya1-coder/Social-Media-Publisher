import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { platforms } from '../data/platforms';

const AppContext = createContext(null);
const read = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};
const persist = (key, value) => localStorage.setItem(key, JSON.stringify(value));

const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => read('kx_user', null));
  const [accounts, setAccounts] = useState(() => {
    const fallback = platforms.map((p, i) => ({ ...p, connected: i < 3, handle: i < 3 ? '@kickstartx' : '' }));
    const saved = read('kx_accounts', fallback);
    return platforms.map((platform, i) => {
      const stored = saved.find((item) => item.id === platform.id);
      return { ...platform, ...(stored || { connected: i < 3, handle: i < 3 ? '@kickstartx' : '' }) };
    });
  });
  const [posts, setPosts] = useState(() => read('kx_posts', [
    { id: 1, caption: 'Welcome to KickStartX ✨ Athlete & Academic United Gateway.', platforms: ['instagram', 'facebook'], status: 'published', scheduledAt: null, createdAt: new Date().toISOString() },
    { id: 2, caption: 'New opportunity update for our community', platforms: ['linkedin', 'twitter'], status: 'scheduled', scheduledAt: new Date(Date.now()+86400000).toISOString(), createdAt: new Date().toISOString() },
  ]));
  const [media, setMedia] = useState(() => read('kx_media', []));
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => read('kx_theme', 'light'));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    persist('kx_theme', theme);
  }, [theme]);

  const notify = (message, tone='success') => {
    const id = Date.now();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  };

  const login = (email) => {
    const next = { name: 'KickStartX Admin', email, workspace: 'KickStartX' };
    setUser(next); persist('kx_user', next); notify('Logged in successfully');
  };
  const signup = (name, email) => {
    const next = { name: name || 'KickStartX Admin', email, workspace: 'KickStartX' };
    setUser(next); persist('kx_user', next); notify('Account created');
  };
  const googleLogin = (profile) => {
    const next = { name: profile.name || 'KickStartX User', email: profile.email, picture: profile.picture || '', workspace: 'KickStartX', provider: 'google' };
    setUser(next); persist('kx_user', next); notify('Signed in with Google');
  };
  const logout = () => { setUser(null); localStorage.removeItem('kx_user'); };

  const toggleAccount = (id) => {
    const next = accounts.map((a) => a.id === id ? { ...a, connected: !a.connected, handle: !a.connected ? '@kickstartx' : '' } : a);
    setAccounts(next); persist('kx_accounts', next); notify('Account connection updated');
  };

  const savePost = (post) => {
    const item = { ...post, id: Date.now(), createdAt: new Date().toISOString() };
    const next = [item, ...posts];
    setPosts(next); persist('kx_posts', next); notify(post.status === 'published' ? 'Publishing workflow triggered' : post.status === 'scheduled' ? 'Post saved locally; scheduling is not connected' : 'Draft saved');
    return item;
  };

  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark');

  const addMedia = async (file) => {
    try {
      const canPersist = file.size <= 1500000;
      const url = canPersist ? await fileToDataUrl(file) : URL.createObjectURL(file);
      const item = {
  id: Date.now() + Math.random(),
  name: file.name,
  type: file.type || 'application/octet-stream',
  size: file.size,
  url,
  file,
  persistent: canPersist
};
      setMedia((current) => {
        const next = [item, ...current];
        try { persist('kx_media', next.filter((x) => x.persistent !== false)); } catch { /* keep media available for this browser session */ }
        return next;
      });
      notify(canPersist ? 'Media added to gallery' : 'Large media added for this session');
      return item;
    } catch {
      notify('Could not read that media file', 'error');
      return null;
    }
  };

  const value = useMemo(() => ({ user, accounts, posts, media, toasts, theme, toggleTheme, login, signup, googleLogin, logout, toggleAccount, savePost, addMedia, notify }), [user, accounts, posts, media, toasts, theme]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
