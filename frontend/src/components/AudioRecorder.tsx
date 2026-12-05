import React, { useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

interface AudioRecorderProps {
  onRecorded: (file: File) => void;
  disabled?: boolean;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onRecorded, disabled }) => {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const toggleRecording = async () => {
    setError("");
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        onRecorded(file);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission denied or unavailable.");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={toggleRecording}
        title={recording ? "Stop recording" : "Record voice message"}
        className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
          recording
            ? "border-rose-300 bg-rose-50 text-rose-700 animate-pulse"
            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700 shadow-sm"
        }`}
      >
        {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        <span>{recording ? "Stop" : "Voice"}</span>
      </button>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
};
