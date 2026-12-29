import React,{useMemo,useRef,useState} from 'react';
import {Images,Upload,Image,Video,Play} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import {useApp} from '../context/AppContext';

export default function Media(){
  const {media,addMedia}=useApp();
  const ref=useRef();
  const [filter,setFilter]=useState('all');
  const [active,setActive]=useState(null);
  const pick=async e=>{for(const file of [...(e.target.files||[])]) await addMedia(file);e.target.value='';};
  const visible=useMemo(()=>media.filter(m=>filter==='all'||m.type?.startsWith(filter)),[media,filter]);
  return <>
    <PageHeader title="Gallery" description="Your clickable photo and video gallery." action={<><input type="file" accept="image/*,video/*" multiple hidden ref={ref} onChange={pick}/><button className="primaryBtn" onClick={()=>ref.current?.click()}><Upload size={17}/>Upload media</button></>}/>
    <div className="mediaTabs">
      <button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}><Images size={17}/>All media</button>
      <button className={filter==='image'?'active':''} onClick={()=>setFilter('image')}><Image size={17}/>Photos</button>
      <button className={filter==='video'?'active':''} onClick={()=>setFilter('video')}><Video size={17}/>Videos</button>
    </div>
    {visible.length?<div className="mediaGrid">{visible.map(m=><button className="card mediaCard mediaCardButton" key={m.id} onClick={()=>setActive(m)}>{m.type?.startsWith('image')?<img src={m.url} alt={m.name}/>:<div className="videoTile"><video src={m.url} muted preload="metadata"/><span><Play size={22} fill="currentColor"/></span></div>}<strong>{m.name}</strong><span>{Math.max(1,Math.round(m.size/1024))} KB · Click to open</span></button>)}</div>:<section className="card"><EmptyState icon={filter==='video'?Video:Images} title={`No ${filter==='video'?'videos':filter==='image'?'photos':'media'} yet`} text="Upload photos or videos and reuse them while creating posts." action={<button className="primaryBtn" onClick={()=>ref.current?.click()}>Upload first file</button>}/></section>}
    <Modal open={!!active} onClose={()=>setActive(null)} title={active?.name||'Media preview'} wide>
      <div className="modalBody">
      {active && <div className="mediaLightbox">{active.type?.startsWith('image')?<img src={active.url} alt={active.name}/>:<video src={active.url} controls autoPlay/>}<div><strong>{active.name}</strong><span>{active.type}</span></div></div>}
      </div>
    </Modal>
  </>;
}
