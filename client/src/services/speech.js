let mediaRecorder = null;
let audioChunks = [];
let micStream = null;

export function startRecording(onReady) {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    onReady?.(null);
    return;
  }

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((stream) => {
      audioChunks = [];
      micStream = stream;
      mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstart = () => onReady?.(null);
      mediaRecorder.start();
    })
    .catch((err) => {
      console.error("Mic access error:", err);
      onReady?.(
        "Microphone access denied. Click the lock icon in your address bar, allow microphone, and reload."
      );
    });
}

export function stopRecording() {
  return new Promise((resolve) => {
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
      resolve(null);
      return;
    }

    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: "audio/webm" });
      audioChunks = [];

      if (micStream) {
        micStream.getTracks().forEach((t) => t.stop());
        micStream = null;
      }
      mediaRecorder = null;

      resolve(blob);
    };

    mediaRecorder.stop();
  });
}

export function isRecording() {
  return mediaRecorder?.state === "recording";
}

// Silence detection: resolve true if audio has meaningful volume
export function detectSilence(stream, threshold = 0.01, duration = 1500) {
  return new Promise((resolve) => {
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    let silentSince = Date.now();
    let hadSound = false;

    const check = () => {
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length / 255;

      if (avg > threshold) {
        hadSound = true;
        silentSince = Date.now();
      }

      if (hadSound && Date.now() - silentSince > duration) {
        ctx.close();
        resolve(true);
        return;
      }

      requestAnimationFrame(check);
    };
    check();
  });
}
