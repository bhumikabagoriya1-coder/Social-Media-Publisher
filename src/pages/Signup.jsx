import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import Captcha from '../components/Captcha';
import GoogleSignIn from '../components/GoogleSignIn';

export default function Signup(){
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [pass,setPass]=useState('');
  const [captchaOk,setCaptchaOk]=useState(false);
  const {signup,notify}=useApp();
  const nav=useNavigate();
  const submit=e=>{
    e.preventDefault();
    if(!captchaOk){notify('Please complete the captcha first','error');return;}
    signup(name,email);nav('/onboarding');
  };
  return <div className="authCard">
    <span className="authKicker">START FREE</span>
    <h2>Create your KickStartX workspace</h2>
    <p>Start managing your channels from one place.</p>
    <GoogleSignIn next="/onboarding"/>
    <div className="authDivider"><span>or create with email</span></div>
    <form onSubmit={submit}>
      <label>Full name<div className="inputWrap"><User size={18}/><input required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></div></label>
      <label>Email<div className="inputWrap"><Mail size={18}/><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div></label>
      <label>Password<div className="inputWrap"><Lock size={18}/><input type="password" minLength="6" required value={pass} onChange={e=>setPass(e.target.value)} placeholder="Minimum 6 characters"/></div></label>
      <Captcha onValidChange={setCaptchaOk}/>
      <button className="primaryBtn full">Create account</button>
    </form>
    <p className="authFoot">Already have an account? <Link to="/login">Sign in</Link></p>
  </div>
}
