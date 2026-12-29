import React,{useMemo,useRef,useState} from 'react';
import {Image,Video,Smile,Hash,Clock3,Sparkles,Send,Images,MoreHorizontal} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import PlatformBadge from '../components/PlatformBadge';
import MediaPickerModal from '../components/MediaPickerModal';
import {useApp} from '../context/AppContext';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function getMediaFile(media) {
  if (media?.file instanceof File) {
    return media.file;
  }
  if (!media?.url) {
    throw new Error('Choose an image or video before publishing.');
  }

  const response = await fetch(media.url);
  if (!response.ok) {
    throw new Error('Could not load the selected media. Please upload it again.');
  }

  const blob = await response.blob();
  return new File([blob], media.name || 'media', {
    type: media.type || blob.type || 'application/octet-stream',
  });
}

async function publishToN8n({ caption, file, platforms }) {
  const formData = new FormData();

  formData.append("caption", caption);
  formData.append("platforms", JSON.stringify(platforms));

  formData.append("media", file, file.name);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/publish`, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Publishing backend is unavailable at ${API_BASE_URL}. Start it with "npm run server".`);
    }
    throw error;
  }

  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error || result.n8nResponse || "Failed to trigger the n8n workflow.");
  }

  return result;
}

export default function CreatePost(){
  const {accounts,savePost,addMedia,user,notify,toggleAccount}=useApp();
  const connected=accounts.filter(a=>a.connected);
  const [selected,setSelected]=useState([]);
  const [caption,setCaption]=useState('');
  const [schedule,setSchedule]=useState('');
  const [preview,setPreview]=useState(connected[0]?.id||'instagram');
  const [media,setMedia]=useState(null);
  const [picker,setPicker]=useState(null);
  const [submitting,setSubmitting]=useState(false);
  const fileRef=useRef();
  const selectedAccount=useMemo(()=>accounts.find(a=>a.id===preview&&selected.includes(a.id))||accounts.find(a=>selected.includes(a.id)),[accounts,preview,selected]);
  const displayName=user?.name||'KickStartX';
  const initials=displayName.slice(0,2).toUpperCase();
  const toggle=id=>{
    const next=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];
    setSelected(next);
    if(!selected.includes(id)&&selected.length===0)setPreview(id);
    if(selected.includes(id)&&preview===id)setPreview(next[0]||'');
  };
  const togglePlatform = account => {
    if (!account.connected) {
      toggleAccount(account.id);
      toggle(account.id);
      return;
    }
    toggle(account.id);
  };
  const selectAllConnected=()=>{
    const ids=connected.map(account=>account.id);
    setSelected(ids);
    setPreview(ids[0]||'');
  };
  const clearSelection=()=>{
    setSelected([]);
    setPreview('');
  };
  const submit = async status => {
    if(submitting)return;
    if(!caption.trim())return notify('Please write a caption first.','error');
    if(!selected.length)return notify('Select at least one account.','error');
    if(status==='scheduled'&&!schedule)return notify('Choose a date and time first.','error');

    setSubmitting(true);
    try {
      if(status==='published'){
        const file = await getMediaFile(media);
        await publishToN8n({
          caption,
          file,
          platforms: selected,
        });
      }
      savePost({caption,platforms:selected,status,mediaId:media?.id||null,scheduledAt:status==='scheduled'&&schedule?new Date(schedule).toISOString():null});
      setCaption('');setMedia(null);
    }catch(error){
      notify(error.message||'Could not start publishing.','error');
    }finally{
      setSubmitting(false);
    }
  };
  const pick=async e=>{const f=e.target.files?.[0]; if(f){const item=await addMedia(f);if(item)setMedia(item)} e.target.value='';};
  const mediaPreview = media ? (media.type?.startsWith('video') ? <video className="previewImage previewVideo" src={media.url} controls/> : <img className="previewImage" src={media.url} alt="media"/>) : <div className="previewPlaceholder"><Images size={34}/><span>Media preview</span></div>;

  return <>
    <PageHeader title="Create Post" description="Create once and publish to multiple channels." action={<button className="secondaryBtn" disabled={submitting} onClick={()=>submit('draft')}>Save draft</button>}/>
    <div className="createGrid">
      <div className="stack">
        <section className="card">
          <div className="sectionHead"><div><h3>Select accounts</h3><p>Choose where this content should go. Only selected accounts are sent to n8n. WhatsApp chats use recipients configured in n8n; Status publishing needs a provider that supports it.</p></div><div className="selectionControls"><span className="pill">{selected.length} selected</span><button type="button" className="textBtn" disabled={!connected.length} onClick={selectAllConnected}>Select all connected</button><button type="button" className="textBtn" disabled={!selected.length} onClick={clearSelection}>Clear</button></div></div>
          <div className="platformGrid">{accounts.map(a=><button key={a.id} type="button" aria-pressed={selected.includes(a.id)} aria-label={a.connected?`${selected.includes(a.id)?'Deselect':'Select'} ${a.name}`:`Connect and select ${a.name} (demo)`} title={a.connected?undefined:'Connect and select (demo)'} onClick={()=>togglePlatform(a)} className={`platformTile ${selected.includes(a.id)?'selected':''} ${!a.connected?'connectRequired':''}`}><PlatformBadge platform={a}/><div><strong>{a.name}</strong><span>{a.connected?a.handle:'Connect & select (demo)'}</span></div><i>{selected.includes(a.id)?'✓':''}</i></button>)}</div>
        </section>
        <section className="card composerCard">
          <div className="composerTop"><div className="profileLine"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>Posting to {selected.length} accounts</span></div></div><button className="aiBtn" onClick={()=>setCaption(c=>c||'🚀 Big update from KickStartX! New opportunities are on the way for athletes and students. Stay tuned. #KickStartX #Athlete #Academic')}><Sparkles size={16}/>AI Assist</button></div>
          <textarea value={caption} onChange={e=>setCaption(e.target.value)} placeholder="What would you like to share?"/>
          <div className="toolRow">
            <div>
              <button className="composerTool" onClick={()=>setPicker('image')} title="Open photo gallery"><Image size={20}/><span>Photos</span></button>
              <button className="composerTool" onClick={()=>setPicker('video')} title="Open video gallery"><Video size={20}/><span>Videos</span></button>
              <button title="Emoji" onClick={()=>setCaption(c=>`${c} ✨`)}><Smile size={19}/></button>
              <button title="Hashtags" onClick={()=>setCaption(c=>`${c}${c?' ':''}#KickStartX #Athlete #Academic`)}><Hash size={19}/></button>
            </div><span>{caption.length} characters</span>
          </div>
          <div className="uploadZone" onClick={()=>fileRef.current?.click()}>
            <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={pick}/>
            {media ? <>{media.type?.startsWith('video')?<video src={media.url} muted/>:<img src={media.url} alt="preview"/>}<div><strong>{media.name}</strong><p>Click to replace media</p></div></> : <><div className="uploadIcon"><Images size={22}/></div><div><strong>Add photos or videos</strong><p>Upload directly, or use the Photos / Videos gallery buttons above</p></div><button type="button" className="secondaryBtn">Browse</button></>}
          </div>
        </section>
      </div>
      <aside className="stack">
        <section className="card"><div className="sectionHead"><h3>Post preview</h3><select value={preview} onChange={e=>setPreview(e.target.value)}>{selected.map(id=>{const a=accounts.find(x=>x.id===id);return a?<option value={id} key={id}>{a.name}</option>:null})}</select></div><div className="socialPreview"><div className="previewUser"><div className="avatar">{initials}</div><div className="grow"><strong>{displayName}</strong><span>Just now · {selectedAccount?.name||'Preview'}</span></div><MoreHorizontal size={18}/></div><p className="previewText">{caption||'Your post preview will appear here...'}</p>{mediaPreview}<div className="previewActions"><span>♡ Like</span><span>○ Comment</span><span>↗ Share</span></div></div></section>
        <section className="card"><h3>Publishing</h3><label className="fieldLabel">Schedule date & time<input type="datetime-local" value={schedule} onChange={e=>setSchedule(e.target.value)}/></label><button className="secondaryBtn full" disabled={submitting} onClick={()=>submit('scheduled')}><Clock3 size={17}/>Schedule Post</button><button className="primaryBtn full topGap" disabled={submitting} onClick={()=>submit('published')}><Send size={17}/>{submitting?'Starting workflow...':'Publish Now'}</button></section>
      </aside>
    </div>
    <MediaPickerModal open={!!picker} type={picker||'image'} onClose={()=>setPicker(null)} onSelect={setMedia}/>
  </>;
}
