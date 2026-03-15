const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { getReply } = require("./openaiService");

const router = express.Router();

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({ dest: uploadDir });

router.post("/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const reply = await getReply(message, history || []);

    res.json({ reply });
  } catch (error) {
    console.error("Chat error:", error.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.post("/transcribe", upload.single("audio"), async (req, res) => {
  let filePath = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No audio file provided" });
    }

    filePath = req.file.path;

    const renamedPath = filePath + ".webm";
    fs.renameSync(filePath, renamedPath);
    filePath = renamedPath;

    const formData = new FormData();
    formData.append("file", new Blob([fs.readFileSync(filePath)]), "recording.webm");
    formData.append("model", "whisper-large-v3");
    formData.append("language", "en");

    const response = await fetch(
      "https://api.groq.com/openai/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: formData,
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Groq Whisper error ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    res.json({ text: data.text });
  } catch (error) {
    console.error("Transcribe error:", error.message);
    res.status(500).json({ error: "Transcription failed. Please try again." });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

module.exports = router;
