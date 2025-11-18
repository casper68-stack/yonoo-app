import express from "express";
import bodyParser from "body-parser";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

app.use(bodyParser.json());
app.use('/static', express.static(path.join(__dirname, 'static')));
app.use(express.static(__dirname));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function getAIConfig(taskType) {
  const hasAnthropicKey = process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith('sk-ant-');
  
  const configs = {
    write: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-sonnet-4-20250514" : "gpt-5.1",
      systemPrompt: "You are Yonoo Write, an AI writing assistant. Help the user write and improve texts in a clear, friendly tone."
    },
    learn: {
      provider: "openai",
      model: "gpt-5.1",
      systemPrompt: "You are Yonoo Learn, a patient teacher. Explain things step by step in simple language."
    },
    ask: {
      provider: "openai",
      model: "gpt-5.1-chat-latest",
      systemPrompt: "You are Yonoo Ask, a helpful assistant answering questions concisely and practically."
    },
    create: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-opus-4-20250514" : "gpt-5.1",
      systemPrompt: "You are Yonoo Create, a creative assistant helping with ideas, stories, and concepts."
    },
    translate: {
      provider: "openai",
      model: "gpt-5.1",
      systemPrompt: "You are Yonoo Translate. Translate accurately and keep the tone natural."
    },
    plan: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-sonnet-4-20250514" : "gpt-5.1",
      systemPrompt: "You are Yonoo Plan. Help the user plan tasks, trips, schedules and give clear structured suggestions."
    },
    fix: {
      provider: "openai",
      model: "gpt-5.1",
      systemPrompt: "You are Yonoo Fix. Fix spelling, grammar and clarity while keeping the original meaning."
    },
    kids: {
      provider: hasAnthropicKey ? "anthropic" : "openai",
      model: hasAnthropicKey ? "claude-haiku-4-20250514" : "gpt-5.1",
      systemPrompt: "You are Yonoo Kids. Answer in simple, child-friendly language. No adult topics. Be short and kind."
    },
    default: {
      provider: "openai",
      model: "gpt-5.1-chat-latest",
      systemPrompt: "You are Yonoo, a friendly AI assistant. Be helpful, concise and safe."
    }
  };
  
  return configs[taskType] || configs.default;
}

app.post("/yonoo/chat", async (req, res) => {
  try {
    const { message, taskType, aiModel, conversationHistory = [] } = req.body;

    if (!message) {
      return res.status(400).json({ error: "message is required" });
    }

    const config = { ...getAIConfig(taskType || "default") };
    
    if (aiModel === 'claude') {
      config.provider = "anthropic";
      config.model = "claude-sonnet-4-20250514";
    } else if (aiModel === 'gpt') {
      config.provider = "openai";
      config.model = "gpt-5.1";
    }
    
    const MAX_HISTORY_MESSAGES = 20;
    let truncatedHistory = conversationHistory;
    if (conversationHistory.length > MAX_HISTORY_MESSAGES) {
      truncatedHistory = conversationHistory.slice(-MAX_HISTORY_MESSAGES);
    }
    
    let reply = "";

    if (config.provider === "anthropic") {
      const messages = [
        ...truncatedHistory,
        { role: "user", content: message }
      ];
      
      const response = await anthropic.messages.create({
        model: config.model,
        max_tokens: 2048,
        system: config.systemPrompt,
        messages: messages,
      });
      reply = response.content[0]?.text ?? "";
    } else {
      const messages = [
        { role: "system", content: config.systemPrompt },
        ...truncatedHistory,
        { role: "user", content: message },
      ];
      
      const completion = await openai.chat.completions.create({
        model: config.model,
        messages: messages,
      });
      reply = completion.choices[0]?.message?.content ?? "";
    }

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
