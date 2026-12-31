import { useState, useEffect, useRef, Fragment } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  PencilLine,
  Check,
  CheckCheck,
  CircleCheck,
  FileText,
  History,
  Trash2,
  ChevronRight,
  Copy,
  AlertTriangle,
  Play,
  UserRoundPlus,
  RotateCcw,
  MessageSquareText,
  X,
  ExternalLink,
} from "lucide-react";
import {
  api,
  Index,
  Detail,
  Ref,
  Turn,
  Draft,
  Status,
  channels,
  ChannelIcon,
  useMedia,
  Modal,
  Spinner,
} from "./common";
type Props = {
  id: string;
  index: Index;
  back: () => void;
  refresh: () => Promise<void>;
  say: (message: string) => void;
};
type Action = (
  op: string,
  fields?: Record<string, unknown>,
) => Promise<boolean>;
export default function Review({ id, index, back, refresh, say }: Props) {
  const [data, set] = useState<Detail>(),
    [error, fail] = useState(""),
    [busy, pending] = useState(false),
    [popup, dialog] = useState(""),
    [tab, view] = useState("Report"),
    [mobile, show] = useState("report"),
    [active, select] = useState(""),
    [editing, edit] = useState(false),
    [playing, played] = useState(""),
    [photo, image] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  const path = "/cases/" + id;
  const audio = useMedia(
    data?.source === "audio" && data.turns.length ? path + "/media/audio" : "",
  );
  const state = data?.status;
  useEffect(() => {
    let ok = true;
    const update = () =>
      api<Detail>(path)
        .then((d) => {
          if (!ok) return;
          set(d);
          if (d.status === "review") show("source");
          if (d.status !== "processing" && state === "processing") {
            refresh();
            if (d.status === "ready") {
              show("report");
              view("Report");
            }
          }
        })
        .catch((e) => fail(e.message));
    if (!state) update();
    const timer =
      state === "processing" ? setInterval(update, 1800) : undefined;
    return () => {
      ok = false;
      clearInterval(timer);
    };
  }, [path, state, refresh]);
  if (!data)
    return (
      <div className="splash">
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={back}>
              Back to list
            </button>
          </>
        ) : (
          <Spinner />
        )}
      </div>
    );
  const c = data,
    r = c.report,
    d = c.draft;
  const close = () => dialog("");
  const doAction: Action = async (op, fields = {}) => {
    pending(true);
    fail("");
    try {
      const fresh = await api<Detail>(path, "PATCH", {
        revision: c.revision,
        op,
        ...fields,
      });
      set(fresh);
      refresh().catch(() => {});
      close();
      if (op === "source") {
        edit(false);
        show("source");
        view("Report");
        select("");
        say("Source saved. Confirm to generate a fresh report.");
      }
      if (op === "approve") say("Approved for copying");
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      pending(false);
    }
  };
  function jump(id: string, play = true) {
    const t = c.turns.find((t) => t.id === id);
    if (!t) return;
    show("source");
    select(id);
    if (t.image !== undefined) image(t.image);
    if (player.current && t.start !== undefined) {
      player.current.currentTime = t.start;
      if (play) player.current.play().catch(() => {});
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
  }
  function Evidence({ refs }: { refs: Ref[] }) {
    return (
      <>
        {refs.map((e) => {
          const t = c.turns.find((t) => t.id === e.id);
          return (
            <button
              key={e.id}
              className="evidence"
              onClick={() => jump(e.id)}
              disabled={editing}
              title="View evidence"
            >
              <span>
                {t?.start !== undefined ? (
                  <Play size={12} />
                ) : (
                  <MessageSquareText size={13} />
                )}
                {t?.stamp || e.id}
              </span>
              <span>“{e.quote}”</span>
              <ChevronRight size={14} />
            </button>
          );
        })}
      </>
    );
  }
  const canEdit = c.turns.length > 0 && state !== "processing";
  return (
    <main className="review">
      <div className="reviewHead">
        <button className="icon" aria-label="Back to list" onClick={back}>
          <ArrowLeft size={20} />
        </button>
        <ChannelIcon channel={c.channel} />
        <div className="caseTitle">
          <h2>{c.title}</h2>
          <small>
            {c.sample && "Synthetic sample · "}
            {channels[c.channel]} · {c.kind} · v{c.version}
          </small>
        </div>
        <Status c={c} />
        <div className="actions row">
          <button className="btn" onClick={() => dialog("history")}>
            <History size={16} />
            History
          </button>
          <button
            disabled={busy || state === "processing"}
            className="btn primary"
            onClick={() => dialog("follow")}
          >
            <UserRoundPlus size={16} />
            Follow-up
          </button>
        </div>
      </div>
      {error && !popup && (
        <div role="alert" className="error row apart">
          {error}
          <button onClick={() => location.reload()}>Reload</button>
        </div>
      )}
      {state === "processing" ? (
        <div className="surface splash">
          <Spinner />
          <h3>
            {c.turns.length ? "Preparing report" : "Extracting conversation"}
          </h3>
          <p>Processing continues if you leave this case.</p>
        </div>
      ) : (
        <>
          {state === "failed" && (
            <div className="error row apart">
              {c.error}
              <button
                className="btn"
                disabled={busy}
                onClick={() => doAction("retry")}
              >
                <RotateCcw size={16} />
                Retry
              </button>
            </div>
          )}
          {canEdit && (
            <>
              <div className="switch mobile">
                <button
                  className={mobile === "source" ? "on" : ""}
                  onClick={() => show("source")}
                >
                  Source
                </button>
                <button
                  className={mobile === "report" ? "on" : ""}
                  onClick={() => show("report")}
                >
                  Review
                </button>
              </div>
              <div className={"panes " + mobile}>
                <section className="surface sourcePane">
                  <div className="paneTitle row apart">
                    <h3>
                      Source <span className="count">{c.turns.length}</span>
                    </h3>
                    <button
                      className="btn small"
                      onClick={() => {
                        edit(!editing);
                        select("");
                        fail("");
                      }}
                    >
                      {editing ? (
                        <>
                          <X size={15} />
                          Cancel
                        </>
                      ) : (
                        <>
                          <PencilLine size={15} />
                          Edit source
                        </>
                      )}
                    </button>
                  </div>
                  {audio === "error" ? (
                    <p className="error">
                      Playback unavailable. Reload to try again.
                    </p>
                  ) : (
                    c.source === "audio" && (
                      <audio
                        controls
                        preload="metadata"
                        ref={player}
                        src={audio || undefined}
                        onTimeUpdate={(e) => {
                          const time = e.currentTarget.currentTime;
                          played(
                            c.turns
                              .filter(
                                (t) => t.start !== undefined && t.start <= time,
                              )
                              .at(-1)?.id || "",
                          );
                        }}
                      />
                    )
                  )}
                  {c.source === "images" && (
                    <Picture
                      number={photo}
                      path={path}
                      count={c.files.length}
                      image={image}
                      turn={c.turns.find((t) => t.id === active)}
                    />
                  )}
                  <div
                    className="scroll turns"
                    key={editing ? "editing" : "source"}
                  >
                    {c.source === "text" && !c.sample && (
                      <Original path={path} />
                    )}
                    {state === "review" &&
                      !editing &&
                      c.turns.some((t) => t.role === "unknown") && (
                        <p className="hint">
                          Select Map speakers to identify the customer and team.
                          Unconfirmed roles limit scoring and the draft.
                        </p>
                      )}
                    {c.warnings.map((w, i) => (
                      <p className="hint" key={i}>
                        {w}
                      </p>
                    ))}
                    {c.partial && (
                      <p className="hint">
                        Partial source · Only visible evidence can be assessed.
                      </p>
                    )}
                    {editing ? (
                      <EditSource
                        c={c}
                        act={doAction}
                        busy={busy}
                        image={image}
                      />
                    ) : (
                      c.turns.map((t, i) => (
                        <button
                          id={t.id}
                          key={t.id}
                          onClick={() => jump(t.id)}
                          className={
                            "turn " +
                            (t.id === active ? "active " : "") +
                            (t.id === playing ? "listening" : "")
                          }
                        >
                          <div className="row">
                            <b>{t.speaker}</b>
                            {t.speaker.toLowerCase() !== t.role && (
                              <small>
                                {t.role === "unknown" ? "Unconfirmed" : t.role}
                              </small>
                            )}
                            <time>
                              {t.start !== undefined && <Play size={12} />}
                              {t.image !== undefined
                                ? "Image " + (t.image + 1) + " · "
                                : ""}
                              {t.stamp || "#" + (i + 1)}
                            </time>
                          </div>
                          <span>{t.text}</span>
                          {t.flags.length > 0 && (
                            <small className="flag">
                              <AlertTriangle size={13} />
                              {t.flags.join(" · ")}
                            </small>
                          )}
                          {t.original !== t.text && (
                            <small>Original · {t.original}</small>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  {state === "review" && !editing && (
                    <div className="bar">
                      {c.turns.some((t) => t.role === "unknown") && (
                        <button className="textBtn" onClick={() => edit(true)}>
                          Map speakers
                        </button>
                      )}
                      <button
                        disabled={busy}
                        className="btn primary"
                        onClick={() =>
                          c.turns.every((t) => t.role === "unknown")
                            ? dialog("roles")
                            : doAction("evaluate")
                        }
                      >
                        Confirm & analyze <ArrowRight size={15} />
                      </button>
                    </div>
                  )}
                </section>
                <section className="surface reportPane">
                  <div className="tabs">
                    {[
                      "Report",
                      ...(c.channel !== "whatsapp" ? ["Customer draft"] : []),
                    ].map((n) => (
                      <button
                        key={n}
                        onClick={() => view(n)}
                        aria-pressed={tab === n}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="scroll reportBody" key={tab}>
                    {editing && (
                      <div className="hint">
                        Save or cancel source edits to resume review.
                      </div>
                    )}
                    {!r ? (
                      <div className="stack">
                        <h3>Verify the conversation</h3>
                        <p>
                          Check wording, order and roles before confirming.
                          Choose Edit source to correct any details. Unknown
                          roles can limit scoring.
                        </p>
                        <p>
                          {c.turns.filter((t) => t.role === "unknown").length}{" "}
                          unconfirmed turns ·{" "}
                          {c.turns.filter((t) => t.flags.length).length} flagged
                          for review
                        </p>
                        {c.archive.some((a) => a.draft) && (
                          <p className="hint">
                            Previous draft retired. Find prior edits in History.
                          </p>
                        )}
                        <button
                          className="btn"
                          onClick={() => {
                            show("source");
                            edit(true);
                          }}
                        >
                          Review speakers & text
                        </button>
                      </div>
                    ) : tab === "Customer draft" && d ? (
                      <Customer
                        key={c.revision}
                        c={c}
                        draft={d}
                        disabled={busy || editing}
                        act={doAction}
                        jump={jump}
                        say={say}
                      />
                    ) : (
                      <>
                        <div className="summary row wrap">
                          <div className="score">
                            <strong>{r.score ?? "—"}</strong>
                            {r.score !== null && <small>/100</small>}
                          </div>
                          <div>
                            <h3>
                              {r.score === null
                                ? "Insufficient evidence"
                                : "Interaction quality"}
                            </h3>
                            <small>
                              {r.coverage}% coverage ·{" "}
                              {r.engine.startsWith("claude-haiku-4-5")
                                ? "Claude Haiku 4.5"
                                : r.engine}
                            </small>
                          </div>
                          {c.sample &&
                            index.claude &&
                            r.engine.startsWith("Local rubric") && (
                              <button
                                className="btn small sampleAnalysis"
                                disabled={busy || editing}
                                onClick={() => dialog("analyze_sample")}
                              >
                                Run with Claude <ArrowRight size={14} />
                              </button>
                            )}
                        </div>
                        <details className="breakdown">
                          <summary>
                            Score breakdown <span>6 criteria</span>
                          </summary>
                          {r.criteria.map((k) => (
                            <div key={k.key} className="criterion">
                              <div className="row apart">
                                <b>
                                  {k.label} · {k.weight}%
                                </b>
                                <b>
                                  {k.rating === "NO"
                                    ? "Not observable"
                                    : k.rating === "NA"
                                      ? "N/A"
                                      : k.rating + "/4"}
                                </b>
                              </div>
                              <p>{k.reason}</p>
                              <Evidence refs={k.evidence} />
                              <details>
                                <summary>Rating guide</summary>
                                {index.rubric[k.key].slice(3).map((s, i) => (
                                  <p key={i}>
                                    {i} · {s}
                                  </p>
                                ))}
                              </details>
                            </div>
                          ))}
                        </details>
                        <div className="goal">
                          <h3>Customer goal</h3>
                          <p>{r.goal}</p>
                          <small>{r.topics.join(" · ")}</small>
                        </div>
                        {r.questions.length > 0 && (
                          <details className="questions">
                            <summary>
                              Key questions <span>{r.questions.length}</span>
                            </summary>
                            <Evidence refs={r.questions} />
                          </details>
                        )}
                        <h3>
                          Findings{" "}
                          <span className="count">{r.findings.length}</span>
                        </h3>
                        {!r.findings.length && (
                          <p>
                            No flags surfaced. Review the evidence before
                            resolving.
                          </p>
                        )}
                        {r.findings.map((f, i) => (
                          <article
                            key={i}
                            className={"finding " + (f.resolved ? "done" : "")}
                          >
                            <div className="row apart">
                              <small className={f.severity}>
                                <i className={"dot " + f.severity} />
                                {f.category} ·{" "}
                                {f.resolved
                                  ? "Resolved"
                                  : f.severity === "normal"
                                    ? "Review"
                                    : f.severity}
                              </small>
                              <button
                                disabled={busy || editing}
                                className="textBtn"
                                onClick={() =>
                                  doAction("finding", { index: i })
                                }
                              >
                                {f.resolved ? (
                                  <>
                                    <RotateCcw size={13} />
                                    Reopen
                                  </>
                                ) : (
                                  <>
                                    <CircleCheck size={14} />
                                    Resolve
                                  </>
                                )}
                              </button>
                            </div>
                            <h4>{f.title}</h4>
                            <p>{f.reason}</p>
                            <Evidence refs={f.evidence} />
                            {f.category === "Claim" && (
                              <p className="flag">
                                {f.verification} {f.reference}
                              </p>
                            )}
                            <div className="suggest">
                              <ArrowRight size={15} />
                              {f.action}
                            </div>
                          </article>
                        ))}
                        {r.references.map((ref, i) => (
                          <div key={i}>
                            <b>
                              {ref.verification} · {ref.reference}
                            </b>
                            <Evidence refs={ref.evidence} />
                          </div>
                        ))}
                        {c.channel !== "whatsapp" && (
                          <details className="breakdown">
                            <summary>Discussion & recommendations</summary>
                            {r.excerpts
                              .filter((e) => e.kind !== "concern")
                              .map((e) => (
                                <Fragment key={e.id}>
                                  <b>{e.kind}</b>
                                  <Evidence refs={[e]} />
                                </Fragment>
                              ))}
                            {c.kind === "consultation" &&
                              !r.excerpts.some((e) => e.kind === "remedy") && (
                                <p>No confirmed remedy excerpt.</p>
                              )}
                          </details>
                        )}
                        <div className="goal">
                          <h3>Follow-up</h3>
                          <p>
                            {c.owner || "Unassigned"} · {c.action}
                          </p>
                          {c.note && <p>{c.note}</p>}
                        </div>
                      </>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </>
      )}
      {popup === "analyze_sample" && (
        <Modal title="Analyze this sample with Claude?" close={close}>
          <div className="stack">
            <p>
              Check the speakers and wording first. Claude will receive the
              transcript and generate a fresh report.
            </p>
            <p>
              The current preview and any draft will move to History. A new
              customer draft needs separate approval.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="row end wrap">
              <button
                type="button"
                className="btn"
                onClick={close}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => doAction("analyze_sample")}
                disabled={busy}
              >
                Confirm &amp; analyze <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </Modal>
      )}
      {popup === "roles" && (
        <Modal title="Confirm speaker roles" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const speakers = [...new Set(c.turns.map((t) => t.speaker))];
              doAction("evaluate", {
                member: c.member,
                partial: c.partial,
                turns: c.turns.map(({ id, speaker, text }) => ({
                  id,
                  speaker,
                  text,
                  role: values.get("role" + speakers.indexOf(speaker)),
                })),
              });
            }}
          >
            <p>
              Check who said what before scoring. Leave a role unconfirmed if
              you’re unsure. This may limit the score and draft.
            </p>
            {[...new Set(c.turns.map((t) => t.speaker))].map((speaker, i) => (
              <label key={speaker}>
                {speaker}
                <select
                  name={"role" + i}
                  aria-label={"Confirm role for " + speaker}
                  defaultValue={
                    /^customer$/i.test(speaker)
                      ? "customer"
                      : /^(team|advisor)$/i.test(speaker)
                        ? "team"
                        : "unknown"
                  }
                >
                  <option value="unknown">Unconfirmed</option>
                  <option value="customer">Customer</option>
                  <option value="team">Team</option>
                </select>
              </label>
            ))}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="row end wrap">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => {
                  close();
                  edit(true);
                }}
              >
                Edit individual turns
              </button>
              <button className="btn primary" disabled={busy}>
                Run analysis <ArrowRight size={15} />
              </button>
            </div>
          </form>
        </Modal>
      )}
      {popup === "history" && (
        <Modal title="Case history" close={close}>
          <div className="stack">
            <small>
              {r && <>{r.engine} · </>}
              {c.usage.seconds.toFixed(2)}s processing · {c.usage.input_tokens}{" "}
              input / {c.usage.output_tokens} output tokens ·{" "}
              {(c.usage.audio_seconds / 60).toFixed(2)} min audio ·{" "}
              {c.usage.unpriced
                ? "Unpriced model"
                : "$" + c.usage.usd.toFixed(4) + " est. API usage"}{" "}
              {c.usage.asr}
            </small>
            {c.archive.map((a) => (
              <details key={a.version}>
                <summary>Source v{a.version} · retired</summary>
                {a.turns.map((t) => (
                  <p key={t.id}>
                    {t.speaker} · {t.text}
                  </p>
                ))}
                {a.report && (
                  <small>
                    Report {a.report.score ?? "—"} · {a.report.coverage}%
                    coverage
                  </small>
                )}
                {a.draft && (
                  <div className="hint">
                    Previous draft · {preview(a.draft, "whatsapp")}
                  </div>
                )}
              </details>
            ))}
            {c.history.map((h, i) => (
              <div key={i}>
                {h.event}
                <small>
                  v{h.version} · {new Date(h.at).toLocaleString()}
                </small>
              </div>
            ))}
            <button
              className="btn critical"
              disabled={state === "processing"}
              onClick={() => dialog("delete")}
            >
              <Trash2 size={15} />
              Delete case
            </button>
          </div>
        </Modal>
      )}
      {popup === "delete" && (
        <Modal title="Delete this case?" close={close}>
          <p>
            This permanently removes all source files, versions, notes and
            drafts from this workspace.
          </p>
          <button
            className="btn critical"
            onClick={async () => {
              try {
                await api(path, "DELETE");
                await refresh();
                back();
              } catch (e) {
                fail((e as Error).message);
                close();
              }
            }}
          >
            Delete permanently
          </button>
        </Modal>
      )}
      {popup === "follow" && (
        <Modal title="Follow-up" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              doAction(
                "follow",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <label>
              Case status
              <select name="action" defaultValue={c.action}>
                <option value="open">Open</option>
                <option value="waiting">Waiting for clarification</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
            <label>
              Owner
              <input
                name="owner"
                defaultValue={c.owner}
                maxLength={64}
                placeholder="Assign a reviewer"
              />
            </label>
            <label>
              Internal note
              <textarea
                name="note"
                rows={4}
                defaultValue={c.note}
                maxLength={1200}
              />
            </label>
            <small>
              Case status is independent of findings and draft approval.
            </small>
            {error && <p className="error">{error}</p>}
            <button className="btn primary" disabled={busy}>
              Save follow-up
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
function Picture({
  path,
  number,
  count,
  image,
  turn,
}: {
  path: string;
  number: number;
  count: number;
  image: (n: number) => void;
  turn?: Turn;
}) {
  const src = useMedia(path + "/media/" + number);
  return (
    <div className="picture">
      <select
        aria-label="Screenshot"
        value={number}
        onChange={(e) => image(+e.target.value)}
      >
        {Array.from({ length: count }, (_, i) => (
          <option key={i} value={i}>
            Image {i + 1}
          </option>
        ))}
      </select>
      {src && src !== "error" && (
        <a href={src} target="_blank" rel="noreferrer">
          <img src={src} alt={"Original screenshot " + (number + 1)} />
          {turn?.image === number && turn.region && (
            <span
              style={{
                top: turn.region[0] / 10 + "%",
                height: (turn.region[1] - turn.region[0]) / 10 + "%",
              }}
            />
          )}
          <ExternalLink size={16} />
        </a>
      )}
    </div>
  );
}
function Original({ path }: { path: string }) {
  const source = useMedia(path + "/media/0");
  return (
    <a className="textBtn" target="_blank" rel="noreferrer" href={source}>
      <FileText size={14} />
      Original text <ExternalLink size={13} />
    </a>
  );
}
function EditSource({
  c,
  act,
  busy,
  image,
}: {
  c: Detail;
  act: Action;
  busy: boolean;
  image: (n: number) => void;
}) {
  const [turns, set] = useState(c.turns);
  const move = (i: number, n: number) => {
    const a = [...turns];
    [a[i], a[n]] = [a[n], a[i]];
    set(a);
  };
  function update(i: number, obj: Partial<Turn>) {
    set(turns.map((t, j) => (i === j ? { ...t, ...obj } : t)));
  }
  function roles(value: string, change: (s: string) => void, name: string) {
    return (
      <select
        value={value}
        aria-label={name}
        onChange={(e) => change(e.target.value)}
      >
        <option value="unknown">Unknown</option>
        <option value="customer">Customer</option>
        <option value="team">Team</option>
      </select>
    );
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        act("source", {
          turns: turns.map(({ id, speaker, role, text, checked }) => ({
            id,
            speaker,
            role,
            text,
            checked: !!checked,
          })),
          member: fd.get("member"),
          partial: !!fd.get("partial"),
        });
      }}
    >
      <h3>Map speakers</h3>
      <small>
        Choose a role for each speaker. Use the individual messages below to
        correct exceptions.
      </small>
      {Array.from(new Set(turns.map((t) => t.speaker))).map((s) => (
        <div className="row apart" key={s}>
          <b>{s}</b>
          {roles(
            turns
              .filter((t) => t.speaker === s)
              .every((t) => t.role === turns.find((t) => t.speaker === s)?.role)
              ? turns.find((t) => t.speaker === s)!.role
              : "unknown",
            (role) =>
              set(turns.map((t) => (t.speaker === s ? { ...t, role } : t))),
            "Role for " + s,
          )}
        </div>
      ))}
      <label>
        Confirmed team member
        <input
          placeholder="Leave blank if unknown"
          name="member"
          defaultValue={c.member}
          maxLength={64}
        />
      </label>
      <label className="check">
        <input name="partial" type="checkbox" defaultChecked={c.partial} />
        Incomplete source
      </label>
      {turns.map((t, i) => (
        <div
          key={t.id}
          className="editTurn"
          onFocus={() => {
            if (t.image !== undefined) image(t.image);
          }}
        >
          <div className="row apart">
            <small>
              {t.stamp} {t.image !== undefined && "· Image " + (t.image + 1)} ·{" "}
              {t.id}
            </small>
            {c.source === "images" && (
              <div className="row">
                <button
                  aria-label="Move earlier"
                  className="icon"
                  type="button"
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  aria-label="Move later"
                  className="icon"
                  type="button"
                  disabled={i === turns.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            )}
          </div>
          <div className="fields">
            <input
              aria-label={"Speaker " + t.id}
              required
              value={t.speaker}
              maxLength={100}
              onChange={(e) => update(i, { speaker: e.target.value })}
            />
            {roles(t.role, (role) => update(i, { role }), "Role " + t.id)}
          </div>
          <textarea
            aria-label={"Message " + t.id}
            required
            maxLength={6000}
            rows={2}
            value={t.text}
            onChange={(e) => update(i, { text: e.target.value })}
          />
          {!!t.flags.length && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!t.checked}
                onChange={(e) => update(i, { checked: e.target.checked })}
              />
              Checked · {t.flags.join(", ")}
            </label>
          )}
        </div>
      ))}
      {c.report && (
        <p className="hint">
          Saving retires this report and any approval. Prior edits stay in
          History.
        </p>
      )}
      <button className="btn primary" disabled={busy}>
        Save source
      </button>
    </form>
  );
}
function preview(d: Draft, channel: string) {
  const parts = [
    d.greeting + ",",
    "Thank you for speaking with us. Here’s a recap of our conversation.",
  ];
  const email = channel === "email";
  for (const id of d.selected) {
    const o = d.options.find((x) => x.id === id)!;
    parts.push((email ? o.label : "*" + o.label + "*") + "\n" + o.text);
  }
  if (email) parts.push("Warm regards,\nAstroLaabh");
  return parts.join("\n\n");
}
function Customer({
  draft,
  c,
  disabled,
  act,
  jump,
  say,
}: {
  draft: Draft;
  c: Detail;
  disabled: boolean;
  act: Action;
  jump: (id: string) => void;
  say: (s: string) => void;
}) {
  const [channel, format] = useState("whatsapp"),
    [editing, edit] = useState(false),
    [d, set] = useState(draft),
    [error, fail] = useState("");
  const approved = d.state === "approved";
  async function copy() {
    try {
      const res = await api<{ text: string }>(
        `/cases/${c.id}/copy/${channel}?revision=${c.revision}`,
      );
      if (res.text !== preview(d, channel))
        throw Error("Draft changed. Reload before copying.");
      await navigator.clipboard.writeText(res.text);
      say("Approved recap copied");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const ids = d.selected;
  return (
    <div className="stack">
      <div className="row apart">
        <div className="switch">
          {["whatsapp", "email"].map((n, i) => (
            <button
              className={channel === n ? "on" : ""}
              key={n}
              onClick={() => format(n)}
            >
              {i ? "Email" : "WhatsApp"}
            </button>
          ))}
        </div>
        <small className={approved ? "resolved" : "high"}>{d.state}</small>
      </div>
      {editing ? (
        <>
          <label>
            Greeting
            <select
              value={d.greeting}
              onChange={(e) => set({ ...d, greeting: e.target.value })}
            >
              {["Namaste", "Hello", "Hi"].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <small>
            Choose exact source passages. Correct wording in the source first.
            Any saved edit requires approval.
          </small>
          {d.options.map((o) => (
            <div className="row" key={o.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={ids.includes(o.id)}
                  onChange={() =>
                    set({
                      ...d,
                      selected: ids.includes(o.id)
                        ? ids.filter((k) => k !== o.id)
                        : [...ids, o.id],
                    })
                  }
                />
                {o.text}
              </label>
              {o.id !== "clarify" && (
                <button
                  className="icon"
                  aria-label={"View " + o.id}
                  onClick={() => jump(o.id)}
                >
                  <ExternalLink size={15} />
                </button>
              )}
            </div>
          ))}
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                edit(false);
                set(draft);
              }}
            >
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={disabled}
              onClick={() =>
                act("edit", { selected: ids, greeting: d.greeting })
              }
            >
              Save draft
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="hint">
            Check every excerpt against the source. Approving enables copying in
            both formats. Nothing is sent.
          </p>
          <div className="row apart">
            <button
              className="btn"
              onClick={() => edit(true)}
              disabled={disabled}
            >
              <PencilLine size={15} />
              Edit draft
            </button>
            {approved ? (
              <button
                className="btn primary"
                onClick={copy}
                disabled={disabled}
              >
                <Copy size={15} />
                Copy approved
              </button>
            ) : (
              <button
                className="btn primary"
                disabled={disabled || !ids.some((i) => i !== "clarify")}
                onClick={() => act("approve")}
              >
                <CheckCheck size={16} />
                Approve draft
              </button>
            )}
          </div>
        </>
      )}
      <div className="preview">{preview(d, channel)}</div>
      {error && <p className="error">{error}</p>}
      {!ids.some((i) => i !== "clarify") && (
        <p>
          Confirm speaker roles and source details to include supported
          excerpts.
        </p>
      )}
      <small>Source references · v{c.version}</small>
      <div className="row wrap">
        {ids
          .filter((id) => id !== "clarify")
          .map((id) => (
            <button className="btn small" key={id} onClick={() => jump(id)}>
              {c.turns.find((t) => t.id === id)?.stamp || id} · {id}
            </button>
          ))}
      </div>
    </div>
  );
}
