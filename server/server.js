import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const app = express();

const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json({ limit: "50mb" }));


app.get("/", (req, res) => {
  res.json({
    message: "Social Media Backend is running!",
  });
});

const PORT = process.env.PORT || 5000;
const SUPPORTED_PLATFORMS = new Set([
  "instagram",
  "facebook",
  "linkedin",
  "pinterest",
  "threads",
  "twitter",
  "youtube",
  "telegram",
  "whatsapp",
]);
const configuredWebhookUrl = process.env.N8N_WEBHOOK_URL;
if (!configuredWebhookUrl) {
  throw new Error("N8N_WEBHOOK_URL is required. Set it in the backend .env file.");
}

const N8N_WEBHOOK_URL = new URL(configuredWebhookUrl);
if (N8N_WEBHOOK_URL.protocol !== "https:" || !N8N_WEBHOOK_URL.pathname.includes("/webhook/")) {
  throw new Error("N8N_WEBHOOK_URL must be an HTTPS production webhook URL.");
}

app.post("/api/publish", upload.single("media"), async (req, res) => {
  const caption = req.body.caption?.trim();
  let platforms;

  try {
    platforms = JSON.parse(req.body.platforms || "null");
  } catch {
    return res.status(400).json({
      success: false,
      error: "Platforms must be a JSON array of supported platform IDs.",
    });
  }

  if (!caption || !Array.isArray(platforms) || platforms.length === 0) {
    return res.status(400).json({
      success: false,
      error: "A caption and at least one platform are required.",
    });
  }
  if (platforms.some((platform) => typeof platform !== "string" || !SUPPORTED_PLATFORMS.has(platform))) {
    return res.status(400).json({
      success: false,
      error: "One or more selected platforms are not supported.",
    });
  }
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: "No image or video file was received. Select the media again and retry.",
    });
  }

  try {
    const formData = new FormData();

    formData.append("caption", caption);
    formData.append("platforms", JSON.stringify([...new Set(platforms)]));

    formData.append(
      "media",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname
    );

    const response = await fetch(N8N_WEBHOOK_URL, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(300000),
    });
    const data = await response.text();

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: `n8n returned HTTP ${response.status}.`,
        n8nResponse: data,
      });
    }

    return res.json({
      success: true,
      n8nStatus: response.status,
      n8nResponse: data,
    });
  } catch (error) {
    console.error(error);

    return res.status(error?.name === "TimeoutError" ? 504 : 502).json({
      success: false,
      error: error?.name === "TimeoutError"
        ? "Publishing workflow timed out after 5 minutes."
        : `Could not reach the n8n webhook: ${error.message}`,
    });
  }
});


app.post("/api/ai-content-studio/generate", async (req, res) => {
  const webhookUrl = process.env.N8N_AI_CONTENT_WEBHOOK_URL;

  if (!webhookUrl) {
    return res.status(500).json({
      success: false,
      error: "N8N_AI_CONTENT_WEBHOOK_URL is not configured in .env",
    });
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(webhookUrl);

    const isLocal =
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname === "127.0.0.1";

    if (
      !parsedUrl.pathname.includes("/webhook/") ||
      (parsedUrl.protocol !== "https:" &&
        !(isLocal && parsedUrl.protocol === "http:"))
    ) {
      throw new Error("Invalid webhook URL");
    }
  } catch {
    return res.status(500).json({
      success: false,
      error: "Invalid AI Content Studio webhook URL.",
    });
  }

  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body) ||
    Object.keys(req.body).length === 0
  ) {
    return res.status(400).json({
      success: false,
      error: "Content generation data is required.",
    });
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(300000),
    });

    const responseText = await response.text();

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: `n8n returned HTTP ${response.status}.`,
        n8nResponse: responseText,
      });
    }

    let n8nData;

    try {
      n8nData = JSON.parse(responseText);
    } catch {
      n8nData = responseText;
    }

    return res.json({
      success: true,
      data: n8nData,
    });
  } catch (error) {
    console.error("AI Content Studio error:", error);

    return res.status(error?.name === "TimeoutError" ? 504 : 502).json({
      success: false,
      error: error?.name === "TimeoutError"
        ? "AI Content Studio workflow timed out after 5 minutes."
        : "Could not connect to AI Content Studio n8n webhook.",
    });
  }
});



app.post("/api/ai-content-studio/edit", async (req, res) => {
  const webhookUrl = process.env.N8N_AI_CONTENT_EDIT_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(503).json({
      success: false,
      error: "Image editing UI is ready, but N8N_AI_CONTENT_EDIT_WEBHOOK_URL is not configured yet. We will connect it after the UI review.",
    });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(webhookUrl);
    const isLocal = parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1";
    if (!parsedUrl.pathname.includes("/webhook/") ||
      (parsedUrl.protocol !== "https:" && !(isLocal && parsedUrl.protocol === "http:"))) {
      throw new Error("Invalid webhook URL");
    }
  } catch {
    return res.status(500).json({ success: false, error: "Invalid AI image-edit webhook URL." });
  }

  const { sourceImage, editMode, referenceImage, editPrompt, textOverlay } = req.body || {};
  if (typeof sourceImage !== "string" || !sourceImage.startsWith("data:image/")) {
    return res.status(400).json({ success: false, error: "A valid generated source image is required." });
  }
  if (!["combine", "style", "text", "prompt"].includes(editMode)) {
    return res.status(400).json({ success: false, error: "Unsupported image edit mode." });
  }
  if (["combine", "style"].includes(editMode) &&
    (!referenceImage || typeof referenceImage.dataUri !== "string" || !referenceImage.dataUri.startsWith("data:image/"))) {
    return res.status(400).json({ success: false, error: "A valid reference image is required for this edit mode." });
  }
  if (editMode === "prompt" && !String(editPrompt || "").trim()) {
    return res.status(400).json({ success: false, error: "Describe the image changes you want." });
  }
  if (editMode === "text" && ![textOverlay?.headline, textOverlay?.subheadline, textOverlay?.cta].some(value => String(value || "").trim())) {
    return res.status(400).json({ success: false, error: "Enter at least one text overlay field." });
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(300000),
    });
    const responseText = await response.text();
    if (!response.ok) {
      return res.status(502).json({ success: false, error: `n8n returned HTTP ${response.status}.`, n8nResponse: responseText });
    }
    let data;
    try { data = JSON.parse(responseText); } catch { data = responseText; }
    return res.json({ success: true, data });
  } catch (error) {
    console.error("AI image edit error:", error);
    return res.status(error?.name === "TimeoutError" ? 504 : 502).json({
      success: false,
      error: error?.name === "TimeoutError" ? "Image editing workflow timed out after 5 minutes." : "Could not connect to the AI image-edit webhook.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});