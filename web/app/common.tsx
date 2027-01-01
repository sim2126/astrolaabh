import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  X,
  Check,
  Clock3,
  CircleDashed,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";
export const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
export const channels = {
  whatsapp: "WhatsApp",
  recording: "Recording",
  meet: "Google Meet",
};
export type Channel = keyof typeof channels;
export type Ref = { id: string; quote: string };
export type Finding = {
  category: string;
  severity: string;
  title: string;
  reason: string;
  action: string;
  evidence: Ref[];
  verification: string;
  reference: string;
  resolved: boolean;
};
export type Turn = {
  id: string;
  text: string;
  speaker: string;
  role: string;
  stamp: string;
  start?: number;
  image?: number;
  region?: number[];
  flags: string[];
  original: string;
  original_speaker: string;
  checked?: boolean;
};
type Base = {
  id: string;
  title: string;
  channel: Channel;
  kind: string;
  sample: boolean;
  partial: boolean;
  synthetic?: boolean;
  status: string;
  action: string;
  owner: string;
  member: string;
  created: string;
  updated: string;
  version: number;
};
export type Row = Base & {
  findings: Finding[];
  score: number | null;
  coverage: number;
  draft: string | null;
  topics: string[];
};
export function findingLabel(c: Base, f: Finding) {
  return c.partial && f.category === "Question" ? "Source check" : f.category;
}
export type Index = {
  claude: boolean;
  deepgram: boolean;
  cases: Row[];
  rubric: Record<string, (string | number)[]>;
};
type Report = {
  withheld?: number;
  score: number | null;
  coverage: number;
  goal: string;
  engine: string;
  topics: string[];
  criteria: {
    key: string;
    reason: string;
    weight: number;
    rating: string;
    label: string;
    evidence: Ref[];
  }[];
  findings: Finding[];
  questions: Ref[];
  excerpts: (Ref & { kind: string })[];
  references: { verification: string; reference: string; evidence: Ref[] }[];
};
export type Draft = {
  version: number;
  options: { id: string; text: string; label: string }[];
  selected: string[];
  greeting: string;
  state: string;
};
export type Detail = Base & {
  revision: number;
  note: string;
  files: string[];
  turns: Turn[];
  report: Report | null;
  draft: Draft | null;
  source: string;
  warnings: string[];
  error: string;
  history: { version: number; event: string; at: string }[];
  archive: {
    version: number;
    draft: Draft | null;
    report: Report | null;
    turns: Turn[];
  }[];
  usage: {
    input_tokens: number;
    output_tokens: number;
    audio_seconds: number;
    usd: number;
    unpriced?: boolean;
    asr?: string;
    seconds: number;
  };
};
function headers() {
  let demo = localStorage.getItem("al-demo");
  if (!demo) {
    demo = crypto.randomUUID().replaceAll("-", "");
    localStorage.setItem("al-demo", demo);
  }
  return new Headers({ "X-Demo": demo });
}
export async function api<T>(
  url: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const h = headers();
  const form = payload instanceof FormData;
  if (payload && !form) h.set("Content-Type", "application/json");
  const res = await fetch(API + url, {
    method,
    headers: h,
    body: form ? payload : JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok)
    throw new Error(
      (await res.json().catch(() => null))?.detail ||
        "Could not reach the service. Please retry.",
    );
  return res.json();
}
export function useMedia(path: string) {
  const [source, set] = useState("");
  useEffect(() => {
    let active = true,
      url = "";
    if (path)
      fetch(API + path, { headers: headers() })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.blob();
        })
        .then((blob) => {
          if (active) {
            url = URL.createObjectURL(blob);
            set(url);
          }
        })
        .catch(() => set("error"));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  return source;
}
export function Mark() {
  return (
    <svg
      viewBox="0 0 40 40"
      width="36"
      height="36"
      className="mark"
      fill="none"
      aria-hidden
    >
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 45} 20 20)`}
          fill="currentColor"
          fillOpacity={i % 2 ? 0.72 : 1}
          d="M20 0.6 23.9 10 20 17 16.1 10Z"
        />
      ))}
      <path
        fill="currentColor"
        d="m20 14 1.8 4.2L26 20l-4.2 1.8L20 26l-1.8-4.2L14 20l4.2-1.8z"
      />
    </svg>
  );
}
export function WhatsApp({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3.2 21.1l1.35-4.73a9.25 9.25 0 1 1 3.5 3.34z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M8 7q1-.45 1.3.12l1.17 2.5q.15.42-.7 1.2t1.5 2.06q1.88 1.42 2.26.83l.87-1.07q.28-.29.79-.08l2.1 1.05q.55.3-.1 1.62t-2.6 1.04q-3.1-.5-5.74-3.31Q5.56 9.32 8 7"
        fill="currentColor"
      />
    </svg>
  );
}
export function ChannelIcon({ channel }: { channel: Channel }) {
  return (
    <span aria-hidden="true" className={"channel " + channel}>
      {channel === "whatsapp" ? (
        <WhatsApp size={22} />
      ) : channel === "recording" ? (
        <AudioLines size={21} />
      ) : (
        <svg viewBox="0 0 24 22" width="21" aria-hidden>
          <path fill="#188038" d="M16 8L23 3V19L16 14Z" />
          <path fill="#1a73e8" d="M1 6L6 1V16H1Z" />
          <path fill="#ea4335" d="M1 6L6 1V6Z" />
          <path fill="#fbbc04" d="M6 1H15Q18 1 18 4V8L13 11V6H6Z" />
          <path fill="#34a853" d="M6 16H13V11L18 14V18Q18 21 15 21H6Z" />
          <path fill="#1967d2" d="M1 16H6V21H4Q1 21 1 18Z" />
          <path fill="#0d652d" d="M13 11L18 7V15Z" />
        </svg>
      )}
    </span>
  );
}
export function Status({ c }: { c: Base }) {
  let [Icon, label, cls] =
    c.status === "review" && c.action !== "resolved"
      ? ([AlertCircle, "Check source", "waiting"] as const)
      : c.status === "processing"
        ? ([LoaderCircle, "Processing", "pending"] as const)
        : c.status === "failed"
          ? ([AlertCircle, "Failed", "critical"] as const)
          : c.action === "resolved"
            ? ([Check, "Resolved", "resolved"] as const)
            : c.action === "waiting"
              ? ([Clock3, "Waiting", "waiting"] as const)
              : ([CircleDashed, "Open", "open"] as const);
  return (
    <span className={"status " + cls}>
      <Icon size={14} />
      {label}
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="row apart dialogHead">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close} className="icon">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function elapsed(date: string) {
  const minutes = Math.floor((Date.now() - Date.parse(date)) / 60000);
  return minutes <= 0
    ? "Just now"
    : minutes < 60
      ? minutes + "m ago"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h ago"
        : new Date(date).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          });
}
export function Spinner() {
  return <LoaderCircle className="spin" size={19} />;
}
