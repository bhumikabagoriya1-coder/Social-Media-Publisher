import React from 'react';
import { Outlet } from 'react-router-dom';
import Brand from '../components/Brand';
export default function AuthLayout(){ return <div className="authShell"><section className="authVisual"><Brand/><div><span className="eyebrow">ATHLETE & ACADEMIC UNITED GATEWAY</span><h1>Create once. Publish everywhere.</h1><p>Plan, create, schedule and manage KickStartX content across all your social channels from one clean workspace.</p><div className="miniGrid"><div><strong>8</strong><span>Platforms</span></div><div><strong>1</strong><span>Workspace</span></div><div><strong>∞</strong><span>Ideas</span></div></div></div></section><section className="authPanel"><Outlet/></section></div> }
