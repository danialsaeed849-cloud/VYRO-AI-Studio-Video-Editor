import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const upload = multer({
  dest: path.join(__dirname, "uploads"),
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new Error("Please upload a video file."));
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "VYRO AI Studio", aiConfigured: Boolean(process.env.REPLICATE_API_TOKEN) });
});

/*
 * AI enhancement endpoint.
 * Add a Replicate model/version suited to video restoration/upscaling and set
 * REPLICATE_MODEL_VERSION in .env. Model input schemas differ, so map the
 * uploaded video URL and requested options to that model's documented inputs.
 *
 * This scaffold deliberately does not pretend to run AI when no provider is
 * configured. A production deployment should upload the source to private
 * object storage, pass a short-lived URL to the model, poll its prediction,
 * then return the resulting output URL.
 */
app.post("/api/enhance", upload.single("video"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a video first." });
  const token = process.env.REPLICATE_API_TOKEN;
  const modelVersion = process.env.REPLICATE_MODEL_VERSION;

  if (!token || !modelVersion) {
    await fs.unlink(req.file.path).catch(() => {});
    return res.status(503).json({
      error: "AI processing is not configured yet. Add REPLICATE_API_TOKEN, a compatible video model version, and private file storage."
    });
  }

  // The uploaded file is currently local to this server. Replicate requires
  // an accessible input URL for most model workflows. Connect private object
  // storage here before enabling live predictions.
  await fs.unlink(req.file.path).catch(() => {});
  return res.status(501).json({
    error: "Provider credentials were detected, but model-specific input mapping and private video storage must be configured before processing."
  });
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Upload failed." });
});

app.listen(PORT, () => console.log(`VYRO AI Studio running on port ${PORT}`));
