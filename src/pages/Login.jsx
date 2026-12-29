import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import Captcha from '../components/Captcha';
import GoogleSignIn from '../components/GoogleSignIn';

export default function Login(){
  const [email,setEmail]=useState('demo@kickstartx.app');
  const [password,setPassword]=useState('password');
  const [captchaOk,setCaptchaOk]=useState(false);
  const {login,notify}=useApp();
  const nav=useNavigate();
  const submit=e=>{
    e.preventDefault();
    if(!captchaOk){notify('Please complete the captcha first','error');return;}
    login(email);nav('/app/dashboard');
  };
  return <div className="authCard">
    <span className="authKicker">WELCOME BACK</span>
    <h2>Sign in to KickStartX</h2>
    <p>Manage all your social channels from one powerful workspace.</p>
    <GoogleSignIn next="/app/dashboard"/>
    <div className="authDivider"><span>or sign in with email</span></div>
    <form onSubmit={submit}>
      <label>Email<div className="inputWrap"><Mail size={18}/><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></div></label>
      <label>Password<div className="inputWrap"><Lock size={18}/><input type="password" required value={password} onChange={e=>setPassword(e.target.value)} /></div></label>
      <Captcha onValidChange={setCaptchaOk}/>
      <div className="formRow"><label className="checkLabel"><input type="checkbox"/> Remember me</label><Link to="/forgot-password">Forgot password?</Link></div>
      <button className="primaryBtn full">Sign in</button>
    </form>
    <p className="authFoot">New here? <Link to="/signup">Create an account</Link></p>
  </div>
}
