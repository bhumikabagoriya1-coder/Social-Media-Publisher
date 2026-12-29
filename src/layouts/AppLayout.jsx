import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, CalendarDays, Images, BarChart3, Users, Settings, Bell, Search, ChevronDown, FileText, Clock3, UserRound, CreditCard, HelpCircle, LogOut, Menu, Sparkles } from 'lucide-react';
import Brand from '../components/Brand';
import ThemeToggle from '../components/ThemeToggle';
import { useApp } from '../context/AppContext';

const nav = [
  ['Dashboard','/app/dashboard',LayoutDashboard], ['Create','/app/create',PlusCircle], ['AI Content Studio','/app/ai-studio',Sparkles], ['Calendar','/app/calendar',CalendarDays], ['Gallery','/app/media',Images], ['Analytics','/app/analytics',BarChart3], ['Accounts','/app/accounts',Users], ['Posts','/app/posts',FileText], ['Queue','/app/queue',Clock3], ['Team','/app/team',UserRound],
];

export default function AppLayout(){
 const {user,logout}=useApp(); const navg=useNavigate(); const [mobile,setMobile]=useState(false); const [menu,setMenu]=useState(false);
 const doLogout=()=>{logout();navg('/login')};
 return <div className="appShell">
   <aside className={`sidebar ${mobile?'open':''}`}><Brand/><button className="primaryBtn full" onClick={()=>{navg('/app/create');setMobile(false)}}><PlusCircle size={18}/>Create Post</button><nav>{nav.map(([label,path,Icon])=><NavLink key={path} to={path} onClick={()=>setMobile(false)} className={({isActive})=>`navItem ${isActive?'active':''}`}><Icon size={18}/>{label}</NavLink>)}</nav><div className="sidebarBottom"><NavLink className="navItem" to="/app/settings"><Settings size={18}/>Settings</NavLink><NavLink className="navItem" to="/app/help"><HelpCircle size={18}/>Help Center</NavLink><button className="navItem logoutBtn" onClick={doLogout}><LogOut size={18}/>Logout</button></div></aside>
   <main className="mainArea"><header className="topbar"><button className="mobileMenu iconBtn" onClick={()=>setMobile(!mobile)}><Menu size={20}/></button><div className="workspaceLabel"><span>Workspace</span><button>{user?.workspace || 'My Workspace'}<ChevronDown size={15}/></button></div><div className="topActions"><div className="searchBox"><Search size={16}/><input placeholder="Search workspace..."/></div><ThemeToggle/><button className="iconBtn" onClick={()=>navg('/app/notifications')}><Bell size={18}/><i/></button><div className="profileMenuWrap"><button className="profileChip" onClick={()=>setMenu(!menu)}><span>{(user?.name||'A').slice(0,2).toUpperCase()}</span><ChevronDown size={14}/></button>{menu&&<div className="profileDropdown"><button onClick={()=>navg('/app/profile')}><UserRound size={16}/>Profile</button><button onClick={()=>navg('/app/billing')}><CreditCard size={16}/>Billing</button><button onClick={doLogout}><LogOut size={16}/>Logout</button></div>}</div></div></header><div className="pageContent"><Outlet/></div></main>
 </div>
}
