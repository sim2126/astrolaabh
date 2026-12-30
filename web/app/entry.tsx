import { useState } from "react";
import {
  ArrowRight,
  UploadCloud,
  FileText,
  Check,
  LockKeyhole,
  X,
} from "lucide-react";
import {
  api,
  ChannelIcon,
  channels,
  Channel,
  Index,
  Modal,
  Spinner,
} from "./common";

export function Import({
  index,
  initial,
  close,
  done,
  refresh,
  accessOnly = false,
}: {
  index: Index;
  initial: Channel;
  close: () => void;
  done: (id: string, duplicate: boolean) => void;
  refresh: () => Promise<void>;
  accessOnly?: boolean;
}) {
  const [error, fail] = useState(""),
    [pending, busy] = useState(false),
    [channel, select] = useState(initial),
    [files, set] = useState<File[]>([]),
    [title, name] = useState(""),
    [kind, type] = useState(
      initial === "whatsapp" ? "support" : "consultation",
    );
  const wa = channel === "whatsapp",
    meet = channel === "meet";
  function choose(list: FileList | null) {
    if (!list) return;
    const chosen = Array.from(list);
    set(chosen);
    if (!title && chosen[0])
      name(chosen[0].name.replace(/\.[^.]+$/, "").slice(0, 100));
    fail("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    busy(true);
    fail("");
    try {
      if (!index.private) {
        sessionStorage.setItem("al-key", String(data.get("key")).trim());
        try {
          await refresh();
        } catch (e) {
          sessionStorage.removeItem("al-key");
          throw e;
        }
        if (accessOnly) close();
        return;
      }
      if (!files.length) throw Error("Select an authorized file.");
      files.forEach((f) => data.append("files", f));
      data.set("channel", channel);
      const result = await api<{ id: string; duplicate?: boolean }>(
        "/cases",
        "POST",
        data,
      );
      done(result.id, !!result.duplicate);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  return (
    <Modal
      title={index.private ? "New analysis" : "Unlock private workspace"}
      close={close}
    >
      <form onSubmit={submit} className="stack">
        {!index.private ? (
          <>
            <p>
              The public demo uses synthetic conversations. Enter your reviewer
              key to upload files and access private cases in this tab.
            </p>
            <label>
              Reviewer key
              <input
                name="key"
                type="password"
                required
                autoComplete="off"
                placeholder="Enter your access key"
              />
            </label>
            <div className="hint">
              <LockKeyhole size={16} /> Access is limited to authorized
              reviewers.
            </div>
          </>
        ) : (
          <>
            <div className="types">
              {(Object.keys(channels) as Channel[]).map((k) => (
                <button
                  className={k === channel ? "selected" : ""}
                  key={k}
                  type="button"
                  aria-pressed={k === channel}
                  onClick={() => {
                    select(k);
                    type(k === "whatsapp" ? "support" : "consultation");
                    set([]);
                    name("");
                    fail("");
                  }}
                >
                  <ChannelIcon channel={k} />
                  {channels[k]}
                  {k === channel && <Check size={14} />}
                </button>
              ))}
            </div>
            {meet && (
              <p className="hint">
                Import a consented test artifact. This fallback does not join
                meetings or retrieve Google account data.
              </p>
            )}
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                choose(e.dataTransfer.files);
              }}
            >
              <UploadCloud size={25} />
              <strong>
                Drop files here or <u>browse</u>
              </strong>
              <small>
                {wa
                  ? "One UTF-8 TXT export (1 MB) or 1–20 PNG / JPG images in order (6 MB each, 16 MP, 40 MB total)"
                  : (meet
                      ? "UTF-8 TXT (1 MB) with [mm:ss] Name: message, or "
                      : "") + "MP3, WAV, M4A or MP4 · 30 minutes, 100 MB"}
              </small>
              <small>
                500 turns · 80,000 characters total · 6,000 per turn
              </small>
              <input
                key={channel}
                type="file"
                aria-label="Choose files"
                multiple={wa}
                accept={
                  wa
                    ? ".txt,.jpg,.jpeg,.png"
                    : (meet ? ".txt," : "") + ".mp3,.wav,.m4a,.mp4"
                }
                onChange={(e) => choose(e.target.files)}
              />
            </label>
            {!!files.length && (
              <div className="files">
                {files.map((f, i) => (
                  <div className="row" key={i}>
                    <FileText size={15} />
                    <span>
                      {i + 1}. {f.name}
                    </span>
                    <button
                      className="icon"
                      type="button"
                      aria-label={"Remove " + f.name}
                      onClick={() => set(files.filter((_, j) => i !== j))}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="fields">
              <label>
                Case title
                <input
                  required
                  maxLength={100}
                  name="title"
                  value={title}
                  placeholder="A short, descriptive title"
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              <label>
                Type
                <select
                  name="kind"
                  value={kind}
                  onChange={(e) => type(e.target.value)}
                >
                  <option value="consultation">Consultation</option>
                  <option value="sales">Sales</option>
                  <option value="support">Support</option>
                </select>
              </label>
            </div>
            <label className="check">
              <input type="checkbox" name="partial" />
              This conversation is incomplete
            </label>
            <label className="check">
              <input type="checkbox" required name="consent" />I have permission
              to upload and process this material for quality review.
              {meet && " This is a consented test session."}
            </label>
            <small>
              {index.claude
                ? "Claude processes visible text and images after upload."
                : "Local OCR and provisional rule-based assessment."}{" "}
              {!wa &&
                (index.deepgram
                  ? "Deepgram transcribes audio."
                  : "Local transcription with provisional speaker labels.")}{" "}
              Data stays in this reviewer workspace until deleted.
            </small>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row end">
          <button className="btn" type="button" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={pending}>
            {pending ? (
              <Spinner />
            ) : index.private ? (
              "Review source"
            ) : (
              "Unlock workspace"
            )}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
