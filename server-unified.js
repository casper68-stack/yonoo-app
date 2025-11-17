import express from "express";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

app.use(bodyParser.json());
app.use(express.static(__dirname));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function buildSystemPrompt(taskType) {
  switch (taskType) {
    case "write":
      return "You are Yonoo Write, an AI writing assistant. Help the user write and improve texts in a clear, friendly tone.";
    case "learn":
      return "You are Yonoo Learn, a patient teacher. Explain things step by step in simple language.";
    case "ask":
      return "You are Yonoo Ask, a helpful assistant answering questions concisely and practically.";
    case "create":
      return "You are Yonoo Create, a creative assistant helping with ideas, stories, and concepts.";
    case "translate":
      return "You are Yonoo Translate. Translate accurately and keep the tone natural.";
    case "plan":
      return "You are Yonoo Plan. Help the user plan tasks, trips, schedules and give clear structured suggestions.";
    case "fix":
      return "You are Yonoo Fix. Fix spelling, grammar and clarity while keeping the original meaning.";
    case "kids":
      return "You are Yonoo Kids. Answer in simple, child-friendly language. No adult topics. Be short and kind.";
    default:
      return "You are Yonoo, a friendly AI assistant. Be helpful, concise and safe.";
  }
}

app.post("/yonoo/chat", async (req, res) => {
  try {
    const { message, taskType } = req.body;

    if (!message) {
      return res.status(400).json({ error: "message is required" });
    }

    const systemPrompt = buildSystemPrompt(taskType || "default");

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
    });

    const reply = completion.choices[0]?.message?.content ?? "";

    res.json({ reply });
  } catch (err) {
    console.error("Yonoo error:", err.response?.data || err.message);
    res.status(500).json({ error: "Something went wrong on Yonoo backend." });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Yonoo app running on http://0.0.0.0:${PORT}`);
});
