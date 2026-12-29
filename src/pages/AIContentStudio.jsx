import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Check, CheckCircle2, ChevronDown, Clock3, Copy, Edit3, FileText,
  Filter, Hash, Instagram, Lightbulb, ListFilter, LoaderCircle, MessageSquareText,
  Plus, RefreshCw, Search, Send, Sparkles, ThumbsDown, WandSparkles, X,
  ImagePlus, Users, Palette, Type, Upload, SlidersHorizontal
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { aiContentTopics, aiContentTopicStats } from '../data/aiContentTopics';
import '../ai-content-studio.css';

const STORAGE_KEY = 'kx_ai_studio_items_v1';
const readItems = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
};
const saveItems = (items) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* browser storage may be full */ }
};
const formats = [
  { id: 'post', label: 'Single post', hint: 'One strong visual + caption' },
  { id: 'carousel', label: 'Carousel', hint: 'Multi-slide educational story' },
  { id: 'reel', label: 'Reel', hint: 'Short-form video script' },
];
const tones = ['Professional', 'Educational', 'Conversational', 'Bold & opinionated', 'Inspirational', 'Funny'];
const languages = ['English', 'Hindi', 'Hinglish'];
const objectives = ['Educate audience', 'Build authority', 'Drive engagement', 'Promote a product', 'Explain a trend', 'Share breaking news'];
const makeId = () => `ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const prettyDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function unwrapGeneratedDraft(result) {
  const seen = new Set();
  function findDraft(value) {
    if (!value || typeof value !== 'object' || seen.has(value)) return null;
    seen.add(value);
    if (Array.isArray(value)) {
      for (const entry of value) {
        const found = findDraft(entry);
        if (found) return found;
      }
      return null;
    }
    if (value.platformCopy || value.mediaGeneration || value.media_generation || value.requestId) return value;
    for (const key of ['data', 'json', 'body', 'result', 'output']) {
      if (value[key] !== undefined) {
        const found = findDraft(value[key]);
        if (found) return found;
      }
    }
    return null;
  }
  return findDraft(result?.data ?? result) || null;
}

function imageDataUriFromDraft(generated) {
  const seen = new Set();
  function find(value) {
    if (!value || typeof value !== 'object' || seen.has(value)) return '';
    seen.add(value);
    if (typeof value.imageDataUri === 'string' && value.imageDataUri.trim()) return value.imageDataUri.trim();
    if (typeof value.imageBase64 === 'string' && value.imageBase64.trim()) {
      const base64 = value.imageBase64.trim().replace(/^data:image\/[^;]+;base64,/i, '');
      return `data:image/jpeg;base64,${base64}`;
    }
    if (typeof value.b64_json === 'string' && value.b64_json.trim()) return `data:image/png;base64,${value.b64_json.trim()}`;
    for (const key of ['mediaGeneration', 'media_generation', 'data', 'json', 'body', 'result', 'output']) {
      if (value[key] !== undefined) {
        const found = find(value[key]);
        if (found) return found;
      }
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        const found = find(entry);
        if (found) return found;
      }
    }
    return '';
  }
  return find(generated);
}

async function dataUriToFile(dataUri, filename = 'generated-ai-content.jpg') {
  const response = await fetch(dataUri);
  if (!response.ok) throw new Error('Could not prepare the generated image for publishing.');
  const blob = await response.blob();
  return new File([blob], filename, { type: blob.type || 'image/jpeg' });
}

async function publishGeneratedContent({ caption, imageDataUri, platforms }) {
  if (!imageDataUri) throw new Error('Generated image is missing. Cannot publish.');
  const file = await dataUriToFile(imageDataUri);
  const formData = new FormData();
  formData.append('caption', caption);
  formData.append('platforms', JSON.stringify(platforms));
  formData.append('media', file, file.name);
  const response = await fetch(`${API_BASE_URL}/api/publish`, { method: 'POST', body: formData });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || result.n8nResponse || 'Publishing workflow failed.');
  return result;
}

async function fileToReference(file) {
  if (!file) return null;
  if (!file.type.startsWith('image/')) throw new Error('Please select an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Reference image must be 12 MB or smaller.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      mimeType: file.type,
      dataUri: String(reader.result),
    });
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function ReferenceUpload({ value, onChange, label = 'Upload reference image', hint = 'PNG, JPG or WEBP · up to 12 MB' }) {
  return <div className="ais-reference-upload">
    <label className="ais-reference-drop">
      <ImagePlus size={23}/>
      <strong>{value?.name || label}</strong>
      <small>{value ? 'Click to replace this image' : hint}</small>
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try { onChange(await fileToReference(file)); }
        catch (error) { window.dispatchEvent(new CustomEvent('ais-upload-error', { detail: error.message })); }
        event.target.value = '';
      }}/>
    </label>
    {value?.dataUri && <div className="ais-reference-thumb"><img src={value.dataUri} alt="Reference preview"/><button type="button" aria-label="Remove reference image" onClick={() => onChange(null)}><X size={14}/></button></div>}
  </div>;
}

function StatusPill({ status }) {
  const labels = { draft: 'Draft', pending: 'Needs review', approved: 'Approved', rejected: 'Rejected' };
  return <span className={`ais-status ais-status-${status}`}>{labels[status] || status}</span>;
}

export default function AIContentStudio() {
  const { accounts, user, savePost, notify } = useApp();
  const [items, setItems] = useState(readItems);
  const [activeTab, setActiveTab] = useState('create');
  const [category, setCategory] = useState('AI Tools & Artificial Intelligence');
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subtopic, setSubtopic] = useState('AI tools & platforms');
  const [subtopicSearch, setSubtopicSearch] = useState('');
  const [customKeywords, setCustomKeywords] = useState('');
  const [initialReference, setInitialReference] = useState(null);
  const [initialReferenceUse, setInitialReferenceUse] = useState('subject');
  const [imageType, setImageType] = useState('photorealistic');
  const [visualStyle, setVisualStyle] = useState('premium-commercial');
  const [posterHeadline, setPosterHeadline] = useState('');
  const [posterSubheadline, setPosterSubheadline] = useState('');
  const [posterOffer, setPosterOffer] = useState('');
  const [posterCta, setPosterCta] = useState('');
  const [posterBrandDetails, setPosterBrandDetails] = useState('');
  const [posterTextStyle, setPosterTextStyle] = useState('auto-premium');
  const [posterTextPlacement, setPosterTextPlacement] = useState('auto');
  const [editMode, setEditMode] = useState('combine');
  const [editPrompt, setEditPrompt] = useState('');
  const [editReference, setEditReference] = useState(null);
  const [overlayHeadline, setOverlayHeadline] = useState('');
  const [overlaySubheadline, setOverlaySubheadline] = useState('');
  const [overlayCta, setOverlayCta] = useState('');

  const [format, setFormat] = useState('carousel');
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState('Educational');
  const [objective, setObjective] = useState('Educate audience');
  const [selectedPlatforms, setSelectedPlatforms] = useState(['instagram']);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editHashtags, setEditHashtags] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [searchHistory, setSearchHistory] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => saveItems(items), [items]);
  useEffect(() => {
    const onUploadError = (event) => notify(event.detail, 'error');
    window.addEventListener('ais-upload-error', onUploadError);
    return () => window.removeEventListener('ais-upload-error', onUploadError);
  }, [notify]);

  const categoryNames = useMemo(() => Object.keys(aiContentTopics), []);
  const currentTopics = aiContentTopics[category] || [];
  const filteredCategories = categoryNames.filter((name) => name.toLowerCase().includes(categorySearch.toLowerCase()));
  const filteredTopics = currentTopics.filter((item) => item.name.toLowerCase().includes(subtopicSearch.toLowerCase()));
  const connectedAccounts = accounts.filter((account) => account.connected);
  const activeItem = items.find((item) => item.id === editingId);
  const reviewItems = items.filter((item) => ['draft', 'pending'].includes(item.status));
  const historyItems = items.filter((item) => historyFilter === 'all' || item.status === historyFilter)
    .filter((item) => `${item.title} ${item.category} ${item.subtopic}`.toLowerCase().includes(searchHistory.toLowerCase()));

  const chooseCategory = (name) => {
    setCategory(name);
    setSubtopic(aiContentTopics[name]?.[0]?.name || '');
    setCategorySearch('');
    setCategoryOpen(false);
    setSubtopicSearch('');
  };

  const togglePlatform = (id) => {
    setSelectedPlatforms((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const buildDraft = (variant = 0, source = {}) => {
    const currentCategory = source.category ?? category;
    const topic = source.subtopic ?? subtopic ?? currentCategory;
    const currentFormat = source.format ?? format;
    const keyword = (source.customKeywords ?? customKeywords).trim();
    const currentPlatforms = source.platforms ?? selectedPlatforms;
    const currentLanguage = source.language ?? language;
    const currentTone = source.tone ?? tone;
    const currentObjective = source.objective ?? objective;
    const subject = keyword ? `${topic}: ${keyword}` : topic;
    const titleVariants = [
      `${topic}: what you should know right now`,
      `A practical guide to ${topic}`,
      `${topic} is changing — here's why it matters`,
    ];
    const captions = [
      `The conversation around ${subject} is moving fast.\n\nHere are 3 things worth understanding:\n1. What is changing — and why it matters.\n2. The practical opportunity for creators and businesses.\n3. What to watch next before making a decision.\n\nSave this post for your next update, and share your take in the comments.`,
      `Let's break down ${subject} without the noise.\n\nStart with the fundamentals, look at real-world use cases, and verify the claims before you act. The biggest opportunity is often not the headline — it's how people apply the change.\n\nWhat would you like us to explain next?`,
      `A useful way to think about ${subject}: focus on the problem it solves, who benefits, and what changes in practice.\n\nWe'll keep tracking the developments and sharing clear, actionable explainers. Follow for more technology and business insights.`,
    ];
    const tags = ['#AITools #Technology #Business #Innovation #DigitalTrends'];
    const script = currentFormat === 'reel'
      ? `Hook (0–3 sec): “Have you looked at ${topic} lately?”\n\nScene 1: Introduce the key update.\nScene 2: Explain one practical use case.\nScene 3: Share one takeaway.\n\nCTA: Follow for clear AI and technology updates.`
      : currentFormat === 'carousel'
        ? `Slide 1: ${titleVariants[variant % titleVariants.length]}\nSlide 2: The context in simple words\nSlide 3: The key development\nSlide 4: Practical use cases\nSlide 5: Opportunities and limitations\nSlide 6: What to watch next\nSlide 7: Save this guide + share your view`
        : '';
    return {
      id: makeId(), title: titleVariants[variant % titleVariants.length], category: currentCategory, subtopic: topic,
      customKeywords: keyword, format: currentFormat, language: currentLanguage, tone: currentTone, objective: currentObjective, platforms: currentPlatforms,
      caption: captions[variant % captions.length], hashtags: tags[0], script,
      status: 'pending', createdAt: new Date().toISOString(), version: variant + 1,
      demo: true,
    };
  };

  const generateDraft = async () => {
  if (!(subtopic.trim() || customKeywords.trim())) {
    return notify('Please type any topic or select a suggested subtopic.', 'error');
  }

  if (!selectedPlatforms.some(id =>
    connectedAccounts.some(account => account.id === id)
  )) {
    return notify('Select at least one connected social account.', 'error');
  }

  setBusy(true);

  try {
    const response = await fetch(`${API_BASE_URL}/api/ai-content-studio/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category,
        subtopic,
        customKeywords,
        format,
        language,
        tone,
        objective,
        platforms: selectedPlatforms,
        referenceImage: initialReference,
        referenceUse: initialReference ? initialReferenceUse : null,
        imageType,
        visualStyle,
        textOverlay: {
          headline: posterHeadline.trim(),
          subheadline: posterSubheadline.trim(),
          offer: posterOffer.trim(),
          cta: posterCta.trim(),
          brandDetails: posterBrandDetails.trim(),
          typographyStyle: posterTextStyle,
          placement: posterTextPlacement,
          exactText: true,
        },
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || 'Content generation failed.');
    }

    const generated = unwrapGeneratedDraft(result);
    const platformCopy = generated?.platformCopy || {};
    const firstPlatform = selectedPlatforms.find(id => platformCopy[id]?.caption) || Object.keys(platformCopy)[0];
    const platformContent = platformCopy[firstPlatform] || {};
    const caption = String(platformContent.caption || generated?.caption || generated?.content || '').trim();
    const media = generated?.mediaGeneration || generated?.media_generation || {};
    const imageDataUri = imageDataUriFromDraft(generated);

    if (!generated?.title || !caption) {
      throw new Error('n8n response is missing title or platform caption.');
    }
    if (!imageDataUri) {
      throw new Error('Pollinations did not return a usable image. The draft was not saved. Please regenerate.');
    }

    const hashtags = Array.isArray(platformContent.hashtags)
      ? platformContent.hashtags.join(' ')
      : String(platformContent.hashtags || generated?.hashtags || '').trim();

    const item = {
      ...buildDraft(0),
      ...generated,
      id: makeId(),
      category: generated.category || category,
      subtopic: generated.subtopic || subtopic,
      customKeywords: generated.customKeywords || customKeywords,
      format: generated.format || format,
      language: generated.language || language,
      tone: generated.tone || tone,
      objective: generated.objective || objective,
      platforms: generated.platforms || selectedPlatforms,
      title: generated.title,
      caption,
      hashtags,
      script: generated.script || generated.creative?.video?.voiceoverScript || '',
      status: 'pending',
      createdAt: generated.createdAt || new Date().toISOString(),
      requestId: generated.requestId,
      research: generated.research,
      platformCopy,
      creative: generated.creative,
      imageType,
      visualStyle,
      referenceImage: initialReference,
      referenceUse: initialReference ? initialReferenceUse : null,
      textOverlay: {
        headline: posterHeadline.trim(), subheadline: posterSubheadline.trim(),
        offer: posterOffer.trim(), cta: posterCta.trim(),
        brandDetails: posterBrandDetails.trim(), typographyStyle: posterTextStyle,
        placement: posterTextPlacement, exactText: true,
      },
      mediaGeneration: { ...media, imageDataUri },
      demo: false,
    };

    setItems(current => [item, ...current]);
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCaption(item.caption);
    setEditHashtags(item.hashtags);
    setActiveTab('review');

    notify('AI content received from n8n successfully.');
  } catch (error) {
    notify(error.message, 'error');
  } finally {
    setBusy(false);
  }
};

  const openEditor = (item) => {
    setEditingId(item.id); setEditTitle(item.title); setEditCaption(item.caption); setEditHashtags(item.hashtags || ''); setActiveTab('review');
  };
  const updateItem = (id, patch) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item));
  const saveEdits = () => {
    if (!activeItem) return;
    updateItem(activeItem.id, { title: editTitle.trim() || activeItem.title, caption: editCaption, hashtags: editHashtags, status: 'pending' });
    notify('Your edits have been saved.');
  };
  const regenerate = async () => {
    if (!activeItem || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/ai-content-studio/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: activeItem.category,
          subtopic: activeItem.subtopic,
          customKeywords: activeItem.customKeywords || '',
          format: activeItem.format,
          language: activeItem.language,
          tone: activeItem.tone,
          objective: activeItem.objective,
          platforms: activeItem.platforms || selectedPlatforms,
          imageType: activeItem.imageType || 'photorealistic',
          visualStyle: activeItem.visualStyle || 'premium-commercial',
          referenceImage: activeItem.referenceImage || null,
          referenceUse: activeItem.referenceUse || null,
          textOverlay: activeItem.textOverlay || null,
          regenerate: true,
          previousVersion: activeItem.version || 1,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Regeneration failed.');
      const generated = unwrapGeneratedDraft(result);
      const platformCopy = generated?.platformCopy || {};
      const firstPlatform = (activeItem.platforms || []).find(id => platformCopy[id]?.caption) || Object.keys(platformCopy)[0];
      const platformContent = platformCopy[firstPlatform] || {};
      const caption = String(platformContent.caption || generated?.caption || generated?.content || '').trim();
      const media = generated?.mediaGeneration || generated?.media_generation || {};
      const imageDataUri = imageDataUriFromDraft(generated);
      if (!generated?.title || !caption) throw new Error('n8n response is missing title or platform caption.');
      if (!imageDataUri) throw new Error('Pollinations did not return a usable image. The previous image was not replaced. Please regenerate again.');
      const hashtags = Array.isArray(platformContent.hashtags) ? platformContent.hashtags.join(' ') : String(platformContent.hashtags || generated?.hashtags || '').trim();
      updateItem(activeItem.id, { title: generated.title, caption, hashtags,
        script: generated.script || generated.creative?.video?.voiceoverScript || '',
        platformCopy, creative: generated.creative,
        imageType: activeItem.imageType, visualStyle: activeItem.visualStyle,
        textOverlay: activeItem.textOverlay,
        mediaGeneration: { ...media, imageDataUri },
        requestId: generated.requestId, research: generated.research,
        version: (activeItem.version || 1) + 1, status: 'pending' });
      setEditTitle(generated.title); setEditCaption(caption); setEditHashtags(hashtags);
      notify('A new AI image and caption have been generated.');
    } catch (error) {
      notify(error.message || 'Unable to regenerate content.', 'error');
    } finally { setBusy(false); }
  };
  const applyImageEdit = async () => {
    if (!activeItem || busy) return;
    if (editMode === 'combine' && !editReference) return notify('Upload a reference photo to combine with this image.', 'error');
    if (editMode === 'style' && !editReference) return notify('Upload a style reference image first.', 'error');
    if (editMode === 'prompt' && !editPrompt.trim()) return notify('Describe what you want the AI to change.', 'error');
    if (editMode === 'text' && ![overlayHeadline, overlaySubheadline, overlayCta].some(value => value.trim())) return notify('Enter at least one text element to place on the image.', 'error');

    setBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/ai-content-studio/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftId: activeItem.id,
          parentVersion: activeItem.version || 1,
          sourceImage: activeItem.mediaGeneration?.imageDataUri,
          editMode,
          referenceImage: editReference,
          editPrompt: editPrompt.trim(),
          textOverlay: {
            headline: overlayHeadline.trim(),
            subheadline: overlaySubheadline.trim(),
            cta: overlayCta.trim(),
            typographyStyle: posterTextStyle,
            placement: posterTextPlacement,
            exactText: true,
          },
          category: activeItem.category,
          subtopic: activeItem.subtopic,
          platforms: activeItem.platforms || [],
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Image editing workflow is not connected yet.');
      const edited = unwrapGeneratedDraft(result);
      const editedImage = imageDataUriFromDraft(edited);
      if (!editedImage) throw new Error('The edit workflow did not return an edited image.');
      const nextVersion = (activeItem.version || 1) + 1;
      updateItem(activeItem.id, {
        mediaGeneration: { ...(activeItem.mediaGeneration || {}), imageDataUri: editedImage, provider: edited?.mediaGeneration?.provider || 'AI Image Edit' },
        version: nextVersion,
        status: 'pending',
        editHistory: [...(activeItem.editHistory || []), {
          version: nextVersion,
          mode: editMode,
          prompt: editPrompt,
          createdAt: new Date().toISOString(),
        }],
      });
      setEditReference(null);
      notify('Edited image received. A new version has been saved.');
    } catch (error) {
      notify(error.message || 'Could not edit this image.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!activeItem) return;
    if (busy) return notify('Content generation or publishing is already in progress.', 'error');
    setBusy(true);
    try {
      const captionWithHashtags = `${editCaption.trim()}${editHashtags.trim() ? `\n\n${editHashtags.trim()}` : ''}`;
      const connectedPlatformIds = connectedAccounts.map(account => account.id);
      const publishingPlatforms = (activeItem.platforms || selectedPlatforms)
        .filter(platform => connectedPlatformIds.includes(platform));

      if (!publishingPlatforms.length) {
        throw new Error('No selected social account is currently connected. Connect an account and retry.');
      }

      await publishGeneratedContent({
        caption: captionWithHashtags,
        imageDataUri: activeItem.mediaGeneration?.imageDataUri,
        platforms: publishingPlatforms,
      });
      updateItem(activeItem.id, { title: editTitle.trim() || activeItem.title, caption: editCaption, hashtags: editHashtags, status: 'approved', approvedAt: new Date().toISOString() });
      savePost({
        caption: captionWithHashtags,
        platforms: publishingPlatforms,
        status: 'published',
        mediaId: null,
      });
      notify(`Approved and published to: ${publishingPlatforms.join(', ')}.`);
      setActiveTab('history'); setEditingId(null);
    } catch (error) {
      notify(error.message || 'Could not publish the approved content.', 'error');
    } finally { setBusy(false); }
  };
  const reject = () => {
    if (!activeItem) return;
    updateItem(activeItem.id, { status: 'rejected', rejectedAt: new Date().toISOString() });
    notify('Content rejected and saved in history.'); setActiveTab('history'); setEditingId(null);
  };
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); notify('Copied to clipboard.'); }
    catch { notify('Clipboard access is unavailable in this browser.', 'error'); }
  };

  return <div className="ais-page">
    <div className="ais-hero">
      <div className="ais-hero-copy">
        <div className="ais-eyebrow"><Sparkles size={14}/> AI-POWERED WORKSPACE</div>
        <h1>AI Content Studio</h1>
        <p>Discover topics, shape content ideas and review every draft before it goes anywhere.</p>
        <div className="ais-hero-tags"><span><CheckCircle2 size={14}/> Approval-first workflow</span><span><Instagram size={14}/> Instagram focused</span><span><ShieldIcon/> Manual control</span></div>
      </div>
      <div className="ais-hero-art"><div className="ais-orbit ais-orbit-one"/><div className="ais-orbit ais-orbit-two"/><div className="ais-spark-card"><WandSparkles size={28}/><strong>Ideas to impact</strong><small>One workflow. Your approval.</small></div></div>
    </div>

    <div className="ais-stats">
      <div className="ais-stat"><span>Total ideas</span><strong>{items.length}</strong><small>Saved in this browser</small></div>
      <div className="ais-stat"><span>Needs review</span><strong>{items.filter(x => x.status === 'pending' || x.status === 'draft').length}</strong><small>Waiting for your decision</small></div>
      <div className="ais-stat"><span>Approved</span><strong>{items.filter(x => x.status === 'approved').length}</strong><small>Published to selected accounts</small></div>
      <div className="ais-stat"><span>Focus topics</span><strong>{aiContentTopicStats.mainCategories}</strong><small>{aiContentTopicStats.subtopics} suggested subtopics · unlimited custom topics</small></div>
    </div>

    <div className="ais-tabs" role="tablist" aria-label="AI content studio sections">
      <button className={activeTab === 'create' ? 'active' : ''} onClick={() => setActiveTab('create')}><Plus size={16}/> Create content</button>
      <button className={activeTab === 'review' ? 'active' : ''} onClick={() => setActiveTab('review')}><Edit3 size={16}/> Review <span>{reviewItems.length}</span></button>
      <button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}><Clock3 size={16}/> Content history</button>
    </div>

    {activeTab === 'create' && <div className="ais-create-grid">
      <section className="ais-panel ais-form-panel">
        <div className="ais-panel-heading"><div><span className="ais-step">STEP 01</span><h2>Choose your content direction</h2><p>Choose a suggested category or describe any topic, profession, interest or idea.</p></div><span className="ais-focus-chip"><Sparkles size={13}/> All topics welcome</span></div>
        <div className="ais-field">
          <label htmlFor="ais-category-search">Main category <b>*</b></label>
          <div className="ais-category-wrap">
            <div className="ais-input-icon"><Search size={17}/><input id="ais-category-search" value={categoryOpen ? categorySearch : category} onFocus={() => { setCategoryOpen(true); setCategorySearch(''); }} onChange={(e) => { setCategorySearch(e.target.value); setCategoryOpen(true); }} placeholder={`Search ${aiContentTopicStats.mainCategories} categories or type your own...`} autoComplete="off"/><button type="button" aria-label="Toggle category list" onClick={() => setCategoryOpen(v => !v)}><ChevronDown size={17}/></button></div>
            {categoryOpen && <><button className="ais-click-away" aria-label="Close category menu" onClick={() => setCategoryOpen(false)}/><div className="ais-category-menu">{filteredCategories.length ? filteredCategories.map((name) => <button type="button" key={name} className={name === category ? 'selected' : ''} onClick={() => chooseCategory(name)}><span>{name}</span>{name === category && <Check size={16}/>}</button>) : <div className="ais-no-results">No category found. Use “General / Any Topic” and type your own topic below.</div>}</div></>}
          </div>
          <small>The directory covers many interests. You can also use any topic that is not listed.</small>
        </div>
        <div className="ais-field">
          <label htmlFor="ais-subtopic">Subtopic <b>*</b></label>
          <div className="ais-input-icon"><Search size={17}/><input value={subtopicSearch || subtopic} onChange={(e) => { setSubtopicSearch(e.target.value); setSubtopic(e.target.value); }} onFocus={() => setSubtopicSearch('')} placeholder="Search or type any topic..." list="ais-subtopic-options"/><datalist id="ais-subtopic-options">{filteredTopics.map(t => <option key={t.name} value={t.name}/>)}</datalist></div>
          {subtopicSearch && filteredTopics.length > 0 && <div className="ais-topic-suggestions">{filteredTopics.slice(0, 8).map(t => <button key={t.name} type="button" onClick={() => { setSubtopic(t.name); setSubtopicSearch(''); }}>{t.name}<span className={`ais-priority ais-priority-${(t.priority || 'medium').toLowerCase()}`}>{t.priority}</span></button>)}</div>}
          <small>{currentTopics.length} suggested subtopics. You can also type any topic not listed above.</small>
        </div>
        <div className="ais-field"><label htmlFor="ais-keywords">Custom keywords <span>Optional</span></label><div className="ais-input-icon"><Hash size={17}/><input id="ais-keywords" value={customKeywords} onChange={e => setCustomKeywords(e.target.value)} placeholder="Type any topic, niche, profession, place, event or idea — no fixed limits"/></div><small>Optional extra details, keywords, names, locations or a specific angle.</small></div>
        <div className="ais-divider"/>
        <div className="ais-panel-heading compact"><div><span className="ais-step">OPTIONAL</span><h2>Add a reference image</h2><p>Guide the first generation with a person, product, subject or visual style.</p></div></div>
        <ReferenceUpload value={initialReference} onChange={setInitialReference}/>
        {initialReference && <div className="ais-field"><label htmlFor="ais-reference-use">How should AI use this reference?</label><select id="ais-reference-use" value={initialReferenceUse} onChange={e => setInitialReferenceUse(e.target.value)}><option value="subject">Use the subject / person / product</option><option value="style">Follow its visual style and colors</option><option value="composition">Use its composition as inspiration</option><option value="combine">Combine this subject into the requested scene</option></select><small>Reference is optional. Without it, generation works as before.</small></div>}
        <div className="ais-divider"/>
        <div className="ais-panel-heading compact"><div><span className="ais-step">IMAGE SETTINGS</span><h2>Choose image type and visual style</h2><p>Guide the visual result. You can still describe anything in custom keywords.</p></div></div>
        <div className="ais-two-fields">
          <div className="ais-field"><label htmlFor="ais-image-type">Image type</label><select id="ais-image-type" value={imageType} onChange={e => setImageType(e.target.value)}>
            <option value="photorealistic">Photorealistic photography</option><option value="product">Product photography</option><option value="fashion">Fashion / model campaign</option><option value="festival">Festival / cultural creative</option><option value="real-estate">Real estate / architecture</option><option value="food">Food / cafe photography</option><option value="portrait">Portrait / lifestyle</option><option value="illustration">Illustrative / graphic artwork</option><option value="poster">Promotional poster background</option><option value="custom">Custom / let AI decide</option>
          </select></div>
          <div className="ais-field"><label htmlFor="ais-visual-style">Visual direction</label><select id="ais-visual-style" value={visualStyle} onChange={e => setVisualStyle(e.target.value)}>
            <option value="premium-commercial">Premium commercial</option><option value="cinematic">Cinematic</option><option value="minimal-clean">Minimal and clean</option><option value="luxury-editorial">Luxury editorial</option><option value="vibrant-festival">Vibrant festive</option><option value="natural-realistic">Natural realistic</option><option value="bold-modern">Bold modern graphic</option><option value="custom">Custom prompt direction</option>
          </select></div>
        </div>
        <div className="ais-divider"/>
        <div className="ais-panel-heading compact"><div><span className="ais-step">OPTIONAL POSTER CONTENT</span><h2>Add exact text for the image</h2><p>Enter the wording you want on the visual. Leave blank if you only need a clean image.</p></div></div>
        <div className="ais-field"><label htmlFor="ais-poster-headline">Main headline</label><input id="ais-poster-headline" value={posterHeadline} onChange={e => setPosterHeadline(e.target.value)} placeholder="Example: HAPPY DHANTERAS"/></div>
        <div className="ais-two-fields">
          <div className="ais-field"><label htmlFor="ais-poster-subheadline">Supporting text</label><input id="ais-poster-subheadline" value={posterSubheadline} onChange={e => setPosterSubheadline(e.target.value)} placeholder="Example: Celebrate prosperity"/></div>
          <div className="ais-field"><label htmlFor="ais-poster-offer">Offer / highlight</label><input id="ais-poster-offer" value={posterOffer} onChange={e => setPosterOffer(e.target.value)} placeholder="Example: UP TO 50% OFF"/></div>
        </div>
        <div className="ais-two-fields">
          <div className="ais-field"><label htmlFor="ais-poster-cta">CTA</label><input id="ais-poster-cta" value={posterCta} onChange={e => setPosterCta(e.target.value)} placeholder="Example: Visit us today"/></div>
          <div className="ais-field"><label htmlFor="ais-poster-brand">Brand / address details</label><input id="ais-poster-brand" value={posterBrandDetails} onChange={e => setPosterBrandDetails(e.target.value)} placeholder="Brand name, address, phone..."/></div>
        </div>
        <div className="ais-two-fields">
          <div className="ais-field"><label htmlFor="ais-poster-text-style">Typography direction</label><select id="ais-poster-text-style" value={posterTextStyle} onChange={e => setPosterTextStyle(e.target.value)}><option value="auto-premium">AI choose premium style</option><option value="luxury-gold">Luxury gold / metallic</option><option value="bold-modern">Bold modern</option><option value="elegant-serif">Elegant serif</option><option value="festive-decorative">Festive decorative</option><option value="minimal-clean">Minimal clean</option></select></div>
          <div className="ais-field"><label htmlFor="ais-poster-placement">Text placement</label><select id="ais-poster-placement" value={posterTextPlacement} onChange={e => setPosterTextPlacement(e.target.value)}><option value="auto">AI choose best placement</option><option value="top">Top</option><option value="center">Center</option><option value="bottom">Bottom</option><option value="left">Left side</option><option value="right">Right side</option></select></div>
        </div>
        <div className="ais-divider"/>
        <div className="ais-panel-heading compact"><div><span className="ais-step">STEP 02</span><h2>Define the output</h2><p>Choose how the idea should be presented.</p></div></div>
        <div className="ais-field"><label>Content format</label><div className="ais-format-grid">{formats.map(f => <button type="button" key={f.id} className={format === f.id ? 'selected' : ''} onClick={() => setFormat(f.id)}><span className="ais-format-icon">{f.id === 'post' ? <FileText size={19}/> : f.id === 'carousel' ? <ListFilter size={19}/> : <MessageSquareText size={19}/>}</span><strong>{f.label}</strong><small>{f.hint}</small>{format === f.id && <CheckCircle2 size={17} className="ais-format-check"/>}</button>)}</div></div>
        <div className="ais-two-fields"><div className="ais-field"><label htmlFor="ais-language">Language</label><select id="ais-language" value={language} onChange={e => setLanguage(e.target.value)}>{languages.map(x => <option key={x}>{x}</option>)}</select></div><div className="ais-field"><label htmlFor="ais-tone">Tone of voice</label><select id="ais-tone" value={tone} onChange={e => setTone(e.target.value)}>{tones.map(x => <option key={x}>{x}</option>)}</select></div></div>
        <div className="ais-field"><label htmlFor="ais-objective">Content objective</label><select id="ais-objective" value={objective} onChange={e => setObjective(e.target.value)}>{objectives.map(x => <option key={x}>{x}</option>)}</select></div>
      </section>

      <aside className="ais-side-stack">
        <section className="ais-panel">
          <div className="ais-panel-heading"><div><span className="ais-step">STEP 03</span><h2>Choose platforms</h2><p>Where should this content be prepared for?</p></div><span className="ais-count-pill">{selectedPlatforms.length} selected</span></div>
          <div className="ais-platform-list">{accounts.map(account => <button type="button" key={account.id} disabled={!account.connected} className={`ais-platform-option ${selectedPlatforms.includes(account.id) ? 'selected' : ''} ${!account.connected ? 'disabled' : ''}`} onClick={() => togglePlatform(account.id)}><span className="ais-platform-mark" style={{ '--platform-color': account.color || '#635bff' }}>{account.short || account.name?.slice(0, 2)}</span><span className="ais-platform-name"><strong>{account.name}</strong><small>{account.connected ? (account.handle || 'Connected account') : 'Connect in Accounts first'}</small></span><span className="ais-check-box">{selectedPlatforms.includes(account.id) && <Check size={14}/>}</span></button>)}</div>
          {!connectedAccounts.length && <p className="ais-inline-warning">No connected accounts found. Connect an account in the Accounts section first.</p>}
          <button type="button" className="ais-link-button" onClick={() => setSelectedPlatforms(connectedAccounts.map(a => a.id))}>Select all connected</button>
        </section>
        <section className="ais-note-card"><div className="ais-note-icon"><Lightbulb size={19}/></div><div><strong>Built for useful, current content</strong><p>Later phases will connect trend sources and AI. For now, this screen saves a working UI demo locally so we can validate the full experience.</p></div></section>
        <section className="ais-approval-card"><div className="ais-approval-icon"><CheckCircle2 size={19}/></div><div><strong>You stay in control</strong><p>Generated drafts remain pending until you approve or reject them. Approval publishes through the existing selected-account workflow.</p></div></section>
      </aside>
      <div className="ais-generate-bar"><div><strong>Ready to create your first idea?</strong><span>Selected: {subtopic || 'No subtopic'} · {format} · {language}</span></div><button type="button" className="ais-primary-button" onClick={generateDraft} disabled={busy || !selectedPlatforms.length}>{busy ? <><LoaderCircle size={17} className="ais-spin"/> Preparing preview...</> : <><Sparkles size={17}/> Generate content draft <ArrowRight size={17}/></>}</button></div>
    </div>}

    {activeTab === 'review' && <div className="ais-review-wrap">
      {!activeItem ? (reviewItems.length ? <section className="ais-panel ais-review-queue"><div className="ais-history-heading"><div><span className="ais-step">REVIEW QUEUE</span><h2>Content waiting for your review</h2><p>Open a draft to edit, regenerate, reject or approve it.</p></div><span className="ais-count-pill">{reviewItems.length} waiting</span></div><div className="ais-history-list">{reviewItems.map(item => <article className="ais-history-row" key={item.id}><div className="ais-history-icon"><FileText size={19}/></div><div className="ais-history-main"><strong>{item.title}</strong><span>{item.category} · {item.subtopic}</span><small>{prettyDate(item.createdAt)} · {(item.platforms || []).join(', ')}</small></div><StatusPill status={item.status}/><button className="ais-row-action" onClick={() => openEditor(item)}>Open review <ArrowRight size={15}/></button></article>)}</div></section> : <div className="ais-empty"><div><Edit3 size={25}/></div><h3>Nothing waiting for review</h3><p>Create a content draft and it will appear here for your review.</p><button className="ais-primary-button" onClick={() => setActiveTab('create')}>Create content <ArrowRight size={16}/></button></div>) : <>
        <div className="ais-review-top"><div><span className="ais-step">CONTENT REVIEW</span><h2>Review your content</h2><p>Make changes, regenerate a variation, or approve the draft.</p></div><StatusPill status={activeItem.status}/></div>
        <div className="ais-review-grid"><section className="ais-panel ais-editor-panel"><div className="ais-editor-meta"><span>{activeItem.category}</span><span>{activeItem.format}</span><span>Version {activeItem.version || 1}</span></div><div className="ais-field"><label htmlFor="ais-edit-title">Post title</label><input id="ais-edit-title" value={editTitle} onChange={e => setEditTitle(e.target.value)}/></div><div className="ais-field"><label htmlFor="ais-edit-caption">Caption / post copy</label><textarea id="ais-edit-caption" rows={11} value={editCaption} onChange={e => setEditCaption(e.target.value)}/><small>{editCaption.length} characters</small></div><div className="ais-field"><label htmlFor="ais-edit-hashtags">Hashtags</label><textarea id="ais-edit-hashtags" rows={2} value={editHashtags} onChange={e => setEditHashtags(e.target.value)}/></div>{activeItem.script && <div className="ais-field"><label>Creative structure / script</label><div className="ais-script-box">{activeItem.script}</div></div>}<div className="ais-editor-actions"><button className="ais-secondary-button" onClick={saveEdits}><Check size={16}/> Save edits</button><button className="ais-secondary-button" onClick={regenerate} disabled={busy}>{busy ? <><LoaderCircle size={16} className="ais-spin"/> Regenerating...</> : <><RefreshCw size={16}/> Regenerate variation</>}</button></div></section>
          <aside className="ais-side-stack"><section className="ais-panel"><div className="ais-panel-heading"><div><h2>Preview details</h2><p>Selected publishing destinations</p></div></div><div className="ais-selected-platforms">{(activeItem.platforms || []).map(id => { const a = accounts.find(x => x.id === id); return <span key={id}>{a?.name || id}</span>; })}</div><div className="ais-preview-info"><span>Category</span><strong>{activeItem.category}</strong><span>Subtopic</span><strong>{activeItem.subtopic}</strong><span>Language / Tone</span><strong>{activeItem.language} · {activeItem.tone}</strong><span>Objective</span><strong>{activeItem.objective}</strong></div>{activeItem.mediaGeneration?.imageDataUri ? <div className="ais-image-preview" style={{ margin: '12px 0' }}><img src={activeItem.mediaGeneration.imageDataUri} alt={activeItem.creative?.altText || activeItem.title} style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 12, display: 'block' }}/><small>Pollinations · 1024 × 1024</small></div> : <p role="alert">No usable generated image was returned.</p>}<button className="ais-secondary-button full-width" onClick={() => copyText(`${editTitle}\n\n${editCaption}\n\n${editHashtags}`)}><Copy size={16}/> Copy full content</button></section><section className="ais-approval-card large"><div className="ais-approval-icon"><CheckCircle2 size={20}/></div><div><strong>Approve or reject</strong><p>Approve publishes this generated image and caption to the selected accounts. Reject saves the draft without publishing.</p></div></section></aside></div>
        <section className="ais-panel ais-image-edit-panel">
          <div className="ais-panel-heading"><div><span className="ais-step">IMAGE EDITOR</span><h2>What would you like to do?</h2><p>Edit the generated image while keeping the original draft and previous versions safe.</p></div><span className="ais-focus-chip"><Sparkles size={13}/> AI image editing</span></div>
          <div className="ais-edit-mode-grid">
            {[
              { id: 'combine', title: 'Combine images', detail: 'Add a person, pet, doctor, product or another subject', icon: <Users size={19}/> },
              { id: 'style', title: 'Style reference', detail: 'Use another image as a style or design reference', icon: <Palette size={19}/> },
              { id: 'text', title: 'Add text', detail: 'Place a headline, subheadline or CTA on the image', icon: <Type size={19}/> },
              { id: 'prompt', title: 'Describe an edit', detail: 'Change background, colors, lighting, objects and more', icon: <SlidersHorizontal size={19}/> },
            ].map(mode => <button type="button" key={mode.id} className={`ais-edit-mode ${editMode === mode.id ? 'selected' : ''}`} onClick={() => setEditMode(mode.id)}><span className="ais-edit-mode-icon">{mode.icon}</span><strong>{mode.title}</strong><small>{mode.detail}</small>{editMode === mode.id && <CheckCircle2 size={16} className="ais-format-check"/>}</button>)}
          </div>
          {['combine', 'style'].includes(editMode) && <div className="ais-field"><label>{editMode === 'combine' ? 'Upload image(s) to combine' : 'Upload style / design reference'}</label><ReferenceUpload value={editReference} onChange={setEditReference} label={editMode === 'combine' ? 'Upload person, pet or product photo' : 'Upload style reference'}/><small>{editMode === 'combine' ? 'Example: add your portrait naturally beside the generated dog. Use clear, well-lit photos.' : 'AI will use the reference for visual direction, not blindly copy unrelated details.'}</small></div>}
          {editMode === 'prompt' && <div className="ais-field"><label htmlFor="ais-edit-prompt">Tell AI what to change</label><textarea id="ais-edit-prompt" rows={4} value={editPrompt} onChange={e => setEditPrompt(e.target.value)} placeholder="Example: Change the background to a modern clinic, make the dog black, keep the subject realistic and match lighting, shadows and camera perspective."/></div>}
          {editMode === 'text' && <div className="ais-edit-text-fields"><div className="ais-field"><label htmlFor="ais-overlay-headline">Headline</label><input id="ais-overlay-headline" value={overlayHeadline} onChange={e => setOverlayHeadline(e.target.value)} placeholder="Main heading to display"/></div><div className="ais-field"><label htmlFor="ais-overlay-subheadline">Supporting text</label><input id="ais-overlay-subheadline" value={overlaySubheadline} onChange={e => setOverlaySubheadline(e.target.value)} placeholder="Optional supporting line"/></div><div className="ais-field"><label htmlFor="ais-overlay-cta">CTA / offer</label><input id="ais-overlay-cta" value={overlayCta} onChange={e => setOverlayCta(e.target.value)} placeholder="Example: Book your appointment"/></div><small>Exact text will be sent as separate overlay fields so the workflow can render it accurately.</small></div>}
          <div className="ais-edit-footer"><span>New edits create a new version. Your original image is retained.</span><button type="button" className="ais-primary-button" onClick={applyImageEdit} disabled={busy}>{busy ? <><LoaderCircle size={16} className="ais-spin"/> Editing image...</> : <><WandSparkles size={16}/> Generate edited image</>}</button></div>
        </section>
        <div className="ais-final-actions"><button className="ais-danger-button" onClick={reject} disabled={busy}><ThumbsDown size={16}/> Reject</button><div><button className="ais-secondary-button" onClick={() => setActiveTab('history')}>Back to history</button><button className="ais-primary-button" onClick={approve} disabled={busy}>{busy ? <><LoaderCircle size={17} className="ais-spin"/> Publishing...</> : <><CheckCircle2 size={17}/> Approve & publish</>}</button></div></div>
      </>}
    </div>}

    {activeTab === 'history' && <div className="ais-panel ais-history-panel"><div className="ais-history-heading"><div><span className="ais-step">YOUR LIBRARY</span><h2>Content history</h2><p>All AI Studio drafts and review decisions saved in this browser.</p></div><button className="ais-secondary-button" onClick={() => setActiveTab('create')}><Plus size={16}/> New draft</button></div><div className="ais-history-tools"><div className="ais-search-field"><Search size={16}/><input value={searchHistory} onChange={e => setSearchHistory(e.target.value)} placeholder="Search by title, category or topic..."/></div><div className="ais-filter-field"><Filter size={15}/><select value={historyFilter} onChange={e => setHistoryFilter(e.target.value)}><option value="all">All statuses</option><option value="pending">Needs review</option><option value="draft">Drafts</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div></div>
      {historyItems.length ? <div className="ais-history-list">{historyItems.map(item => <article className="ais-history-row" key={item.id}><div className="ais-history-icon"><FileText size={19}/></div><div className="ais-history-main"><strong>{item.title}</strong><span>{item.category} · {item.subtopic}</span><small>{prettyDate(item.createdAt)} · {(item.platforms || []).join(', ')}</small></div><StatusPill status={item.status}/><button className="ais-row-action" onClick={() => openEditor(item)}>{item.status === 'approved' || item.status === 'rejected' ? 'View / edit' : 'Review'} <ArrowRight size={15}/></button></article>)}</div> : <div className="ais-empty compact"><div><FileText size={23}/></div><h3>No content found</h3><p>Try another filter or create a new draft.</p><button className="ais-primary-button" onClick={() => setActiveTab('create')}>Create content <ArrowRight size={16}/></button></div>}
    </div>}

    <div className="ais-phase-footnote"><span><CheckCircle2 size={15}/> AI approval workflow</span><p>Generated drafts are reviewed before publishing. Approving sends the generated image and caption to the selected social accounts through the existing publishing workflow.</p></div>
  </div>;
}

function ShieldIcon() { return <CheckCircle2 size={14}/>; }
