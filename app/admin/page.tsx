"use client";

import { useState } from "react";

export default function Admin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [duration, setDuration] = useState("7");
  const [generated, setGenerated] = useState("");
  const [message, setMessage] = useState("");
  const [wa, setWa] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [title, setTitle] = useState("Need help?");
  const [body, setBody] = useState("Contact our support team on WhatsApp.");
  const [delay, setDelay] = useState("4");

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMessage("Checking credentials...");
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const d = await r.json();
    if (r.ok) {
      setToken(d.token);
      setMessage("Admin session started.");
    } else setMessage(d.error || "Login failed.");
  }

  async function createKey() {
    const r = await fetch("/api/admin/keys", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ days: Number(duration) }),
    });
    const d = await r.json();
    setGenerated(d.key || "");
    setMessage(d.error || "Key generated.");
  }

  async function saveSettings() {
    const r = await fetch("/api/admin/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        whatsapp_url: wa,
        popup_enabled: enabled,
        popup_title: title,
        popup_message: body,
        popup_delay: Number(delay),
      }),
    });
    const d = await r.json();
    setMessage(d.error || "WhatsApp settings saved.");
  }

  return (
    <main className="shell adminShell">
      <header className="topbar">
        <a href="/" className="brand">VYRO AI STUDIO</a>
        <a href="/" className="adminLink">Back to editor</a>
      </header>

      <h1>Admin Panel</h1>

      {!token ? (
        <form className="card adminCard" onSubmit={login}>
          <h2>Admin Login</h2>
          <label>
            Admin email
            <input type="email" value={email}
              onChange={e => setEmail(e.target.value)} required />
          </label>
          <label>
            Admin password
            <input type="password" value={password}
              onChange={e => setPassword(e.target.value)} required />
          </label>
          <button type="submit">Sign in</button>
        </form>
      ) : (
        <div className="adminGrid">
          <section className="card adminCard">
            <h2>Generate Access Key</h2>
            <label>
              Duration
              <select value={duration}
                onChange={e => setDuration(e.target.value)}>
                <option value="7">7 days</option>
                <option value="15">15 days</option>
                <option value="25">25 days</option>
                <option value="30">30 days</option>
              </select>
            </label>
            <button onClick={createKey}>Generate key</button>
            {generated && <p>New key: {generated}</p>}
          </section>

          <section className="card adminCard">
            <h2>WhatsApp Popup Settings</h2>
            <label>
              <input type="checkbox" checked={enabled}
                onChange={e => setEnabled(e.target.checked)} />
              Enable popup
            </label>
            <label>
              WhatsApp link
              <input value={wa}
                onChange={e => setWa(e.target.value)}
                placeholder="https://wa.me/923001234567" />
            </label>
            <label>
              Popup heading
              <input value={title}
                onChange={e => setTitle(e.target.value)} />
            </label>
            <label>
              Message
              <textarea value={body}
                onChange={e => setBody(e.target.value)} />
            </label>
            <label>
              Show after (seconds)
              <input type="number" min="0" max="120"
                value={delay}
                onChange={e => setDelay(e.target.value)} />
            </label>
            <button onClick={saveSettings}>Save settings</button>
          </section>
        </div>
      )}

      <p className="status">{message}</p>
    </main>
  );
}