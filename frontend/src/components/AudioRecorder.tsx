import React, { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Pause, Play, Square, Trash2 } from "lucide-react";
import { api } from "../api/client";

interface AudioRecorderProps {
  onTranscribed: (transcript: string, detectedLanguage: string) => void;
  conversationId?: string;
  languageHint?: string;
  disabled?: boolean;
  compact?: boolean;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

function selectSupportedMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({
  onTranscribed,
  conversationId,
  languageHint,
  disabled,
  compact = false,
}) => {
  const [phase, setPhase] = useState<"idle" | "recording" | "paused" | "transcribing">("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bars, setBars] = useState<number[]>(() => new Array(16).fill(12));
  const [error, setError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelledRef = useRef(false);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<number>(0);

  const cleanupMedia = () => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    if (timerRef.current) window.clearInterval(timerRef.current);
    rafRef.current = 0;
    timerRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    setBars(new Array(16).fill(12));
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      cleanupMedia();
    };
  }, []);

  const startVisualizer = (stream: MediaStream) => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    src.connect(analyser);
    audioCtxRef.current = ctx;
    analyserRef.current = analyser;

    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(data);
      const nextBars = Array.from({ length: 16 }, (_, idx) => {
        const val = data[idx] || 0;
        return Math.max(12, Math.min(100, Math.round((val / 255) * 100)));
      });
      setBars(nextBars);
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  const startRecording = async () => {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = selectSupportedMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onerror = () => {
        setError("Microphone recording failed.");
        cleanupMedia();
        setPhase("idle");
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const chosenMime = recorder.mimeType || mimeType || "audio/webm";
        const ext = chosenMime.includes("mp4") ? "m4a" : chosenMime.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(chunksRef.current, { type: chosenMime });
        cleanupMedia();

        if (wasCancelled) {
          setPhase("idle");
          setElapsedSec(0);
          return;
        }
        if (blob.size < 100) {
          setError("Recording was empty. Please speak clearly before stopping.");
          setPhase("idle");
          setElapsedSec(0);
          return;
        }

        setPhase("transcribing");
        try {
          const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: chosenMime });
          const res = await api.transcribeAudio(file, conversationId, languageHint, false);
          const text = (res.transcript || "").trim();
          if (!text) {
            setError("No speech was detected in the recording.");
          } else {
            onTranscribed(text, res.language || "en");
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : "Audio transcription failed.");
        } finally {
          setPhase("idle");
          setElapsedSec(0);
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsedSec(0);
      setPhase("recording");
      startVisualizer(stream);

      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("permission") || msg.includes("denied") || msg.includes("notallowed")) {
        setError("Microphone permission denied.");
      } else if (msg.includes("notfound") || msg.includes("device")) {
        setError("No microphone device detected.");
      } else {
        setError("Unable to access microphone.");
      }
      cleanupMedia();
      setPhase("idle");
    }
  };

  const togglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setPhase("paused");
    } else if (rec.state === "paused") {
      rec.resume();
      timerRef.current = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
      setPhase("recording");
    }
  };

  const stopAndSubmit = () => {
    cancelledRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupMedia();
      setPhase("idle");
    }
  };

  const formattedTime = `${String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:${String(
    elapsedSec % 60
  ).padStart(2, "0")}`;

  if (phase === "transcribing") {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--mm-border-strong)] bg-[var(--mm-cyan-soft)] px-3 py-2 text-xs font-medium text-[var(--mm-cyan)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Transcribing via Whisper...</span>
      </div>
    );
  }

  if (phase === "recording" || phase === "paused") {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5">
        <span
          className={`h-2 w-2 rounded-full ${
            phase === "recording" ? "bg-rose-500 animate-pulse" : "bg-amber-400"
          }`}
        />
        <span className="font-mono text-xs font-semibold text-[var(--mm-text)]">{formattedTime}</span>

        {/* Real-time AudioContext waveform */}
        <div className="flex h-5 items-center gap-0.5" aria-label="Live microphone waveform">
          {bars.slice(0, compact ? 10 : 16).map((h, i) => (
            <span
              key={i}
              className="w-1 rounded-full bg-[var(--mm-cyan)] transition-all duration-75"
              style={{ height: `${Math.max(18, phase === "paused" ? 18 : h)}%` }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={togglePause}
          aria-label={phase === "paused" ? "Resume recording" : "Pause recording"}
          className="rounded-lg border border-[var(--mm-border)] bg-[var(--mm-surface)] p-1.5 text-[var(--mm-text-secondary)] hover:text-[var(--mm-cyan)]"
        >
          {phase === "paused" ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>

        <button
          type="button"
          onClick={stopAndSubmit}
          aria-label="Stop and transcribe"
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--mm-cyan)] px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:brightness-110"
        >
          <Square className="h-3 w-3 fill-current" />
          <span>Transcribe</span>
        </button>

        <button
          type="button"
          onClick={cancelRecording}
          aria-label="Cancel recording"
          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={startRecording}
        aria-label="Record voice message"
        title="Record voice message (Whisper transcription into editable input)"
        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--mm-border)] bg-[var(--mm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--mm-text-secondary)] transition hover:border-[var(--mm-border-strong)] hover:text-[var(--mm-cyan)] disabled:opacity-50"
      >
        <Mic className="h-3.5 w-3.5" />
        {!compact && <span>Voice</span>}
      </button>
      {error && (
        <span role="alert" className="text-[11px] font-medium text-rose-400">
          {error}
        </span>
      )}
    </div>
  );
};
