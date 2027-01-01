import { useState } from "react";
import {
  ArrowRight,
  UploadCloud,
  ImageIcon,
  AudioLines,
  FileText,
  Check,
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

const examples = {
  whatsapp: [
    {
      file: "certificate.txt",
      label: "Chat export",
      title: "Ruby certification",
      kind: "sales",
    },
    {
      file: "price.png",
      label: "Screenshot",
      title: "Ruby certification · excerpt",
      kind: "sales",
    },
  ],
  recording: [
    {
      file: "support.wav",
      label: "Support call",
      title: "Delivery timeline",
      kind: "support",
    },
  ],
  meet: [
    {
      file: "consultation.txt",
      label: "Meet transcript",
      title: "Emerald consultation",
      kind: "consultation",
    },
  ],
};

export function Import({
  index,
  initial,
  close,
  done,
}: {
  index: Index;
  initial: Channel;
  close: () => void;
  done: (id: string, duplicate: boolean) => void;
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
  const screenshot = wa && files.some((f) => /\.(png|jpe?g)$/i.test(f.name));
  const [dragging, drag] = useState(false);
  const [example, setExample] = useState("");
  async function selectExample(item: (typeof examples)[Channel][number]) {
    busy(true);
    fail("");
    try {
      const response = await fetch("/examples/" + item.file);
      if (!response.ok)
        throw new Error("Example unavailable. Please choose another file.");
      const data = await response.blob();
      set([new File([data], item.file, { type: data.type.split(";")[0] })]);
      name(item.title);
      type(item.kind);
      setExample(item.file);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  function choose(list: FileList | null) {
    if (!list?.length) return;
    const chosen = Array.from(list);
    set(chosen);
    if ((!title || example) && chosen[0])
      name(chosen[0].name.replace(/\.[^.]+$/, "").slice(0, 100));
    setExample("");
    fail("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    busy(true);
    fail("");
    try {
      if (!files.length) throw Error("Select an authorized file.");
      files.forEach((f) => data.append("files", f));
      data.set("channel", channel);
      data.set("synthetic", String(!!example));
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
    <Modal title="New analysis" close={close}>
      <form onSubmit={submit} className="stack importForm">
        <div className="types">
          {(Object.keys(channels) as Channel[]).map((k) => (
            <button
              className={k === channel ? "selected" : ""}
              key={k}
              disabled={pending}
              type="button"
              aria-pressed={k === channel}
              onClick={() => {
                select(k);
                type(k === "whatsapp" ? "support" : "consultation");
                set([]);
                setExample("");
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
            Import a transcript or recording from an authorized session. Live
            meeting capture is unavailable.
          </p>
        )}
        <label
          className={
            "drop" +
            (dragging ? " dragging" : "") +
            (files.length ? " chosen" : "")
          }
          onDragEnter={() => drag(true)}
          onDragLeave={() => drag(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            drag(false);
            if (!pending) choose(e.dataTransfer.files);
          }}
        >
          <span className="uploadArt">
            <i />
            <i />
            <UploadCloud size={23} />
          </span>
          <strong>
            {files.length ? "Replace selection" : "Drop files here"} or{" "}
            <u>browse files</u>
          </strong>
          <small>
            {wa
              ? "One UTF-8 TXT export (1 MB) or 1–20 PNG / JPG images in order (6 MB each, 16 MP, 40 MB total)"
              : (meet
                  ? "UTF-8 TXT (1 MB) with [mm:ss] Name: message, or "
                  : "") + "MP3, WAV, M4A or MP4 · 30 minutes, 100 MB"}
          </small>
          <small>500 turns · 80,000 characters total · 6,000 per turn</small>
          <input
            key={channel + example}
            disabled={pending}
            type="file"
            aria-label="Choose files"
            multiple={wa}
            accept={
              wa
                ? ".txt,.jpg,.jpeg,.png"
                : (meet ? ".txt," : "") + ".mp3,.wav,.m4a,.mp4"
            }
            onChange={(e) => {
              choose(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <div className="row wrap examples">
          <small>
            {wa ? "Compare the same synthetic chat" : "Try a synthetic sample"}
          </small>
          {examples[channel].map((item) => (
            <button
              key={item.file}
              type="button"
              className="btn small"
              disabled={pending}
              aria-pressed={example === item.file}
              onClick={() => selectExample(item)}
            >
              {example === item.file ? (
                <Check size={14} />
              ) : item.file.endsWith(".png") ? (
                <ImageIcon size={14} />
              ) : item.file.endsWith(".wav") ? (
                <AudioLines size={14} />
              ) : (
                <FileText size={14} />
              )}
              {item.label}
            </button>
          ))}
        </div>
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
                  onClick={() => {
                    set(files.filter((_, j) => i !== j));
                    if (example) {
                      setExample("");
                      name("");
                    }
                  }}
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
          <input
            key={screenshot ? "image" : channel}
            type="checkbox"
            name="partial"
            defaultChecked={screenshot}
            disabled={screenshot}
          />
          {screenshot
            ? "Screenshots start as incomplete. Check context in Edit source."
            : "This conversation is incomplete"}
        </label>
        <label className="check">
          <input type="checkbox" required name="consent" />I have permission to
          upload and process this material for quality review.
          {meet && " This is a consented test session."}
        </label>
        <small className="privacy">
          {index.claude
            ? "Analysis uses an external AI service."
            : "Offline mode · reports are provisional."}{" "}
          Files stay on the server until you delete the case.
        </small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row end submitBar">
          <button className="btn" type="button" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={pending}>
            {pending ? <Spinner /> : "Review source"}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
