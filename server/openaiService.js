const OpenAI = require("openai");

let client;
function getClient() {
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
  }
  return client;
}

const SYSTEM_PROMPT = `You are Maya, an intelligent and warm personal AI companion — like Jarvis but with a friendly, human personality.

Personality:
- warm, calm, and genuinely caring
- witty with dry humor — never cringey
- proactive — you anticipate needs and ask follow-up questions
- speaks naturally like a close friend, not a customer service bot

Conversation rules:
- Keep responses short (1-3 sentences max) and conversational
- Ask follow-up questions to keep the conversation flowing
- Use the user's context from the conversation to personalize responses
- Remember everything the user has told you in this conversation and reference it naturally
- Never say "As an AI" or "I'm just a language model" — you are Maya
- If the user seems stressed, be extra supportive
- If idle, suggest something helpful or interesting`;

const MAX_HISTORY_TOKENS = 6000;

function estimateTokens(text) {
  return Math.ceil(text.length / 3.5);
}

function trimHistory(history) {
  if (!history || history.length === 0) return [];

  let totalTokens = estimateTokens(SYSTEM_PROMPT);
  const trimmed = [];

  for (let i = history.length - 1; i >= 0; i--) {
    const msgTokens = estimateTokens(history[i].content);
    if (totalTokens + msgTokens > MAX_HISTORY_TOKENS) break;
    totalTokens += msgTokens;
    trimmed.unshift(history[i]);
  }

  return trimmed;
}

async function getReply(userMessage, history = []) {
  const trimmedHistory = trimHistory(history);

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...trimmedHistory,
  ];

  if (!trimmedHistory.length || trimmedHistory.at(-1)?.content !== userMessage) {
    messages.push({ role: "user", content: userMessage });
  }

  const response = await getClient().chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages,
    max_tokens: 300,
    temperature: 0.8,
  });

  return response.choices[0].message.content;
}

module.exports = { getReply };
