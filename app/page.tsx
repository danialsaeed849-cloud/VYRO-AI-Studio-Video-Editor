 "use client";

import { useEffect, useRef, useState } from "react";

type Settings = { whatsapp_url: string; popup_enabled: boolean; popup_title: string; popup_message: string; popup_delay: number };

export default function Home() {
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [status, setStatus] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [settings, setSettings] = useState<Settings | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetch("/api/admin/settings").then(r => r.ok ? r.json() : null).then(d => d && setSettings(d.settings)).catch(() => {});
  }, []);
useEffect(() => {
  fetch("/api/activate")
    .then((r) => r.json())
    .then((data) => setUnlocked(Boolean(data.active)))
    .catch(() => {});
}, []);
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  async function activate() {
    setStatus("Checking key…");
    const res = await fetch("/api/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
    const data = await res.json();
    if (res.ok) { setUnlocked(true); setStatus("Access activated. Enjoy VYRO!"); }
    else setStatus(data.error || "Activation failed.");
  }

  function exportOriginal() {
    if (!file) return;
    const a = document.createElement("a");
    a.href = preview; a.download = file.name; a.click();
    setStatus("Original file downloaded. AI enhancement/export processing will be connected in the next development phase.");
  }

  return <main className="shell">
    <header className="topbar"><div className="brand"><span className="brandmark">V</span><div><b>VYRO AI STUDIO</b><small>VIDEO ENHANCEMENT WORKSPACE</small></div></div><a className="adminLink" href="/admin">Admin panel ↗</a></header>
    {!unlocked ? <section className="unlock card">
      <div className="eyebrow">YOUR CREATIVE WORKSPACE</div><h1>Make every frame<br/><span>look its best.</span></h1>
      <p>Enter your VYRO access key to unlock the video studio.</p>
      <div className="keyrow"><input value={key} onChange={e=>setKey(e.target.value)} placeholder="Enter your activation key" aria-label="Activation key"/><button onClick={activate}>Unlock studio</button></div>
      <p className="status">{status}</p><div className="features"><span>✦ Video preview</span><span>✦ Social export presets</span><span>✦ Mobile friendly</span></div>
    </section> : <section className="workspace">
      <div className="sectionHead"><div><div className="eyebrow">EDITOR WORKSPACE</div><h1>Your video studio</h1></div><span className="pill">ACCESS ACTIVE</span></div>
      <label className="upload card"><input type="file" accept="video/*" onChange={e=>setFile(e.target.files?.[0] || null)}/><span className="uploadIcon">＋</span><b>Upload a video</b><small>Choose a video from your phone or computer</small></label>
      {preview && <div className="preview card"><video ref={videoRef} src={preview} controls playsInline/><div className="fileName">{file?.name}</div><div className="presets"><button className="secondary" onClick={exportOriginal}>Download original</button><span>Social presets: TikTok · Reels · YouTube (coming next)</span></div></div>}
      <div className="notice">This starter version previews videos and supports original-file download. AI upscaling, denoising, watermark processing and encoded exports require the video-processing service to be configured.</div>
      <p className="status">{status}</p>
    </section>}
    {settings?.popup_enabled && settings.whatsapp_url && <WhatsAppPopup settings={settings}/>}
    <footer>© {new Date().getFullYear()} VYRO AI Studio · Built for creators</footer>
  </main>;
}

function WhatsAppPopup({ settings }: { settings: Settings }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setVisible(true), Math.max(0, settings.popup_delay || 0) * 1000); return () => window.clearTimeout(t); }, [settings.popup_delay]);
  if (!visible) return null;
  return <div className="waPopup"><button className="close" onClick={()=>setVisible(false)} aria-label="Close">×</button><div className="waTitle">{settings.popup_title || "Need help?"}</div><p>{settings.popup_message || "Chat with us on WhatsApp."}</p><a href={settings.whatsapp_url} target="_blank" rel="noreferrer">☏ &nbsp; Chat on WhatsApp</a></div>;
}
useEffect(() => {
  fetch("/api/activate")
    .then((r) => r.json())
    .then((data) => setUnlocked(Boolean(data.active)))
    .catch(() => {});
}, []);
