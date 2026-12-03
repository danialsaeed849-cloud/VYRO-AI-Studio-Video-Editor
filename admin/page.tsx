 "use client";

import { useEffect, useState } from "react";

export default function Admin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [duration, setDuration] = useState("7");
  const [generated, setGenerated] = useState("");
  const [message, setMessage] = useState("");
  const [wa, setWa] = useState("https://wa.me/");
  const [enabled, setEnabled] = useState(true);
  const [title, setTitle] = useState("Need help?");
  const [body, setBody] = useState("Contact our support team on WhatsApp.");
  const [delay, setDelay] = useState("4");

  async function login(e: React.FormEvent) {
    e.preventDefault(); setMessage("Checking admin credentials…");
    const r = await fetch("/api/admin/login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email,password}) });
    const d = await r.json();
    if (r.ok) { setToken(d.token); setMessage("Admin session started."); }
    else setMessage(d.error || "Login failed.");
  }
  async function createKey() {
    const r = await fetch("/api/admin/keys", {method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${token}`},body:JSON.stringify({days:Number(duration)})});
    const d = await r.json(); setGenerated(d.key || ""); setMessage(d.error || "Key generated.");
  }
  async function saveSettings() {
    const r = await fetch("/api/admin/settings", {method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${token}`},body:JSON.stringify({whatsapp_url:wa,popup_enabled:enabled,popup_title:title,popup_message:body,popup_delay:Number(delay)})});
    const d = await r.json(); setMessage(d.error || "WhatsApp popup settings saved.");
  }

  return <main className="shell adminShell">
    <header className="topbar"><a href="/" className="brand"><span className="brandmark">V</span><div><b>VYRO AI STUDIO</b><small>ADMIN CONTROL CENTER</small></div></a><a className="adminLink" href="/">← Back to editor</a></header>
    <div className="eyebrow">PRIVATE CONTROL PANEL</div><h1>Admin panel</h1>
    {!token ? <form className="card adminCard" onSubmit={login}><h2>Single admin login</h2><p>Only the configured admin email can sign in.</p><label>Admin email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Admin password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>Sign in</button><p className="status">{message}</p></form> :
    <div className="adminGrid">
      <section className="card adminCard"><div className="eyebrow">LICENSE MANAGEMENT</div><h2>Generate access key</h2><p>Create a time-limited key for a user.</p><label>Key duration<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="7">7 days</option><option value="15">15 days</option><option value="25">25 days</option><option value="30">30 days</option></select></label><button onClick={createKey}>Generate key</button>{generated && <div className="generated"><small>NEW ACTIVATION KEY</small><b>{generated}</b><button className="secondary" onClick={()=>navigator.clipboard.writeText(generated)}>Copy key</button></div>}</section>
      <section className="card adminCard"><div className="eyebrow">FRONTEND ANNOUNCEMENT</div><h2>WhatsApp popup</h2><label className="check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable popup</label><label>WhatsApp link<input value={wa} onChange={e=>setWa(e.target.value)} placeholder="https://wa.me/923001234567"/></label><label>Popup heading<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Message<textarea value={body} onChange={e=>setBody(e.target.value)}/></label><label>Show after (seconds)<input type="number" min="0" max="120" value={delay} onChange={e=>setDelay(e.target.value)}/></label><button onClick={saveSettings}>Save popup settings</button></section>
    </div>}
    <p className="status">{message}</p><footer>Keep admin credentials and server keys private.</footer>
  </main>;
}