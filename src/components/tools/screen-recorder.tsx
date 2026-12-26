"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Circle,
  Download,
  Mic,
  MicOff,
  MonitorPlay,
  Pause,
  Play,
  RotateCcw,
  Square,
  Video,
} from "lucide-react";
import { Notice } from "@/components/tools/ui";
import { downloadBlob, errorMessage, formatBytes } from "@/lib/utils";

type RecorderPhase = "idle" | "ready" | "recording" | "paused" | "finished";

const MIME_CANDIDATES: Array<{ mime: string; label: string; ext: string }> = [
  { mime: "video/webm;codecs=vp9,opus", label: "WebM (VP9 + Opus)", ext: "webm" },
  { mime: "video/webm;codecs=vp8,opus", label: "WebM (VP8 + Opus)", ext: "webm" },
  { mime: "video/webm", label: "WebM", ext: "webm" },
  { mime: "video/mp4;codecs=avc1,mp4a.40.2", label: "MP4 (H.264 + AAC)", ext: "mp4" },
  { mime: "video/mp4", label: "MP4", ext: "mp4" },
];

function pickSupportedMime(): { mime: string; label: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const candidate of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mime)) return candidate;
    } catch {
      // Continue.
    }
  }
  return null;
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function detectCodec(): { mime: string; label: string; ext: string } | null {
  if (typeof window === "undefined") return null;
  return pickSupportedMime();
}

export function ScreenRecorder() {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [supported] = useState(
    () =>
      typeof navigator !== "undefined" &&
      !!navigator.mediaDevices?.getDisplayMedia &&
      typeof MediaRecorder !== "undefined",
  );
  const [secure] = useState(() => (typeof window !== "undefined" ? window.isSecureContext : true));
  const [codec] = useState(detectCodec);
  const [useMic, setUseMic] = useState(false);
  const [useSystemAudio, setUseSystemAudio] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultExt, setResultExt] = useState("webm");
  const [micActive, setMicActive] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mixedStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const accumulatedRef = useRef(0);
  const resultUrlRef = useRef<string | null>(null);
  const countdownTimersRef = useRef<number[]>([]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  function releaseStreams() {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (mixedStreamRef.current) {
      mixedStreamRef.current.getTracks().forEach((track) => track.stop());
      mixedStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setMicActive(false);
  }

  useEffect(() => {
    return () => {
      clearTimer();
      countdownTimersRef.current.forEach((id) => window.clearTimeout(id));
      const active = recorderRef.current;
      if (active && active.state !== "inactive") active.stop();
      releaseStreams();
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, [clearTimer]);

  function cancelCountdown() {
    countdownTimersRef.current.forEach((id) => window.clearTimeout(id));
    countdownTimersRef.current = [];
    setCountdown(null);
  }

  function beginTimer() {
    startedAtRef.current = Date.now();
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setElapsed(accumulatedRef.current + (Date.now() - startedAtRef.current));
    }, 200);
  }

  function startRecorder() {
    if (!mixedStreamRef.current || !codec) return;
    chunksRef.current = [];
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    resultUrlRef.current = null;
    accumulatedRef.current = 0;
    setElapsed(0);

    try {
      const recorder = new MediaRecorder(mixedStreamRef.current, {
        mimeType: codec.mime,
        videoBitsPerSecond: 5_000_000,
        audioBitsPerSecond: 128_000,
      });
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: codec.mime.split(";")[0] });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          resultUrlRef.current = url;
          setResultBlob(blob);
          setResultUrl(url);
          setResultExt(codec.ext);
        }
        chunksRef.current = [];
      };
      recorder.onerror = () => {
        setError("The recording stopped unexpectedly. Try again with a smaller screen or a different browser.");
      };
      recorderRef.current = recorder;
      recorder.start(1000);
      setPhase("recording");
      beginTimer();
    } catch (err) {
      setError(errorMessage(err, "The recording could not be started."));
      releaseStreams();
      setPhase("idle");
    }
  }

  async function selectScreenWithCountdown() {
    setError(null);
    if (!supported) {
      setError("Screen recording isn’t available in this browser. Try the latest Chrome, Edge, Firefox or Safari on desktop.");
      return;
    }
    if (!codec) {
      setError("This browser can’t record video in a supported format. Try Chrome, Edge or Firefox.");
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: useSystemAudio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
      });
      screenStreamRef.current = screenStream;

      const videoTrack = screenStream.getVideoTracks()[0];
      if (!videoTrack) {
        throw new Error("No video track was shared.");
      }
      if (videoRef.current) {
        videoRef.current.srcObject = screenStream;
        videoRef.current.muted = true;
        await videoRef.current.play().catch(() => {});
      }

      // Optional microphone narration.
      let micStream: MediaStream | null = null;
      if (useMic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          micStreamRef.current = micStream;
          setMicActive(true);
        } catch {
          setMicActive(false);
          setError("Microphone access was blocked, so the recording will continue without narration.");
        }
      }

      const hasSystemAudio = screenStream.getAudioTracks().length > 0;
      if (hasSystemAudio || micStream) {
        const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) throw new Error("This browser can’t mix audio tracks.");
        const audioContext = new AudioCtor();
        audioContextRef.current = audioContext;
        const destination = audioContext.createMediaStreamDestination();
        if (hasSystemAudio) {
          const systemSource = audioContext.createMediaStreamSource(new MediaStream(screenStream.getAudioTracks()));
          systemSource.connect(destination);
        }
        if (micStream) {
          const micSource = audioContext.createMediaStreamSource(micStream);
          micSource.connect(destination);
        }
        // Safari requires an AudioContext to be resumed after a user gesture.
        await audioContext.resume().catch(() => {});
        const combined = new MediaStream([videoTrack, ...destination.stream.getAudioTracks()]);
        mixedStreamRef.current = combined;
      } else {
        mixedStreamRef.current = new MediaStream([videoTrack]);
      }

      // If the user stops sharing from the browser bar, end the recording cleanly.
      videoTrack.addEventListener("ended", () => {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          try {
            recorderRef.current.stop();
          } catch {
            // Ignore.
          }
          clearTimer();
          setPhase("finished");
          releaseStreams();
        } else {
          releaseStreams();
          setPhase("idle");
        }
      });

      setPhase("ready");

      // Give the user a moment to switch to the window they want to record.
      setCountdown(3);
      const tick = (remaining: number) => {
        if (remaining <= 0) {
          setCountdown(null);
          startRecorder();
          return;
        }
        setCountdown(remaining);
        const id = window.setTimeout(() => tick(remaining - 1), 1000);
        countdownTimersRef.current.push(id);
      };
      const first = window.setTimeout(() => tick(2), 1000);
      countdownTimersRef.current.push(first);
    } catch (err) {
      releaseStreams();
      setPhase("idle");
      const name = (err as { name?: string })?.name ?? "";
      if (name === "NotAllowedError" || name === "AbortError") {
        setError("Screen sharing was cancelled or blocked. Click “Start recording” again and pick a screen, window or tab to share.");
      } else if (name === "NotFoundError") {
        setError("No screen or window was available to share.");
      } else {
        setError(errorMessage(err, "Screen sharing could not be started."));
      }
    }
  }

  function pauseRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    recorder.pause();
    accumulatedRef.current += Date.now() - startedAtRef.current;
    clearTimer();
    setPhase("paused");
  }

  function resumeRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    recorder.resume();
    beginTimer();
    setPhase("recording");
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      if (recorder.state === "recording") accumulatedRef.current += Date.now() - startedAtRef.current;
      recorder.stop();
    }
    clearTimer();
    setElapsed(accumulatedRef.current);
    releaseStreams();
    setPhase("finished");
  }

  function resetAll() {
    cancelCountdown();
    clearTimer();
    releaseStreams();
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    resultUrlRef.current = null;
    accumulatedRef.current = 0;
    setElapsed(0);
    setError(null);
    setPhase("idle");
  }

  function download() {
    if (!resultBlob) return;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
    downloadBlob(resultBlob, `toolarium-screen-recording-${stamp}.${resultExt}`);
  }

  const live = phase === "recording" || phase === "paused" || phase === "ready";

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Video size={17} className="text-cosmic" aria-hidden="true" /> Screen Recorder
          </div>
          {phase === "recording" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 font-mono text-xs font-bold text-danger" data-testid="rec-timer">
              <span className="rec-dot" aria-hidden="true" /> {formatElapsed(elapsed)}
            </span>
          ) : phase === "paused" ? (
            <span className="rounded-full bg-warning-soft px-2.5 py-1 font-mono text-xs font-bold text-warning-ink">
              Paused · {formatElapsed(elapsed)}
            </span>
          ) : (
            <span className="badge badge-neutral">{codec ? codec.label : "Desktop browsers"}</span>
          )}
        </div>

        <div className="workspace-body space-y-4">
          {!secure ? (
            <Notice tone="warning">
              Screen recording needs a secure page (https:// or localhost). Open this site over HTTPS to record.
            </Notice>
          ) : null}
          {!supported ? (
            <Notice tone="warning">
              This browser doesn’t support screen capture with MediaRecorder. Desktop Chrome, Edge, Firefox and Safari
              work best; mobile browsers generally can’t record the screen.
            </Notice>
          ) : null}
          {error ? <Notice tone="error">{error}</Notice> : null}

          {/* Stage */}
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-line bg-[#0b0d13]">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-contain ${live ? "block" : "hidden"}`}
              data-testid="screen-live-preview"
            />
            {!live ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                {resultUrl ? (
                  <video
                    src={resultUrl}
                    controls
                    playsInline
                    className="h-full w-full rounded-xl bg-black object-contain"
                    data-testid="screen-result-video"
                  />
                ) : (
                  <>
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-white">
                      <MonitorPlay size={26} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-base font-bold text-white">Record your screen, a window or a browser tab</p>
                      <p className="mx-auto mt-1.5 max-w-md text-[0.82rem] leading-relaxed text-white/65">
                        Choose what to share in your browser’s picker. You can record a countdown, pause at any time and
                        optionally add narration from your microphone.
                      </p>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {/* Countdown overlay */}
            {countdown !== null ? (
              <div className="absolute inset-0 grid place-items-center bg-[#080a10]/82 backdrop-blur-sm" data-testid="rec-countdown">
                <div className="text-center">
                  <p className="font-mono text-7xl font-extrabold tracking-tight text-white">{countdown}</p>
                  <p className="mt-2 text-sm font-medium text-white/75">Switch to the window you want to record…</p>
                  <button type="button" onClick={() => { cancelCountdown(); resetAll(); }} className="btn btn-secondary btn-sm mt-4">
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {phase === "ready" && countdown === null ? (
              <div className="absolute inset-0 grid place-items-center bg-[#080a10]/55">
                <p className="text-sm font-semibold text-white">Preparing recorder…</p>
              </div>
            ) : null}

            {phase === "recording" ? (
              <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 font-mono text-xs font-bold text-white">
                <span className="rec-dot" aria-hidden="true" /> REC {formatElapsed(elapsed)}
              </div>
            ) : null}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {phase === "idle" || phase === "finished" ? (
              <>
                <button
                  type="button"
                  onClick={selectScreenWithCountdown}
                  disabled={!supported || !codec}
                  className="btn btn-cosmic"
                  data-testid="screen-start"
                >
                  <Circle size={15} className="fill-current" aria-hidden="true" /> Start recording
                </button>
                {resultUrl ? (
                  <button type="button" onClick={resetAll} className="btn btn-secondary">
                    <RotateCcw size={15} aria-hidden="true" /> Record again
                  </button>
                ) : null}
              </>
            ) : null}

            {phase === "recording" ? (
              <>
                <button type="button" onClick={pauseRecording} className="btn btn-secondary" data-testid="screen-pause">
                  <Pause size={15} aria-hidden="true" /> Pause
                </button>
                <button type="button" onClick={stopRecording} className="btn btn-danger" data-testid="screen-stop">
                  <Square size={14} className="fill-current" aria-hidden="true" /> Stop recording
                </button>
              </>
            ) : null}

            {phase === "paused" ? (
              <>
                <button type="button" onClick={resumeRecording} className="btn btn-cosmic" data-testid="screen-resume">
                  <Play size={15} aria-hidden="true" /> Resume
                </button>
                <button type="button" onClick={stopRecording} className="btn btn-danger" data-testid="screen-stop-paused">
                  <Square size={14} className="fill-current" aria-hidden="true" /> Stop &amp; save
                </button>
              </>
            ) : null}

            {phase === "ready" && countdown === null ? (
              <span className="text-sm text-ink-3">Waiting for the recorder…</span>
            ) : null}
          </div>

          {/* Options */}
          {phase === "idle" || phase === "finished" ? (
            <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3.5 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3">
                <input
                  type="checkbox"
                  checked={useSystemAudio}
                  onChange={(event) => setUseSystemAudio(event.target.checked)}
                  className="checkbox mt-0.5"
                  data-testid="screen-system-audio"
                />
                <span>
                  <span className="block text-sm font-bold text-ink">Capture tab / system audio</span>
                  <span className="mt-0.5 block text-[0.76rem] leading-relaxed text-ink-3">
                    Tick “Share tab audio” (Chrome/Edge) or share entire screen with audio in the picker. Support varies by
                    browser and OS.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3">
                <input
                  type="checkbox"
                  checked={useMic}
                  onChange={(event) => setUseMic(event.target.checked)}
                  className="checkbox mt-0.5"
                  data-testid="screen-mic"
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    {micActive ? <Mic size={14} className="text-cosmic" aria-hidden="true" /> : <MicOff size={14} className="text-ink-3" aria-hidden="true" />}
                    Microphone narration
                  </span>
                  <span className="mt-0.5 block text-[0.76rem] leading-relaxed text-ink-3">
                    Mix your microphone into the recording for voiceovers. You’ll be asked for permission when recording
                    starts.
                  </span>
                </span>
              </label>
            </div>
          ) : null}

          {resultUrl && resultBlob ? (
            <div className="rounded-2xl border border-cosmic/40 bg-cosmic-softer p-3.5" data-testid="screen-result">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <p className="text-sm font-bold text-ink">Recording ready</p>
                  <p className="text-[0.78rem] text-ink-2">
                    {formatElapsed(elapsed)} · {formatBytes(resultBlob.size)} · {resultExt.toUpperCase()}
                  </p>
                </div>
                <button type="button" onClick={download} className="btn btn-cosmic" data-testid="screen-download">
                  <Download size={15} aria-hidden="true" /> Download {resultExt.toUpperCase()}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <AlertTriangle size={15} className="text-warning" aria-hidden="true" /> Good to know
        </h2>
        <ul className="mt-2 space-y-1.5 text-[0.8rem] leading-relaxed text-ink-2">
          <li>
            <strong className="text-ink">Desktop only.</strong> Screen capture is not available in most mobile browsers.
          </li>
          <li>
            <strong className="text-ink">Format depends on your browser.</strong> Most browsers record WebM; Safari may
            record MP4. WebM plays in browsers and VLC — for editing in some apps, convert it first.
          </li>
          <li>
            <strong className="text-ink">Nothing is uploaded.</strong> Frames are recorded and saved entirely in this
            tab. Keep the tab open until you’ve downloaded the file.
          </li>
          <li>
            <strong className="text-ink">System audio is limited.</strong> Browsers only share tab audio from Chromium
            browsers, and whole-screen audio is OS dependent. Microphone narration works wherever mic permission is
            granted.
          </li>
        </ul>
      </div>
    </div>
  );
}
