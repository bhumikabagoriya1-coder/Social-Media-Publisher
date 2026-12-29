import React, { useMemo, useRef } from 'react';
import { Image, Video, Upload } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';

export default function MediaPickerModal({ open, onClose, type = 'image', onSelect }) {
  const { media, addMedia } = useApp();
  const inputRef = useRef(null);
  const filtered = useMemo(() => media.filter((item) => item.type?.startsWith(type)), [media, type]);
  const isImage = type === 'image';

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const item = await addMedia(file);
    onSelect?.(item);
    onClose?.();
    event.target.value = '';
  };

  return (
    <Modal open={open} onClose={onClose} title={isImage ? 'Photo Gallery' : 'Video Gallery'} wide>
      <div className="modalBody">
      <div className="mediaPickerTop">
        <div>
          <strong>{isImage ? 'Choose a photo' : 'Choose a video'}</strong>
          <p>Select existing media or upload a new file.</p>
        </div>
        <input ref={inputRef} type="file" hidden accept={isImage ? 'image/*' : 'video/*'} onChange={upload}/>
        <button className="primaryBtn" onClick={() => inputRef.current?.click()}><Upload size={16}/>Upload {isImage ? 'photo' : 'video'}</button>
      </div>
      {filtered.length ? (
        <div className="pickerGrid">
          {filtered.map((item) => (
            <button className="pickerItem" key={item.id} onClick={() => { onSelect?.(item); onClose?.(); }}>
              {isImage ? <img src={item.url} alt={item.name}/> : <video src={item.url} muted preload="metadata"/>}
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="pickerEmpty">
          {isImage ? <Image size={30}/> : <Video size={30}/>} 
          <strong>No {isImage ? 'photos' : 'videos'} in your gallery yet</strong>
          <p>Upload your first {isImage ? 'photo' : 'video'} to use it in this post.</p>
        </div>
      )}
      </div>
    </Modal>
  );
}
