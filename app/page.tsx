
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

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
  popup_message: "Chat with us on WhatsApp.",
  popup_delay: 4,
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState("");
  const [resultUrl, setResultUrl] = useState("");
  const [resolution, setResolution] = useState("1080p");
  const [fps, setFps] = useState("30");
  const [settings, setSettings] = useState<Settings>(defaults);
  const [showPopup, setShowPopup] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/activate")
      .then((r) => r.json())
      .then((d) => setUnlocked(Boolean(d.active)))
      .catch(() => setUnlocked(false));

    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setSettings({ ...defaults, ...d.settings });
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

    const timer = window.setTimeout(
      () => setShowPopup(true),
      Math.max(0, settings.popup_delay) * 1000
    );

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
        throw new Error(data.error || "Activation failed.");
      }

      setUnlocked(true);
      setAccessKey("");
      setMessage("Activation successful!");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Activation failed.");
    } finally {
      setLoading(false);
    }
  }

  function selectFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;

    const allowed = ["video/mp4", "video/quicktime", "video/webm"];

    if (!allowed.includes(selected.type)) {
      setMessage("Please select an MP4, MOV or WEBM video.");
      return;
    }

    if (selected.size > 50 * 1024 * 1024) {
      setMessage("Maximum video size is 50 MB.");
      return;
    }

    setFile(selected);
    setResultUrl("");
    setProgress("");
    setMessage("");
  }

  async function enhanceVideo() {
    if (!file) {
      setMessage("Please upload a video first.");
      return;
    }

    setProcessing(true);
    setMessage("");
    setResultUrl("");
    setProgress("Preparing secure upload...");

    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseKey) {
        throw new Error("Supabase public key is not configured.");
      }

      const supabase = createClient(supabaseUrl, supabaseKey);

      const uploadResponse = await fetch("/api/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: file.type,
          size: file.size,
        }),
      });

      const uploadData = await uploadResponse.json();

      if (!uploadResponse.ok) {
        throw new Error(uploadData.error || "Upload preparation failed.");
      }

      setProgress("Uploading video...");

      const { error: uploadError } = await supabase.storage
        .from("vyro-videos")
        .uploadToSignedUrl(
          uploadData.path,
          uploadData.token,
          file,
          { contentType: file.type }
        );

      if (uploadError) throw new Error(uploadError.message);

      setProgress("Starting Topaz AI enhancement...");

      const startResponse = await fetch("/api/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: uploadData.path,
          resolution,
          fps: Number(fps),
        }),
      });

      const startData = await startResponse.json();

      if (!startResponse.ok) {
        throw new Error(startData.error || "Could not start AI processing.");
      }

      if (!startData.id) {
        throw new Error("AI service did not return a processing ID.");
      }

      setProgress("AI is enhancing your video. Please wait...");

      let completed = false;

      for (let attempt = 0; attempt < 120; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 5000));

        const statusResponse = await fetch("/api/enhance/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: startData.id }),
        });

        const statusData = await statusResponse.json();

        if (!statusResponse.ok) {
          throw new Error(statusData.error || "Status check failed.");
        }

        if (statusData.status === "succeeded") {
          const output = statusData.output;
          const url = Array.isArray(output) ? output[0] : output;

          if (typeof url !== "string") {
            throw new Error("Enhanced video link was not returned.");
          }

          setResultUrl(url);
          setProgress("Enhancement completed!");
          completed = true;
          break;
        }

        if (
          statusData.status === "failed" ||
          statusData.status === "canceled"
        ) {
          throw new Error(statusData.error || "AI processing failed.");
        }

        setProgress(
          `AI processing: ${statusData.status || "in progress"}...`
        );
      }

      if (!completed) {
        throw new Error("Processing is taking longer. Please check again later.");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Enhancement failed.");
      setProgress("");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <main className="studio">
      <style jsx global>{`
        * { box-sizing: border-box; }
        body {
          margin: 0;
          background: #080b14;
          color: white;
          font-family: Arial, sans-serif;
        }
        .studio {
          min-height: 100vh;
          padding: 28px 16px 50px;
          background: radial-gradient(ellipse at top, #172044, #080b14 60%);
        }
        .container { max-width: 900px; margin: auto; }
        .top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 40px;
        }
        .brand { font-size: 24px; font-weight: 800; }
        .brand span, .hero h1 span { color: #9184ff; }
        .status {
          font-size: 12px;
          padding: 8px 12px;
          border: 1px solid #343d58;
          border-radius: 30px;
          color: #c3c9dc;
        }
        .hero { text-align: center; margin-bottom: 30px; }
        .hero h1 { font-size: clamp(30px, 6vw, 48px); margin: 0 0 12px; }
        .hero p, .muted {
          color: #aab2c8;
          line-height: 1.6;
          font-size: 14px;
        }
        .panel {
          max-width: 680px;
          margin: auto;
          padding: 25px;
          border: 1px solid #28314b;
          border-radius: 20px;
          background: rgba(18, 24, 42, .94);
          box-shadow: 0 20px 60px #0005;
        }
        .panel h2 { margin-top: 0; font-size: 21px; }
        .field {
          width: 100%;
          padding: 14px;
          margin: 12px 0;
          color: white;
          background: #0b1020;
          border: 1px solid #39435f;
          border-radius: 10px;
          font-size: 15px;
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
          margin-top: 10px;
        }
        .btn:disabled { opacity: .6; cursor: wait; }
        .message { color: #ffb5b5; font-size: 14px; margin-top: 12px; }
        .progress { color: #b9afff; font-size: 14px; margin-top: 15px; }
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
          background: black;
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
        .footer {
          text-align: center;
          color: #737e9b;
          font-size: 12px;
          margin-top: 40px;
        }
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
          <h1>AI Video <span>Enhancer</span></h1>
          <p>Upload your video and enhance it with Topaz AI.</p>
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
            </>
          ) : (
            <>
              <h2>AI Video Enhancement</h2>
              <p className="muted">
                MP4, MOV or WEBM. Maximum upload size: 50 MB.
              </p>

              <input
                ref={inputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                hidden
                onChange={selectFile}
              />

              <div className="upload" onClick={() => inputRef.current?.click()}>
                <strong>＋ Upload Your Video</strong>
                <small>Tap here to select a video file</small>
              </div>

              {file && videoUrl && (
                <>
                  <p className="muted">Selected: {file.name}</p>
                  <video
                    className="video"
                    src={videoUrl}
                    controls
                    playsInline
                  />

                  <label className="muted">Output Resolution</label>
                  <select
                    className="field"
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    disabled={processing}
                  >
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                    <option value="4k">4K Ultra HD</option>
                  </select>

                  <label className="muted">Frame Rate</label>
                  <select
                    className="field"
                    value={fps}
                    onChange={(e) => setFps(e.target.value)}
                    disabled={processing}
                  >
                    <option value="24">24 FPS</option>
                    <option value="25">25 FPS</option>
                    <option value="30">30 FPS</option>
                    <option value="50">50 FPS</option>
                    <option value="60">60 FPS</option>
                  </select>

                  <button
                    className="btn"
                    onClick={enhanceVideo}
                    disabled={processing}
                  >
                    {processing ? "Enhancing..." : "Start AI Enhancement"}
                  </button>
                </>
              )}

              {progress && <p className="progress">{progress}</p>}

              {resultUrl && (
                <>
                  <h2>Enhanced Video Ready!</h2>
                  <video
                    className="video"
                    src={resultUrl}
                    controls
                    playsInline
                  />
                  <a
                    className="download"
                    href={resultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download Enhanced Video
                  </a>
                </>
              )}
            </>
          )}

          {message && <p className="message">{message}</p>}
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
