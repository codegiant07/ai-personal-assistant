# AI Personal Assistant - Maya

A personal AI voice assistant with a 3D animated avatar that listens to your voice, responds with AI-generated text, and speaks back using text-to-speech — all running on **free APIs** with zero cost.

---

## Tech Stack & Explanation

### Frontend

| Technology | Version | Purpose |
|---|---|---|
| **React** | 18.3 | UI framework — component-based architecture for building the interactive assistant interface |
| **Vite** | 6.1 | Build tool & dev server — provides instant HMR (Hot Module Replacement) and fast bundling |
| **TailwindCSS** | 3.4 | Utility-first CSS framework — dark theme UI with responsive layout |
| **Three.js** | 0.183 | 3D rendering engine — renders the GLB avatar model in a WebGL canvas |
| **React Three Fiber** | 8.17 | React renderer for Three.js — declarative 3D scene management inside React components |
| **@react-three/drei** | 9.117 | Helper library for R3F — provides `useGLTF` for loading 3D models |

### Backend

| Technology | Version | Purpose |
|---|---|---|
| **Node.js** | 18+ | JavaScript runtime for the server |
| **Express** | 4.21 | HTTP server framework — handles API routes (`/chat`, `/transcribe`) |
| **Multer** | 2.1 | File upload middleware — handles audio file uploads from the browser mic |
| **OpenAI SDK** | 4.82 | API client — connects to Groq's OpenAI-compatible endpoint |
| **dotenv** | 16.4 | Environment variable loader — reads `.env` for API keys |
| **CORS** | 2.8 | Cross-origin middleware — allows frontend to call backend APIs |

### AI & Voice Services

| Service | Cost | Purpose |
|---|---|---|
| **Groq API** (Llama 3.3 70B) | Free | AI chat — generates intelligent, conversational replies |
| **Groq Whisper** (whisper-large-v3) | Free | Speech-to-Text — transcribes recorded audio from the microphone |
| **Browser SpeechSynthesis API** | Free | Text-to-Speech — speaks Maya's replies aloud using the OS voice engine |
| **Browser MediaRecorder API** | Free | Audio capture — records microphone input as WebM audio blobs |

### 3D Avatar

| Technology | Purpose |
|---|---|
| **Ready Player Me GLB Model** | Female avatar with full morph target (blend shape) support |
| **Morph Targets / Visemes** | Lip-sync animation — maps phonemes to mouth shapes |
| **Skeletal Animation** | Bone-based idle motion — head sway, breathing, floating |
| **Quaternion Bone Posing** | Precise arm positioning computed from bind-pose quaternions |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client)                         │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐ │
│  │   App.jsx    │  │  ChatBox.jsx │  │     Avatar3D.jsx      │ │
│  │  (Orchestr.) │  │  (Messages)  │  │  (3D Scene + Anims)   │ │
│  └──────┬───────┘  └──────────────┘  └───────────┬───────────┘ │
│         │                                        │              │
│         │  State: messages, isSpeaking,           │ Three.js     │
│         │  viseme, isListening, isLoading         │ Canvas       │
│         │                                        │              │
│  ┌──────┴───────┐  ┌──────────────┐  ┌───────────┴───────────┐ │
│  │   api.js     │  │  speech.js   │  │      tts.js           │ │
│  │  (HTTP calls)│  │ (MediaRec.)  │  │ (SpeechSynthesis +    │ │
│  │              │  │              │  │  Viseme generation)    │ │
│  └──────┬───────┘  └──────┬───────┘  └───────────────────────┘ │
│         │                 │                                     │
└─────────┼─────────────────┼─────────────────────────────────────┘
          │                 │
          │  Vite Proxy     │  Vite Proxy
          │  /chat          │  /transcribe
          │                 │
┌─────────┼─────────────────┼─────────────────────────────────────┐
│         ▼                 ▼          SERVER (Node.js/Express)   │
│  ┌─────────────────────────────────┐                            │
│  │          routes.js              │                            │
│  │                                 │                            │
│  │  POST /chat ──────────────────┐ │                            │
│  │    → openaiService.js         │ │                            │
│  │    → Groq Llama 3.3 70B ─────┼─┼──→ api.groq.com           │
│  │    ← { reply }               │ │                            │
│  │                               │ │                            │
│  │  POST /transcribe ───────────┐│ │                            │
│  │    → multer (audio upload)   ││ │                            │
│  │    → Groq Whisper API ───────┼┼─┼──→ api.groq.com           │
│  │    ← { text }               ││ │                            │
│  └──────────────────────────────┘┘ │                            │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Voice Input → AI Reply → Voice Output

```
  User holds mic button
        │
        ▼
  ┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
  │ MediaRecorder│────▶│ POST /transcr│────▶│ Groq Whisper    │
  │ (browser)   │     │ ibe (Express)│     │ (STT, free)     │
  │ WebM audio  │     │ multer upload│     │ whisper-large-v3│
  └─────────────┘     └──────┬───────┘     └────────┬────────┘
                              │                      │
                              │◀─── transcribed text─┘
                              ▼
  ┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
  │ App.jsx     │────▶│ POST /chat   │────▶│ Groq Llama 3.3  │
  │ handleSend()│     │ (Express)    │     │ (AI chat, free) │
  └─────────────┘     └──────┬───────┘     └────────┬────────┘
                              │                      │
                              │◀─── reply text ──────┘
                              ▼
  ┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
  │ tts.js      │────▶│ SpeechSynth  │────▶│ Avatar3D.jsx    │
  │ speak()     │     │ (browser TTS)│     │ Lip-sync visemes│
  │ + viseme gen│     │ OS voices    │     │ + idle animation│
  └─────────────┘     └──────────────┘     └─────────────────┘
```

---

## 3D Avatar Rendering Pipeline

```
  avatar.glb (Ready Player Me)
        │
        ▼
  ┌──────────────────────────────────────┐
  │         useGLTF("/avatar.glb")       │
  │  Loads: meshes, bones, morph targets │
  └──────────────┬───────────────────────┘
                 │
        ┌────────┴────────┐
        ▼                 ▼
  ┌───────────┐    ┌──────────────┐
  │  Meshes   │    │    Bones     │
  │           │    │              │
  │ • Head    │    │ • Head       │
  │ • Body    │    │ • Neck       │
  │ • Eyes    │    │ • Spine(0-2) │
  │ • Hair    │    │ • L/R Arm    │
  │ • Outfit  │    │ • L/R ForeArm│
  └─────┬─────┘    │ • L/R Hand   │
        │          │ • Hips       │
        ▼          └──────┬───────┘
  ┌───────────┐           │
  │  Morph    │           ▼
  │  Targets  │    ┌──────────────────┐
  │           │    │ Bone Animations  │
  │ • 15 vise-│    │ (useFrame loop)  │
  │   mes for │    │                  │
  │   lip-sync│    │ • Head sway      │
  │ • Blink L │    │ • Neck micro-sway│
  │ • Blink R │    │ • Spine breathing│
  │ • Eye gaze│    │ • Floating (Hips)│
  │ • Brow up │    │ • Arms at sides  │
  │ • Smile   │    │   (quaternion    │
  │ • Squint  │    │    posing)       │
  │ • Cheek   │    └──────────────────┘
  │   puff    │
  └───────────┘
```

### Morph Target Animations (per frame)

| Animation | Trigger | Frequency |
|---|---|---|
| **Lip-sync (visemes)** | While speaking | Every frame, driven by `tts.js` |
| **Eye blink** | Automatic | Every 2.5–6.5 seconds, ~150ms duration |
| **Eye dart** | Automatic | Every 4–11 seconds, quick glance + return |
| **Eyebrow raise** | Speaking / micro-expression | Continuous subtle + random bursts |
| **Resting smile** | Always | Gentle idle smile, reduced when speaking |
| **Eye squint** | Micro-expression | Random, every 5–15 seconds |
| **Cheek puff** | Micro-expression | Random, every 5–15 seconds |
| **Jaw open** | While speaking | Subtle, synced with speech |

### Bone Animations (per frame)

| Bone | Animation | Speed |
|---|---|---|
| **Head** | Y/X/Z rotation sway | 0.22–0.35 Hz, amplified when speaking |
| **Neck** | Complementary micro-sway | 0.13–0.18 Hz |
| **Spine / Spine1 / Spine2** | Breathing expansion | ~0.9 Hz (~4s cycle) |
| **Hips** | Gentle floating | 0.5 Hz sine wave, ±0.008 units |
| **Arms** | Static posed at sides | Set once via quaternions |

---

## Lighting Setup (3-Point Studio)

```
                    ┌─── Spot (hair highlight)
                    │    [0, 3.5, 0.8]
                    ▼
              ╔═══════════╗
              ║           ║ ◀── Rim light (cyan, behind)
   Fill ────▶ ║   AVATAR  ║     [-1.5, 1.2, -2.5]
  (cool left) ║           ║
  [-2.5,1.5]  ╚═══════════╝
                    ▲
                    │
              Key light (warm, upper-right)
              [2, 2.5, 3]

        + Ambient fill (0.6 intensity)
        + Under-chin point light
        + Dynamic cyan accent (glows when speaking)
```

---

## Project Structure

```
ai-personal-assistant/
├── server/
│   ├── index.js              # Express server, port 3001
│   ├── openaiService.js      # Groq Llama 3.3 70B chat completion
│   ├── ttsService.js         # Placeholder (TTS runs on frontend)
│   └── routes.js             # POST /chat, POST /transcribe
├── client/
│   ├── index.html            # Entry HTML
│   ├── vite.config.js        # Vite + proxy to backend
│   ├── tailwind.config.js    # TailwindCSS config
│   ├── postcss.config.js     # PostCSS config
│   ├── public/
│   │   ├── avatar.glb        # 3D avatar model (Ready Player Me)
│   │   └── avatar.png        # 2D fallback avatar image
│   └── src/
│       ├── main.jsx           # React entry point
│       ├── App.jsx            # Main app — state, mic, chat, TTS orchestration
│       ├── components/
│       │   ├── Avatar3D.jsx   # 3D avatar scene (Three.js + R3F)
│       │   ├── Avatar.jsx     # 2D avatar fallback
│       │   ├── ChatBox.jsx    # Scrollable message list
│       │   ├── MicButton.jsx  # Mic button component
│       │   └── MessageBubble.jsx # Chat bubble styling
│       ├── services/
│       │   ├── api.js         # sendMessage(), transcribeAudio()
│       │   ├── speech.js      # MediaRecorder start/stop
│       │   └── tts.js         # SpeechSynthesis + viseme generation
│       └── styles/
│           └── global.css     # Tailwind directives + animations
├── .env                       # GROQ_API_KEY
├── package.json               # Server dependencies
└── README.md                  # This file
```

---

## Setup & Run

### Prerequisites

- Node.js 18+
- Free [Groq API key](https://console.groq.com/keys)

### 1. Add API Key

```bash
# Edit .env in the project root
GROQ_API_KEY=gsk_your_key_here
```

### 2. Install & Run Backend

```bash
cd ai-personal-assistant
npm install
node server/index.js
# → Server running on http://localhost:3001
```

### 3. Install & Run Frontend

```bash
cd ai-personal-assistant/client
npm install
npm run dev
# → http://127.0.0.1:5173
```

### 4. Open in Chrome

Navigate to `http://127.0.0.1:5173`. Hold the mic button, speak, release — Maya will reply.

---

## How It Works

1. **User holds the mic button** → `MediaRecorder` captures audio as a WebM blob
2. **User releases** → blob is uploaded via `POST /transcribe` → Groq Whisper transcribes it
3. **Transcribed text** is sent via `POST /chat` → Groq Llama 3.3 70B generates a reply
4. **Reply text** is spoken via `SpeechSynthesis API` → `tts.js` also generates viseme timing
5. **Visemes** drive the 3D avatar's lip-sync morph targets in real-time
6. **Idle animations** (blink, eye dart, breathing, head sway, smile, micro-expressions) run continuously

---

## Cost: $0

| Service | Provider | Cost |
|---|---|---|
| AI Chat | Groq (Llama 3.3 70B) | Free tier |
| Speech-to-Text | Groq (Whisper large-v3) | Free tier |
| Text-to-Speech | Browser SpeechSynthesis | Built-in, free |
| Audio Recording | Browser MediaRecorder | Built-in, free |
| 3D Avatar Model | Ready Player Me | Free |

---

## Browser Support

| Browser | Mic | TTS | 3D Avatar |
|---|---|---|---|
| Chrome | ✅ | ✅ | ✅ |
| Edge | ✅ | ✅ | ✅ |
| Safari | ⚠️ | ✅ | ✅ |
| Firefox | ❌ | ✅ | ✅ |

---

## License

MIT
