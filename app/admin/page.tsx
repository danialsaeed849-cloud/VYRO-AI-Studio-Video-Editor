"use client";

import { useState } from "react";

type Settings = {
  whatsapp_url: string;
  popup_enabled: boolean;
  popup_title: string;
  popup_message: string;
  popup_delay: number;
};

const defaults: Settings = {
  whatsapp_url: "",
  popup_enabled: false,
  popup_title: "Need help?",
  popup_message: "Contact our support team on WhatsApp.",
  popup_delay: 4,
};

export default function Admin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [duration, setDuration] = useState("7");
  const [generated, setGenerated] = useState("");
  const [message, setMessage] = useState("");
  const [settings, setSettings] = useState<Settings>(defaults);
  const [busy, setBusy] = useState(false);

  async function loadSettings(adminToken: string) {
    try {
      const r = await fetch("/api/admin/settings", {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const d = await r.json();

      if (!r.ok) {
        setMessage(
          `Settings error: ${d.details || d.error || "Unknown error"}`
        );
        return;
      }

      if (d.settings) {
        setSettings({ ...defaults, ...d.settings });
      }
    } catch {
      setMessage("Could not connect to settings API.");
    }
  }

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("Checking credentials...");

    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const d = await r.json();

      if (!r.ok || !d.token) {
        setMessage(d.error || "Login failed.");
        return;
      }

      setToken(d.token);
      await loadSettings(d.token);
      setMessage("Admin login successful.");
    } catch {
      setMessage("Login request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function createKey() {
    setBusy(true);
    setMessage("Generating key...");
    setGenerated("");

    try {
      const r = await fetch("/api/admin/keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ days: Number(duration) }),
      });

      const d = await r.json();

      if (!r.ok) {
        setMessage(
          `Key error: ${d.details || d.error || "Unknown server error"}`
        );
        return;
      }

      setGenerated(d.key || "");
      setMessage("Access key generated successfully.");
    } catch {
      setMessage("Could not connect to key generation API.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    setBusy(true);
    setMessage("Saving settings...");

    try {
      const r = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });

      const d = await r.json();

      if (!r.ok) {
        setMessage(
          `Settings error: ${d.details || d.error || "Unknown error"}`
        );
        return;
      }

      setMessage("WhatsApp settings saved successfully.");
    } catch {
      setMessage("Could not connect to settings API.");
    } finally {
      setBusy(false);
    }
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
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Admin password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <button type="submit" disabled={busy}>
            {busy ? "Please wait..." : "Sign in"}
          </button>
        </form>
      ) : (
        <div className="adminGrid">
          <section className="card adminCard">
            <h2>Generate Access Key</h2>

            <label>
              Duration
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              >
                <option value="7">7 days</option>
                <option value="15">15 days</option>
                <option value="25">25 days</option>
                <option value="30">30 days</option>
              </select>
            </label>

            <button onClick={createKey} disabled={busy}>
              {busy ? "Please wait..." : "Generate key"}
            </button>

            {generated && (
              <div className="generated">
                New key: {generated}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generated);
                    setMessage("Key copied.");
                  }}
                >
                  Copy key
                </button>
              </div>
            )}
          </section>

          <section className="card adminCard">
            <h2>WhatsApp Popup Settings</h2>

            <label>
              <input
                type="checkbox"
                checked={settings.popup_enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    popup_enabled: e.target.checked,
                  })
                }
              />
              Enable popup
            </label>

            <label>
              WhatsApp link
              <input
                value={settings.whatsapp_url}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    whatsapp_url: e.target.value,
                  })
                }
                placeholder="https://wa.me/923001234567"
              />
            </label>

            <label>
              Popup heading
              <input
                value={settings.popup_title}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    popup_title: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Message
              <textarea
                value={settings.popup_message}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    popup_message: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Show after (seconds)
              <input
                type="number"
                min="0"
                max="120"
                value={settings.popup_delay}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    popup_delay: Number(e.target.value),
                  })
                }
              />
            </label>

            <button onClick={saveSettings} disabled={busy}>
              Save settings
            </button>
          </section>
        </div>
      )}

      <p className="status">{message}</p>
    </main>
  );
}