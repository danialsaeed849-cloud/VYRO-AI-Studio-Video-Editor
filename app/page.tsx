
"use client";

import { useEffect, useRef, useState } from "react";

type Settings = {
  whatsapp_url: string;
  popup_enabled: boolean;
  popup_title: string;
  popup_message: string;
  popup_delay: number;
};

const defaultSettings: Settings = {
  whatsapp_url: "",
  popup_enabled: false,
  popup_title: "Need help?",
  popup_message: "Chat with us on WhatsApp.",
  popup_delay: 4,
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [showPopup, setShowPopup] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/activate")
      .then((res) => res.json())
      .then((data) => setUnlocked(Boolean(data.active)))
      .catch(() => setUnlocked(false));

    fetch("/api/admin/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setSettings({ ...defaultSettings, ...data.settings });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!file) {
      setVideoUrl("");
      return;
    }

    const url = URL.createObjectURL(file);
    setVideoUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!settings.popup_enabled || !settings.whatsapp_url) return;

    const delay = Math.max(0, settings.popup_delay) * 1000;
    const timer = window.setTimeout(() => setShowPopup(true), delay);

    return () => window.clearTimeout(timer);
  }, [settings]);

  async function activate() {
    if (!accessKey.trim()) {
      setMessage("Please enter your access key.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: accessKey.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error || "Activation failed.");
        return;
      }

      setUnlocked(true);
      setAccessKey("");
      setMessage("Activation successful!");
    } catch {
      setMessage("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function selectFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];

    if (selected && !selected.type.startsWith("video/")) {
      setMessage("Please select a video file.");
      return;
    }

    setFile(selected || null);
    setMessage("");
  }

  return (
    <main className="studio">
      <style jsx global>{`
        * { box-sizing: border-box; }
        body {
          margin: 0;
          background: #080b14;
          color: #fff;
          font-family: Arial, sans-serif;
        }
        .studio {
          min-height: 100vh;
          padding: 28px 16px 50px;
          background:
            radial-gradient(ellipse at top, #172044 0%, #080b14 55%);
        }
        .container { max-width: 900px; margin: auto; }
        .top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 45px;
        }
        .brand { font-size: 25px; font-weight: 800; letter-spacing: 1px; }
        .brand span { color: #8b7cff; }
        .status {
          font-size: 12px;
          padding: 8px 12px;
          border: 1px solid #343d58;
          border-radius: 30px;
          color: #c3c9dc;
        }
        .hero { text-align: center; margin-bottom: 30px; }
        .hero h1 { font-size: clamp(30px, 6vw, 48px); margin: 0 0 12px; }
        .hero h1 span { color: #9184ff; }
        .hero p { color: #aab2c8; line-height: 1.6; }
        .panel {
          max-width: 680px;
          margin: auto;
          padding: 25px;
          border: 1px solid #28314b;
          border-radius: 20px;
          background: rgba(18, 24, 42, .92);
          box-shadow: 0 20px 60px #0005;
        }
        .panel h2 { margin-top: 0; font-size: 21px; }
        .muted { color: #aab2c8; font-size: 14px; line-height: 1.6; }
        .field {
          width: 100%;
          padding: 14px;
          margin: 12px 0;
          color: white;
          background: #0b1020;
          border: 1px solid #39435f;
          border-radius: 10px;
          font-size: 15px;
          outline: none;
        }
        .btn {
          width: 100%;
          padding: 14px 18px;
          border: 0;
          border-radius: 10px;
          background: linear-gradient(100deg, #7163ff, #a15cff);
          color: white;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
        }
        .btn:disabled { opacity: .6; cursor: wait; }
        .message { color: #b9afff; font-size: 14px; margin-top: 12px; }
        .upload {
          padding: 30px 15px;
          border: 2px dashed #505b83;
          border-radius: 15px;
          text-align: center;
          cursor: pointer;
          background: #0b1020;
          margin: 20px 0;
        }
        .upload strong { display: block; margin-bottom: 8px; }
        .upload small { color: #aab2c8; }
        .video {
          width: 100%;
          max-height: 420px;
          border-radius: 12px;
          background: #000;
          margin: 15px 0;
        }
        .download {
          display: block;
          text-align: center;
          text-decoration: none;
          padding: 14px;
          border: 1px solid #7163ff;
          border-radius: 10px;
          color: #c8c0ff;
          margin-top: 12px;
        }
        .footer { text-align: center; color: #737e9b; font-size: 12px; margin-top: 40px; }
        .popup {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 20;
          width: min(330px, calc(100vw - 36px));
          padding: 20px;
          border: 1px solid #34415c;
          border-radius: 16px;
          background: #151d30;
          box-shadow: 0 12px 40px #0009;
        }
        .popup h3 { margin: 0 25px 8px 0; }
        .popup p { color: #bac4d8; font-size: 14px; line-height: 1.5; }
        .close {
          position: absolute;
          top: 10px;
          right: 12px;
          background: transparent;
          color: white;
          border: 0;
          font-size: 22px;
          cursor: pointer;
        }
        .whatsapp {
          display: block;
          text-align: center;
          padding: 12px;
          border-radius: 9px;
          background: #20b86a;
          color: white;
          text-decoration: none;
          font-weight: bold;
        }
        @media(max-width: 500px) {
          .studio { padding: 20px 12px 35px; }
          .top { margin-bottom: 35px; }
          .brand { font-size: 20px; }
          .panel { padding: 19px; }
        }
      `}</style>

      <div className="container">
        <header className="top">
          <div className="brand">VYRO <span>AI STUDIO</span></div>
          <div className="status">
            {unlocked ? "Access Active" : "Access Required"}
          </div>
        </header>

        <section className="hero">
          <h1>AI Video <span>Studio</span></h1>
          <p>
            Your creative video workspace.
            Upload and preview your original videos.
          </p>
        </section>

        <section className="panel">
          {!unlocked ? (
            <>
              <h2>Unlock VYRO AI Studio</h2>
              <p className="muted">
                Enter your access key to open the video studio.
              </p>

              <input
                className="field"
                type="text"
                placeholder="Enter your access key"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
              />

              <button className="btn" onClick={activate} disabled={loading}>
                {loading ? "Activating..." : "Activate Access"}
              </button>

              {message && <p className="message">{message}</p>}
            </>
          ) : (
            <>
              <h2>Your Video Workspace</h2>
              <p className="muted">
                Select a video from your device to preview it.
              </p>

              <input
                ref={inputRef}
                type="file"
                accept="video/*"
                hidden
                onChange={selectFile}
              />

              <div
                className="upload"
                onClick={() => inputRef.current?.click()}
              >
                <strong>＋ Upload Your Video</strong>
                <small>Tap here to select a video file</small>
              </div>

              {file && videoUrl && (
                <>
                  <p className="muted">
                    Selected: {file.name}
                  </p>

                  <video
                    className="video"
                    src={videoUrl}
                    controls
                    playsInline
                  />

                  <a
                    className="download"
                    href={videoUrl}
                    download={file.name}
                  >
                    Download Original Video
                  </a>
                </>
              )}

              {message && <p className="message">{message}</p>}
            </>
          )}
        </section>

        <div className="footer">
          © {new Date().getFullYear()} VYRO AI Studio
        </div>
      </div>

      {showPopup && settings.popup_enabled && settings.whatsapp_url && (
        <div className="popup">
          <button
            className="close"
            onClick={() => setShowPopup(false)}
            aria-label="Close"
          >
            ×
          </button>

          <h3>{settings.popup_title}</h3>
          <p>{settings.popup_message}</p>

          <a
            className="whatsapp"
            href={settings.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Chat on WhatsApp
          </a>
        </div>
      )}
    </main>
  );
      }
                
