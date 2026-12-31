import { useEffect, useState, type RefObject } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";

function clock(n: number) {
  const s = Math.max(0, Math.floor(n || 0));
  return [Math.floor(s / 60), s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function Player({
  audio,
  player,
  onTime,
}: {
  audio: string;
  player: RefObject<HTMLAudioElement | null>;
  onTime: (s: number) => void;
}) {
  const [played, setTime] = useState(0),
    [duration, length] = useState(0),
    [playing, change] = useState(false),
    [rate, speed] = useState(1),
    [muted, mute] = useState(false),
    [peaks, set] = useState<number[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!audio) return;
    let active = true;
    // Decode the already-authorized playback blob at 8 kHz for a compact waveform.
    fetch(audio)
      .then((r) => r.arrayBuffer())
      .then((bytes) =>
        new OfflineAudioContext(1, 1, 8000).decodeAudioData(bytes),
      )
      .then((buffer) => {
        if (!active) return;
        const pcm = buffer.getChannelData(0),
          size = 116;
        const values = Array.from({ length: size }, (_, i) => {
          let peak = 0;
          const end = Math.floor(((i + 1) * pcm.length) / size);
          for (let j = Math.floor((i * pcm.length) / size); j < end; j++)
            peak = Math.max(peak, Math.abs(pcm[j]));
          return peak;
        });
        const max = Math.max(0.0001, ...values);
        set(values.map((n) => Math.sqrt(n / max)));
      })
      .catch(() => {
        if (active) set([]);
      });
    return () => {
      active = false;
    };
  }, [audio]);
  function seek(value: number) {
    const el = player.current;
    if (!el || !duration) return;
    el.currentTime = Math.max(0, Math.min(value, duration));
    setTime(el.currentTime);
    onTime(el.currentTime);
  }
  const progress = duration ? played / duration : 0;
  return (
    <div className="player">
      <audio
        ref={player}
        preload="auto"
        src={audio || undefined}
        onLoadedMetadata={(e) => length(e.currentTarget.duration)}
        onPlay={() => {
          change(true);
          fail(false);
        }}
        onPause={() => change(false)}
        onError={() => fail(true)}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime);
          onTime(e.currentTarget.currentTime);
        }}
      />
      <div className={"wave" + (peaks.length ? "" : " pendingWave")}>
        {peaks.map((v, i) => (
          <i
            key={i}
            className={i / peaks.length < progress ? "past" : ""}
            style={{ height: Math.max(6, v * 100) + "%" }}
          />
        ))}
        <span style={{ left: progress * 100 + "%" }} />
        <input
          type="range"
          aria-label="Seek recording"
          min={0}
          max={duration || 0}
          value={Math.min(duration, played)}
          step={0.05}
          aria-valuetext={clock(played) + " of " + clock(duration)}
          onChange={(e) => seek(Number(e.target.value))}
        />
      </div>
      <div className="row">
        <button
          className="play"
          disabled={!duration}
          aria-label={playing ? "Pause recording" : "Play recording"}
          onClick={() => {
            const el = player.current;
            if (!el) return;
            if (el.paused) el.play().catch(() => fail(true));
            else el.pause();
          }}
        >
          {playing ? (
            <Pause size={15} fill="currentColor" />
          ) : (
            <Play size={15} fill="currentColor" />
          )}
        </button>
        <button
          className="icon"
          aria-label="Back 10 seconds"
          title="Back 10 seconds"
          onClick={() => seek(played - 10)}
        >
          <RotateCcw size={15} />
        </button>
        <button
          className="icon"
          aria-label="Forward 10 seconds"
          title="Forward 10 seconds"
          onClick={() => seek(played + 10)}
        >
          <RotateCw size={15} />
        </button>
        <span className="timer">
          {clock(played)} <span>/ {clock(duration)}</span>
        </span>
        <button
          title="Playback speed"
          aria-label={"Playback speed " + rate + " times"}
          className="rate"
          onClick={() => {
            const n = rate === 2 ? 0.75 : rate + 0.25;
            if (player.current) player.current.playbackRate = n;
            speed(n);
          }}
        >
          {rate}×
        </button>
        <button
          className="icon"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={() => {
            if (player.current) player.current.muted = !muted;
            mute(!muted);
          }}
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      </div>
      {error && (
        <small className="error">
          Playback unavailable. Reload the case to retry.
        </small>
      )}
    </div>
  );
}
