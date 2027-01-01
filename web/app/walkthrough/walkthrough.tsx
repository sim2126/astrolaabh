"use client";

import { useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Download,
  ListVideo,
  Play,
  AudioLines,
  BookOpen,
} from "lucide-react";
import { Mark } from "../common";
import times from "./times.json";

const chapters = [
  "Prioritize the review queue",
  "Flag a WhatsApp guarantee",
  "Read a chat screenshot",
  "Import a Google Meet transcript",
  "Transcribe a support call",
  "Correct and approve a recap",
  "Explore team insights",
  "Check the test results",
];
const repo = "https://github.com/sim2126/astrolaabh";
function time(n: number) {
  return Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
}
export default function Walkthrough() {
  const movie = useRef<HTMLVideoElement>(null);
  const [current, active] = useState(0);
  const [duration, length] = useState(0);
  const [playing, play] = useState(false);
  const [failed, fail] = useState(false);
  return (
    <main className="watch">
      <div className="watchNav">
        <div>
          <a className="brand" href="/" aria-label="AstroLaabh home">
            <Mark />
            AstroLaabh
          </a>
          <a className="btn" href="/#guide">
            Try the demo <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      <div className="watchBody">
        <div className="watchTitle">
          <div>
            <span className="overline">Product walkthrough</span>
            <h1>From conversation to follow-up</h1>
            <p>
              Follow four synthetic inputs through review. The Google Meet
              example uses a transcript import.
            </p>
          </div>
          <a
            href="/walkthrough.mp4"
            download="AstroLaabh-walkthrough.mp4"
            className="btn"
          >
            <Download size={16} />
            Download MP4
          </a>
        </div>
        <div className="watchGrid">
          <section className="film">
            <video
              ref={movie}
              controls
              playsInline
              poster="/walkthrough-cover.png"
              preload="metadata"
              src="/walkthrough.mp4"
              aria-label="AstroLaabh product walkthrough"
              onLoadedMetadata={(e) => length(e.currentTarget.duration)}
              onTimeUpdate={(e) => {
                const now = e.currentTarget.currentTime;
                active(times.filter((t) => t <= now + 0.02).length - 1);
              }}
              onPlay={() => play(true)}
              onPause={() => play(false)}
              onError={() => fail(true)}
            >
              <track
                src="/walkthrough.vtt"
                kind="captions"
                srcLang="en"
                label="English"
              />
              <a href="/walkthrough.mp4">Download the video</a>
            </video>
            {failed ? (
              <p role="alert">
                Playback failed. Download the MP4 to watch it locally.
              </p>
            ) : (
              <small>
                On-screen captions throughout. Audio plays during the sapphire
                call. Long waits are shortened.
              </small>
            )}
          </section>
          <section className="chapters surface" aria-label="Video chapters">
            <h2>
              <ListVideo size={18} /> Chapters{" "}
              <small>{duration > 0 ? time(Math.round(duration)) : ""}</small>
            </h2>
            {chapters.map((title, i) => (
              <button
                key={title}
                aria-current={i === current ? "step" : undefined}
                onClick={() => {
                  const v = movie.current;
                  if (!v) return;
                  v.currentTime = times[i];
                  active(i);
                  v.play().catch(() => {
                    v.focus();
                  });
                  if (v.getBoundingClientRect().top < 0)
                    v.scrollIntoView({ block: "start" });
                }}
              >
                {i === current && playing ? (
                  <AudioLines size={14} />
                ) : (
                  <Play size={12} />
                )}
                <span>{title}</span>
                <time>{time(times[i])}</time>
              </button>
            ))}
          </section>
        </div>
        <section className="afterWatch">
          <h2>
            <BookOpen size={18} /> Follow along
          </h2>
          <div>
            <a href="/#case/sample-1">
              Check a claim <ArrowRight size={14} />
            </a>
            <a href="/#case/sample-0">
              Listen to the call <ArrowRight size={14} />
            </a>
            <a href="/#new/meet">
              Try a Meet import <ArrowRight size={14} />
            </a>
            <a href={repo + "/blob/main/docs/evaluation.md"}>
              Evaluation <ArrowUpRight size={14} />
            </a>
            <a href={repo}>
              Source code <ArrowUpRight size={14} />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
