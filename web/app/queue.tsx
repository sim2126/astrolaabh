import { useState } from "react";
import {
  Flag,
  MessageCircleQuestion,
  FileCheck2,
  ScanText,
  CalendarDays,
  ChevronRight,
  ListFilter,
  ArrowUpDown,
  ArrowUpRight,
  Check,
  ArrowRight,
  FlaskConical,
  Search,
  X,
  FileUp,
  AudioLines,
  Video,
  TriangleAlert,
  ChartNoAxesCombined,
  ChevronDown,
  UsersRound,
  MessageSquareText,
  Clock3,
} from "lucide-react";
import {
  Row,
  channels,
  Channel,
  ChannelIcon,
  Status,
  elapsed,
  findingLabel,
} from "./common";
import { Gauge, Landscape } from "./art";
function issues(c: Row) {
  return c.findings.filter((f) => !f.resolved);
}
export function priority(c: Row) {
  if (issues(c).some((f) => f.severity === "critical")) return 0;
  if (c.status === "failed") return 1;
  if (issues(c).some((f) => f.severity === "high")) return 2;
  return c.status === "review"
    ? 3
    : c.draft && c.draft !== "approved"
      ? 4
      : c.action === "open"
        ? 5
        : 6;
}
const metrics = [
  {
    label: "High priority",
    icon: Flag,
    check: (c: Row) => priority(c) === 0 || priority(c) === 2,
  },
  {
    label: "Open questions",
    icon: MessageCircleQuestion,
    check: (c: Row) => issues(c).some((f) => findingLabel(c, f) === "Question"),
  },
  {
    label: "Source checks",
    icon: ScanText,
    check: (c: Row) =>
      c.status === "review" ||
      issues(c).some((f) =>
        ["Clarification", "Source check"].includes(findingLabel(c, f)),
      ),
  },
  {
    label: "Drafts to approve",
    icon: FileCheck2,
    check: (c: Row) => !!c.draft && c.draft !== "approved",
  },
];
export function need(c: Row) {
  if (c.status === "review") return "Confirm source details";
  if (c.action === "resolved") return "Review complete";
  if (c.status === "failed") return "Retry processing";
  if (c.status === "processing") return "Processing source";
  const f = issues(c)[0];
  if (f) return f.title;
  if (c.draft && c.draft !== "approved") return "Approve customer draft";
  return c.action === "waiting"
    ? "Awaiting clarification"
    : "Review next steps";
}

export function match(c: Row, q: string) {
  return [
    c.title,
    c.member,
    c.owner,
    c.kind,
    channels[c.channel],
    ...c.topics,
    ...c.findings.map((f) => f.title),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
export function Queue({
  viewingCase,
  name,
  time,
  title,
  page,
  rows,
  go,
  add,
  toggleSamples,
  hidden,
}: {
  viewingCase: boolean;
  name: string;
  time: number;
  title: string;
  page: number;
  rows: Row[];
  go: (id: string) => void;
  add: (channel?: Channel) => void;
  toggleSamples: () => void;
  hidden: boolean;
}) {
  const [filter, setFilter] = useState(-1),
    [expanded, expand] = useState(page === 3),
    [sort, order] = useState(!!page),
    [q, search] = useState(""),
    [status, state] = useState(""),
    [member, by] = useState(""),
    [day, since] = useState(""),
    [channel, source] = useState("");
  // Keep filters in place when returning from a case.
  if (viewingCase) return null;
  const scoped = rows.filter((c) =>
    page === 1
      ? c.channel === "whatsapp"
      : page === 2
        ? c.channel !== "whatsapp"
        : page === 3
          ? c.status === "ready"
          : c.action !== "resolved",
  );
  const filtered = scoped.filter(
    (c) =>
      (!status || c.action === status || c.status === status) &&
      (!member || (c.member || "Unknown") === member) &&
      (!day ||
        Date.parse(c.created) >= new Date(day + "T00:00:00").getTime()) &&
      (!channel || c.channel === channel) &&
      match(c, q),
  );
  const cases = filtered.filter(
    (c) => filter === -1 || metrics[filter].check(c),
  );
  if (!sort)
    cases.sort(
      (a, b) => priority(a) - priority(b) || b.updated.localeCompare(a.updated),
    );

  const date = new Date(time);
  const greeting =
    date.getHours() < 12
      ? "Good morning"
      : date.getHours() < 17
        ? "Good afternoon"
        : "Good evening";
  const clear = () => {
    search("");
    source("");
    since("");
    by("");
    state("");
    setFilter(-1);
  };
  const applied = [q, channel, day, member, status].filter(Boolean).length;

  const unresolved = filtered.filter((c) => c.action !== "resolved");
  const critical = scoped.filter(
    (c) => priority(c) === 0 && c.action !== "resolved",
  ).length;
  const alerts = unresolved.filter((c) => priority(c) <= 2).length;
  return (
    <>
      {!page ? (
        <section className="overview surface">
          <div className="hero">
            <Landscape />
            <div className="welcome">
              <span className="date">
                <CalendarDays size={15} />
                {date.toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
              <h1>
                {greeting}
                {name ? ", " + name.split(" ")[0] : ""}
              </h1>
              <p>
                {scoped.length ? (
                  <>
                    <b>
                      {scoped.length}{" "}
                      {scoped.length === 1 ? "conversation" : "conversations"}
                    </b>{" "}
                    to review
                    {critical ? (
                      <>
                        , including{" "}
                        <b>
                          {critical} critical{" "}
                          {critical === 1 ? "case" : "cases"}
                        </b>
                      </>
                    ) : null}
                    .
                  </>
                ) : (
                  "Your review queue is clear."
                )}
              </p>
            </div>
          </div>
          <div className="stats" aria-label="Attention filters">
            {metrics.map(({ label, check, icon: Icon }, i) => (
              <button
                key={label}
                aria-pressed={filter === i}
                onClick={() => setFilter(filter === i ? -1 : i)}
              >
                <span className={"tint t" + i}>
                  <Icon size={20} />
                </span>
                <span className="metric">
                  <span>{label}</span>
                  <strong key={filtered.filter(check).length}>
                    {filtered.filter(check).length}
                  </strong>
                </span>
                {filter === i ? <X size={15} /> : <ArrowUpRight size={15} />}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="channelHeading">
          <div>
            <span className="overline">
              {page === 3 ? "Performance" : "Conversations"}
            </span>
            <h1>{title}</h1>
            <p>
              {
                [
                  "",
                  "Chat exports and screenshot reviews",
                  "Google Meet imports and recorded calls",
                  "Patterns in completed reports",
                ][page]
              }
            </p>
          </div>
          {page === 1 ? (
            <button className="btn" onClick={() => add("whatsapp")}>
              <FileUp size={16} />
              Import chat
            </button>
          ) : page === 2 ? (
            <div className="row wrap">
              <button className="btn" onClick={() => add("meet")}>
                <Video size={16} />
                Import Meet
              </button>
              <button className="btn" onClick={() => add("recording")}>
                <AudioLines size={16} />
                Upload recording
              </button>
            </div>
          ) : null}
        </section>
      )}
      <section className={"surface list" + (page === 3 ? " analytics" : "")}>
        <div className="heading row apart">
          <div className="row titleRow">
            <h2>
              {
                ["Review queue", "Conversations", "Calls", "Case patterns"][
                  page
                ]
              }
            </h2>
            <span className="count">{cases.length}</span>
          </div>
          <div className="row controls">
            {page !== 3 && (
              <button
                className="btn small"
                title={sort ? "Sort by priority" : "Sort by most recent"}
                onClick={() => order(!sort)}
              >
                <ArrowUpDown size={15} />
                <span>{sort ? "Recent" : "Priority"}</span>
              </button>
            )}
            <button
              className={"btn small " + (expanded ? "pressed" : "")}
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              <ListFilter size={16} />
              Filter{!!applied && <b>{applied}</b>}
            </button>
          </div>
        </div>
        {filter >= 0 && (
          <div className="filterNote">
            <button onClick={() => setFilter(-1)}>
              {metrics[filter].label}
              <X size={13} />
            </button>
          </div>
        )}
        {expanded && (
          <div className="filters">
            <input
              aria-label="Search this list"
              placeholder="Search this list…"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {page !== 1 && (
              <select
                aria-label="Channel"
                value={channel}
                onChange={(e) => source(e.target.value)}
              >
                <option value="">All channels</option>
                {Object.entries(channels)
                  .filter(([k]) => page !== 2 || k !== "whatsapp")
                  .map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
              </select>
            )}
            <select
              aria-label="Team member"
              value={member}
              onChange={(e) => by(e.target.value)}
            >
              <option value="">All team members</option>
              {Array.from(
                new Set(scoped.map((c) => c.member || "Unknown")),
              ).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            {!!page && page !== 3 && (
              <select
                aria-label="Case status"
                value={status}
                onChange={(e) => state(e.target.value)}
              >
                <option value="">All states</option>
                {[
                  "open",
                  "waiting",
                  "resolved",
                  "review",
                  "processing",
                  "ready",
                  "failed",
                ].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
            <label>
              From{" "}
              <input
                type="date"
                aria-label="From date"
                value={day}
                onChange={(e) => since(e.target.value)}
              />
            </label>
            <button className="icon" aria-label="Reset filters" onClick={clear}>
              <X size={16} />
            </button>
          </div>
        )}

        {page === 3 && cases.length ? (
          <Insights rows={cases} go={go} />
        ) : (
          <>
            <div className="caseRow labels">
              <span>Conversation</span>
              <span>{page ? "Review focus" : "Needs attention"}</span>
              <span className="quality">Score</span>
              <span>Status</span>
              <span className="when">Updated</span>
              <span />
            </div>
            <div className="rows" key={[sort, filter].join("-")}>
              {cases.map((c, i) => (
                <button
                  className="caseRow"
                  style={{ animationDelay: Math.min(i, 8) * 32 + "ms" }}
                  key={c.id}
                  onClick={() => go(c.id)}
                >
                  <div className="who">
                    <ChannelIcon channel={c.channel} />
                    <div>
                      <strong title={c.title}>{c.title}</strong>
                      <small>
                        {c.member || "Unknown"} <span>·</span> {c.kind}
                        {c.sample && (
                          <>
                            <span>·</span>
                            <em>Sample</em>
                          </>
                        )}
                      </small>
                    </div>
                  </div>
                  <div className="need">
                    <i
                      className={
                        "dot p" + (c.action === "resolved" ? 6 : priority(c))
                      }
                    />
                    <span title={need(c)}>{need(c)}</span>
                    {issues(c).length > 1 && c.action !== "resolved" && (
                      <small>+{issues(c).length - 1}</small>
                    )}
                  </div>
                  <div className="quality">
                    {c.status === "ready" ? (
                      <Gauge score={c.score} size={35} />
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  <Status c={c} />
                  <span className="when">{elapsed(c.updated)}</span>
                  <ChevronRight size={16} className="chev" />
                </button>
              ))}
            </div>
            {!cases.length && (
              <div className="empty">
                {applied || filter >= 0 ? (
                  <Search size={26} />
                ) : (
                  <Check size={26} />
                )}
                <h3>
                  {applied || filter >= 0
                    ? "No matching cases"
                    : !page
                      ? "Your queue is clear"
                      : "No cases yet"}
                </h3>
                {applied || filter >= 0 ? (
                  <button className="btn" onClick={clear}>
                    Clear filters
                  </button>
                ) : (
                  <p>
                    Use New analysis to add a conversation
                    {hidden ? " or turn on sample cases" : ""}.
                  </p>
                )}
              </div>
            )}
          </>
        )}
        <div className="foot row apart">
          <span>
            {page === 3
              ? "Completed reports only"
              : !page
                ? "Resolved cases stay in their channel."
                : filtered.length +
                  " total · " +
                  alerts +
                  (alerts === 1 ? " needs attention" : " need attention")}
          </span>
          <button onClick={toggleSamples}>
            <FlaskConical size={14} />
            {hidden ? "Show" : "Hide"} sample cases
          </button>
        </div>
      </section>
    </>
  );
}

function Insights({ rows, go }: { rows: Row[]; go: (id: string) => void }) {
  const [pick, select] = useState("");
  const groups = [
    {
      title: "Customer concerns",
      icon: MessageSquareText,
      values: (c: Row) => c.topics,
    },
    {
      title: "Review findings",
      icon: TriangleAlert,
      values: (c: Row) => c.findings.map((f) => findingLabel(c, f)),
    },
    {
      title: "Team members",
      icon: UsersRound,
      values: (c: Row) => [c.member || "Unknown"],
    },
  ];
  const scored = rows.filter((r) => r.score !== null),
    avg = scored.length
      ? Math.round(
          scored.reduce((a, b) => a + (b.score || 0), 0) / scored.length,
        )
      : null;
  const open = rows.filter(
    (r) => issues(r).length > 0 && r.action !== "resolved",
  ).length;
  return (
    <div className="insights">
      <div className="insightSummary">
        <div>
          <Gauge score={avg} size={54} />
          <div>
            <b>Average quality</b>
            <small>
              {scored.length} of {rows.length} reports scored
            </small>
          </div>
        </div>
        <div>
          <span className="tint t2">
            <ChartNoAxesCombined size={20} />
          </span>
          <div>
            <b>{rows.length} analyzed</b>
            <small>
              {new Set(rows.map((r) => r.channel)).size === 1
                ? "In one channel"
                : `Across ${new Set(rows.map((r) => r.channel)).size} channels`}
            </small>
          </div>
        </div>
        <div>
          <span className="tint t1">
            <Clock3 size={20} />
          </span>
          <div>
            <b>{open} to review</b>
            <small>With unresolved findings</small>
          </div>
        </div>
      </div>
      <p>
        {rows.length < 20 &&
          "Small sample. Review individual cases before drawing conclusions. "}
        {rows.some((c) => c.sample) && "Includes synthetic cases. "}Each case
        counts once per group.
      </p>
      <div className="groupGrid">
        {groups.map(({ title, values, icon: Icon }, i) => {
          const names = Array.from(new Set(rows.flatMap(values)))
            .map((n) => ({
              n,
              subset: rows.filter((r) => values(r).includes(n)),
            }))
            .sort((a, b) =>
              i === 2
                ? a.n.localeCompare(b.n)
                : b.subset.length - a.subset.length,
            );
          return (
            <section key={title}>
              <h3>
                <Icon size={17} />
                {title}
              </h3>
              {!names.length && <p>No matching categories yet.</p>}
              {names.map(({ n, subset }) => {
                const id = i + "-" + n,
                  expanded = pick === id;
                return (
                  <div className="pattern" key={id}>
                    <button
                      aria-expanded={expanded}
                      onClick={() => select(expanded ? "" : id)}
                    >
                      <span>{n}</span>
                      <b>
                        {subset.length} / {rows.length}
                      </b>
                      <ChevronDown size={15} />
                      {i !== 2 && (
                        <span className="trackBar">
                          <i
                            style={{
                              width: (subset.length / rows.length) * 100 + "%",
                            }}
                          />
                        </span>
                      )}
                      {i === 2 && (
                        <small>
                          {
                            subset.filter(
                              (c) =>
                                c.action !== "resolved" && issues(c).length > 0,
                            ).length
                          }{" "}
                          with open findings
                        </small>
                      )}
                    </button>
                    {expanded && (
                      <div className="patternList">
                        {subset.map((r) => (
                          <button key={r.id} onClick={() => go(r.id)}>
                            <span>
                              {r.title}
                              <small>{need(r)}</small>
                            </span>
                            <ArrowRight size={15} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
