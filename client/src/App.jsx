import { useState, useRef, useCallback, useEffect, Suspense } from "react";
import Avatar3D from "./components/Avatar3D";
import { startRecording, stopRecording } from "./services/speech";
import { sendMessage, transcribeAudio } from "./services/api";
import { speak, stopSpeaking } from "./services/tts";

const STATE = { IDLE: "idle", LISTENING: "listening", THINKING: "thinking", SPEAKING: "speaking" };

const STORAGE_KEY = "maya_conversation_history";
const MAX_LOCAL_MESSAGES = 100;

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.slice(-MAX_LOCAL_MESSAGES);
  } catch { /* corrupted data */ }
  return [];
}

function saveHistory(history) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_LOCAL_MESSAGES)));
  } catch { /* quota exceeded — silently skip */ }
}

export default function App() {
  const [avatarState, setAvatarState] = useState(STATE.IDLE);
  const [viseme, setViseme] = useState("viseme_sil");
  const [subtitle, setSubtitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [autoListen, setAutoListen] = useState(false);
  const [error, setError] = useState(null);
  const [textInput, setTextInput] = useState("");
  const [showTextInput, setShowTextInput] = useState(false);

  const conversationRef = useRef(loadHistory());
  const isProcessingRef = useRef(false);
  const autoListenRef = useRef(false);
  const avatarStateRef = useRef(STATE.IDLE);
  const greetedRef = useRef(false);
  const silenceTimerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { avatarStateRef.current = avatarState; }, [avatarState]);

  // ---- Core functions use refs only (no stale closures) ----

  const doStartListening = useCallback(() => {
    if (isProcessingRef.current) return;
    if (avatarStateRef.current === STATE.SPEAKING) return;
    if (avatarStateRef.current === STATE.LISTENING) return;

    stopSpeaking();
    setViseme("viseme_sil");
    setTranscript("");
    setError(null);

    startRecording((err) => {
      if (err) {
        setError(err);
        setAvatarState(STATE.IDLE);
      } else {
        setAvatarState(STATE.LISTENING);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => doStopAndProcess(), 8000);
      }
    });
  }, []);

  const doStopAndProcess = useCallback(async () => {
    if (avatarStateRef.current !== STATE.LISTENING) return;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setAvatarState(STATE.THINKING);

    try {
      const audioBlob = await stopRecording();
      if (!audioBlob) {
        setAvatarState(STATE.IDLE);
        if (autoListenRef.current) setTimeout(() => doStartListening(), 500);
        return;
      }
      const text = await transcribeAudio(audioBlob);
      if (text && text.trim()) {
        doProcessMessage(text.trim());
      } else {
        setAvatarState(STATE.IDLE);
        if (autoListenRef.current) setTimeout(() => doStartListening(), 500);
      }
    } catch {
      setAvatarState(STATE.IDLE);
      if (autoListenRef.current) setTimeout(() => doStartListening(), 1000);
    }
  }, []);

  const doProcessMessage = useCallback(async (text) => {
    if (!text.trim() || isProcessingRef.current) return;
    isProcessingRef.current = true;
    setTranscript(text);
    setAvatarState(STATE.THINKING);
    setSubtitle("");

    conversationRef.current.push({ role: "user", content: text });
    saveHistory(conversationRef.current);

    try {
      const { reply } = await sendMessage(text, conversationRef.current);
      conversationRef.current.push({ role: "assistant", content: reply });
      saveHistory(conversationRef.current);
      setSubtitle(reply);
      setAvatarState(STATE.SPEAKING);

      speak(
        reply,
        () => {},
        () => {
          setAvatarState(STATE.IDLE);
          setViseme("viseme_sil");
          isProcessingRef.current = false;
          if (autoListenRef.current) {
            setTimeout(() => doStartListening(), 400);
          }
        },
        (v) => setViseme(v)
      );
    } catch {
      setAvatarState(STATE.IDLE);
      setSubtitle("Sorry, something went wrong.");
      isProcessingRef.current = false;
      if (autoListenRef.current) {
        setTimeout(() => doStartListening(), 1000);
      }
    }
  }, []);

  const clearMemory = useCallback(() => {
    conversationRef.current = [];
    saveHistory([]);
    setSubtitle("Memory cleared. Let's start fresh!");
  }, []);

  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;

    const hasHistory = conversationRef.current.length > 0;
    const greeting = hasHistory
      ? "Hey, welcome back! I remember our last chat. What's on your mind?"
      : "Hey! I'm Maya. What are you working on today?";

    const timer = setTimeout(() => {
      setSubtitle(greeting);
      setAvatarState(STATE.SPEAKING);
      isProcessingRef.current = true;
      speak(
        greeting,
        () => {},
        () => {
          setAvatarState(STATE.IDLE);
          setViseme("viseme_sil");
          isProcessingRef.current = false;
          if (autoListenRef.current) {
            setTimeout(() => doStartListening(), 400);
          }
        },
        (v) => setViseme(v)
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  const toggleAutoListen = useCallback(() => {
    if (autoListenRef.current) {
      setAutoListen(false);
      autoListenRef.current = false;
      if (avatarStateRef.current === STATE.LISTENING) {
        stopRecording();
        setAvatarState(STATE.IDLE);
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
      }
    } else {
      setAutoListen(true);
      autoListenRef.current = true;
      if (avatarStateRef.current === STATE.IDLE && !isProcessingRef.current) {
        setTimeout(() => doStartListening(), 200);
      }
    }
  }, []);

  const handleMicDown = useCallback(() => {
    if (isProcessingRef.current && avatarStateRef.current !== STATE.IDLE) return;
    doStartListening();
  }, []);

  const handleMicUp = useCallback(() => {
    if (avatarStateRef.current === STATE.LISTENING) {
      doStopAndProcess();
    }
  }, []);

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (textInput.trim() && !isProcessingRef.current) {
      doProcessMessage(textInput.trim());
      setTextInput("");
    }
  };

  const stateLabel = {
    [STATE.IDLE]: autoListen ? "Listening for you..." : "Ready",
    [STATE.LISTENING]: "Listening...",
    [STATE.THINKING]: "Thinking...",
    [STATE.SPEAKING]: "Speaking...",
  };

  const stateColor = {
    [STATE.IDLE]: autoListen ? "text-green-400" : "text-gray-400",
    [STATE.LISTENING]: "text-green-400",
    [STATE.THINKING]: "text-amber-400",
    [STATE.SPEAKING]: "text-cyan-400",
  };

  return (
    <div className="h-full flex flex-col bg-gray-950 max-w-2xl mx-auto relative">
      <div className="flex-1 relative overflow-hidden min-h-0">
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center bg-gray-950">
              <div className="text-cyan-400 text-sm animate-pulse">Loading Maya...</div>
            </div>
          }
        >
          <Avatar3D viseme={viseme} avatarState={avatarState} />
        </Suspense>

        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            onClick={clearMemory}
            title="Clear conversation memory"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-gray-800/80 text-gray-400 border border-gray-700/50 hover:border-red-500/50 hover:text-red-400 transition-all"
          >
            Clear Memory
          </button>
          <button
            onClick={toggleAutoListen}
            title={autoListen ? "Disable always-listening" : "Enable always-listening"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              autoListen
                ? "bg-green-500/20 text-green-400 border border-green-500/40"
                : "bg-gray-800/80 text-gray-400 border border-gray-700/50 hover:border-gray-600"
            }`}
          >
            {autoListen ? "● Auto-Listen ON" : "○ Auto-Listen"}
          </button>
        </div>

        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 text-center pointer-events-none z-10">
          <h2 className="text-lg font-semibold text-cyan-300 drop-shadow-lg">Maya</h2>
          <p className={`text-xs drop-shadow ${stateColor[avatarState]}`}>
            {stateLabel[avatarState]}
          </p>
        </div>

        {subtitle && (
          <div className="absolute bottom-2 left-4 right-4 z-10 pointer-events-none">
            <p className="text-center text-sm text-white/90 bg-black/50 backdrop-blur-sm rounded-xl px-4 py-2 leading-relaxed">
              {subtitle}
            </p>
          </div>
        )}

        {transcript && avatarState === STATE.THINKING && (
          <div className="absolute top-4 left-4 right-16 z-10 pointer-events-none">
            <p className="text-xs text-gray-400 bg-black/30 backdrop-blur-sm rounded-lg px-3 py-1.5">
              You: &ldquo;{transcript}&rdquo;
            </p>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-gray-950 to-transparent pointer-events-none" />
      </div>

      {error && (
        <div className="mx-4 mb-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
          {error}
        </div>
      )}

      <footer className="flex-shrink-0 pb-4 pt-2 px-4">
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => { setShowTextInput(!showTextInput); setTimeout(() => inputRef.current?.focus(), 100); }}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-800/80 hover:bg-gray-700 transition-colors"
            title="Type a message"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-gray-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
            </svg>
          </button>

          <button
            onMouseDown={handleMicDown}
            onMouseUp={handleMicUp}
            onMouseLeave={avatarState === STATE.LISTENING ? handleMicUp : undefined}
            onTouchStart={(e) => { e.preventDefault(); handleMicDown(); }}
            onTouchEnd={(e) => { e.preventDefault(); handleMicUp(); }}
            onContextMenu={(e) => e.preventDefault()}
            disabled={avatarState === STATE.THINKING}
            className={`relative w-16 h-16 rounded-full flex items-center justify-center select-none transition-all duration-300 ${
              avatarState === STATE.LISTENING
                ? "bg-green-500 scale-110 shadow-[0_0_30px_rgba(34,197,94,0.4)]"
                : avatarState === STATE.SPEAKING
                ? "bg-cyan-600 shadow-[0_0_20px_rgba(6,182,212,0.3)]"
                : avatarState === STATE.THINKING
                ? "bg-amber-600 animate-pulse"
                : "bg-gray-700 hover:bg-gray-600 active:scale-95"
            }`}
          >
            {avatarState === STATE.LISTENING && (
              <span className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-30" />
            )}
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-7 h-7 text-white relative z-10">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
          </button>

          {avatarState === STATE.SPEAKING && (
            <button
              onClick={() => {
                stopSpeaking();
                setAvatarState(STATE.IDLE);
                setViseme("viseme_sil");
                isProcessingRef.current = false;
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 transition-colors"
              title="Stop speaking"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" className="w-4 h-4 text-red-400">
                <rect x="6" y="6" width="12" height="12" rx="1" />
              </svg>
            </button>
          )}
        </div>

        {showTextInput && (
          <form onSubmit={handleTextSubmit} className="flex items-center gap-2 mt-3">
            <input
              ref={inputRef}
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a message..."
              disabled={avatarState === STATE.THINKING}
              className="flex-1 bg-gray-800 text-white text-sm rounded-full px-5 py-2.5 border border-gray-700 focus:border-cyan-500 focus:outline-none placeholder-gray-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={avatarState === STATE.THINKING || !textInput.trim()}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </button>
          </form>
        )}

        <p className="text-center text-[10px] text-gray-600 mt-2">
          {autoListen ? "Always listening — speak naturally" : "Hold mic to talk · Click keyboard to type"}
        </p>
      </footer>
    </div>
  );
}
