"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  CalendarDays,
  ChartNoAxesColumn,
  Plus,
  Search,
  Headphones,
  ChevronRight,
  CircleHelp,
  X,
  PanelsTopLeft,
  Clock3,
  LockKeyhole,
  ListFilter,
  Flag,
  MessageCircleQuestion,
  FileCheck2,
  ScanText,
  Check,
  ShieldCheck,
  Menu,
  ArrowUpDown,
  ChevronDown,
  ArrowRight,
  LogOut,
  BookOpen,
  ArrowUpRight,
} from "lucide-react";
import {
  api,
  Row,
  Index,
  channels,
  ChannelIcon,
  WhatsApp,
  Status,
  elapsed,
  Mark,
  Modal,
  Spinner,
} from "./common";
import { Import } from "./entry";
import Review from "./review";

const pages = ["Today", "WhatsApp", "Consultations", "Insights"];
const icons = [CalendarDays, WhatsApp, Headphones, ChartNoAxesColumn];
function issues(c: Row) {
  return c.findings.filter((f) => !f.resolved);
}
function priority(c: Row) {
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
    check: (c: Row) => issues(c).some((f) => f.category === "Question"),
  },
  {
    label: "Source checks",
    icon: ScanText,
    check: (c: Row) =>
      c.status === "review" ||
      issues(c).some((f) => f.category === "Clarification"),
  },
  {
    label: "Drafts to approve",
    icon: FileCheck2,
    check: (c: Row) => !!c.draft && c.draft !== "approved",
  },
];
function need(c: Row) {
  if (c.status === "review") return "Confirm source details";
  if (c.status === "failed") return "Retry processing";
  if (c.status === "processing") return "Processing source";
  const f = issues(c)[0];
  if (f) return f.title;
  if (c.draft && c.draft !== "approved") return "Approve customer draft";
  return c.action === "resolved"
    ? "Review complete"
    : c.action === "waiting"
      ? "Awaiting clarification"
      : "Review next steps";
}
function Landscape() {
  return (
    <svg className="landscape" viewBox="0 0 380 110" fill="none" aria-hidden>
      <defs>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".28" stopColor="white" />
          <stop offset=".7" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="edge">
          <rect width="380" height="110" fill="url(#fade)" />
        </mask>
      </defs>
      <g mask="url(#edge)" strokeWidth=".8" stroke="currentColor">
        <circle cx="194" cy="60" r="25" fill="#e7cc90" fillOpacity=".24" />
        {Array.from({ length: 72 }, (_, i) => (
          <path
            d={i % 3 === 0 ? "M194 30v-10" : "M194 30v-4"}
            transform={`rotate(${i * 5} 194 60)`}
            key={i}
          />
        ))}
        <circle cx="194" cy="60" r={46} strokeDasharray="1 4" />
        <path
          d="M90 69Q189 -37 297 79M0 52Q71 17 169 57T375 39"
          opacity=".46"
        />
        {[
          ["121", "35"],
          ["250", "26"],
          ["277", "48"],
          ["73", "55"],
        ].map(([x, y], i) => (
          <path
            key={i}
            transform={`translate(${x} ${y})`}
            fill="currentColor"
            d="M0 -5Q0 0 4 0Q0 0 0 5Q0 0 -4 0Q0 0 0 -5"
          />
        ))}
        <path
          d="M0 60Q58 74 100 66T211 71T380 56V110H0Z"
          fill="var(--canvas)"
          stroke="none"
        />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${60 + i * 2} Q53 ${75 + i * 2} 100 ${66 + i * 1.4} T211 ${71 + i * 2} T380 ${56 + i * 3}`}
            opacity={1 - i * 0.07}
          />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${77 + i * 2} Q45 ${58 + i} 120 ${77 + i * 2} T248 ${77 + i * 2} T385 ${70 + i * 3}`}
            fill="var(--canvas)"
            opacity={1 - i * 0.11}
          />
        ))}
      </g>
    </svg>
  );
}
export default function App() {
  const [index, load] = useState<Index>(),
    [error, fail] = useState(""),
    [page, setPage] = useState(0),
    [cid, open] = useState(""),
    [modal, show] = useState(""),
    [menu, toggle] = useState(false),
    [hide, hideSamples] = useState(false),
    [search, query] = useState(""),
    [toast, say] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    const result = await api<Index>("/cases");
    load(result);
    fail("");
  }, []);
  function navigate(path: string) {
    location.hash = path;
    toggle(false);
    show("");
    query("");
  }
  const route = "case/" + cid;
  useEffect(() => {
    function hash() {
      const path = location.hash.slice(1);
      if (path.startsWith("case/")) open(path.slice(5));
      else {
        setPage(
          Math.max(
            0,
            pages.findIndex((s) => s.toLowerCase() === path),
          ),
        );
        open("");
      }
      window.scrollTo(0, 0);
    }
    function keyboard(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        show("search");
      }
      if (e.key === "Escape") toggle(false);
    }
    hash();
    window.addEventListener("hashchange", hash);
    window.addEventListener("keydown", keyboard);
    hideSamples(localStorage.getItem("al-hide") === "true");
    refresh().catch((e) => {
      sessionStorage.removeItem("al-key");
      fail(e.message);
    });
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("keydown", keyboard);
    };
  }, [refresh]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => say(""), 3400);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if (modal === "search") searchInput.current?.focus();
  }, [modal]);
  const pending = index?.cases.some((c) => c.status === "processing");
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => refresh().catch(() => {}), 2500);
    return () => clearInterval(id);
  }, [pending, refresh]);
  if (!index)
    return (
      <main className="splash">
        <Mark />
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => location.reload()}>
              Retry connection
            </button>
          </>
        ) : (
          <span>Loading workspace…</span>
        )}
      </main>
    );
  const rows = index.cases
    .filter((c) => !hide || !c.sample)
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const current = index.cases.find((r) => r.id === cid);
  const active = cid ? (current?.channel === "whatsapp" ? 1 : 2) : page;
  const go = (id: string) => navigate("case/" + id);
  const close = () => show("");
  const signout = () => {
    sessionStorage.removeItem("al-key");
    localStorage.removeItem("al-hide");
    location.hash = "today";
    location.reload();
  };
  return (
    <div className="shell">
      {menu && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "expanded" : ""}>
        <button className="brand" onClick={() => navigate("today")}>
          <Mark />
          AstroLaabh
        </button>
        <nav>
          <div className="kicker">Workspace</div>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <a
                href={"#" + p.toLowerCase()}
                key={p}
                aria-current={i === active ? "page" : undefined}
                onClick={() => toggle(false)}
              >
                <Icon size={18} />
                {p}
                {!i && (
                  <span className="counter">
                    {rows.filter((c) => c.action !== "resolved").length}
                  </span>
                )}
              </a>
            );
          })}
        </nav>
        {rows.length > 0 && (
          <div className="recent">
            <div className="kicker">Recent cases</div>
            {rows.slice(0, 3).map((r) => (
              <button key={r.id} onClick={() => go(r.id)}>
                <ChannelIcon channel={r.channel} />
                <span title={r.title}>{r.title}</span>
              </button>
            ))}
          </div>
        )}
        <div className="sideFoot">
          <button
            onClick={() => {
              toggle(false);
              show("guide");
            }}
          >
            <CircleHelp size={18} />
            Review guide
          </button>
          {index.private && index.locked && (
            <button onClick={signout}>
              <LogOut size={16} />
              Lock workspace
            </button>
          )}
          <button
            className="identity"
            onClick={() => {
              toggle(false);
              show(index.private ? "guide" : "unlock");
            }}
          >
            <span className="avatar">
              {index.private ? (
                <ShieldCheck size={18} />
              ) : (
                <BookOpen size={18} />
              )}
            </span>
            <span>
              {index.private ? "Reviewer" : "Sample workspace"}
              <small>
                {index.private ? "Private workspace" : "Unlock uploads"}
              </small>
            </span>
            {index.private ? (
              <ChevronRight size={15} />
            ) : (
              <LockKeyhole size={15} />
            )}
          </button>
        </div>
      </aside>
      <div className="body">
        <header>
          <button
            className="icon menu"
            onClick={() => toggle(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="crumb">
            <PanelsTopLeft size={16} />
            <span>Workspace</span>
            <ChevronRight size={14} />
          </div>
          <a href={"#" + pages[active].toLowerCase()}>{pages[active]}</a>
          {cid && (
            <>
              <ChevronRight size={14} />
              <span>Case review</span>
            </>
          )}
          <div className="tools">
            <button
              className="searchBar"
              aria-label="Search cases"
              onClick={() => show("search")}
            >
              <Search size={16} />
              <span>Search cases</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon help"
              aria-label="Review guide"
              onClick={() => show("guide")}
            >
              <CircleHelp size={18} />
            </button>
          </div>
        </header>
        {cid ? (
          <Review
            key={route}
            id={cid}
            index={index}
            back={() => navigate(pages[page].toLowerCase())}
            refresh={refresh}
            say={say}
          />
        ) : (
          <main className="content">
            <div className="intro">
              <div>
                {!page && (
                  <div className="date" suppressHydrationWarning>
                    {new Date().toLocaleDateString("en-GB", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </div>
                )}
                <h1>{pages[page]}</h1>
                {page !== 0 && (
                  <p>
                    {
                      [
                        "",
                        "Review chat exports and screenshots.",
                        "Review Meet imports and recorded calls.",
                        "Recurring concerns across reviewed conversations.",
                      ][page]
                    }
                  </p>
                )}
              </div>
              {!page && <Landscape />}
              <button className="btn primary new" onClick={() => show("new")}>
                <Plus size={18} />
                New analysis
              </button>
            </div>
            <Queue
              key={page}
              page={page}
              rows={rows}
              go={go}
              add={() => show("new")}
              toggleSamples={() => {
                localStorage.setItem("al-hide", String(!hide));
                hideSamples(!hide);
              }}
              hidden={hide}
            />
          </main>
        )}
      </div>
      {(modal === "new" || modal === "unlock") && (
        <Import
          index={index}
          accessOnly={modal === "unlock"}
          initial={page === 2 ? "recording" : "whatsapp"}
          close={close}
          refresh={refresh}
          done={(id, d) => {
            go(id);
            refresh();
            if (d) say("This upload already exists. Opened the saved case.");
          }}
        />
      )}
      {modal === "search" && (
        <Modal title="Search cases" close={close}>
          <input
            ref={searchInput}
            value={search}
            onChange={(e) => query(e.target.value)}
            placeholder="Case, channel, team member or owner"
          />
          <div className="results">
            {rows
              .filter((c) => match(c, search))
              .map((c) => (
                <button className="row" key={c.id} onClick={() => go(c.id)}>
                  <ChannelIcon channel={c.channel} />
                  {c.title}
                  <ArrowUpRight size={14} />
                </button>
              ))}
            {!rows.some((c) => match(c, search)) && <p>No matching cases</p>}
          </div>
        </Modal>
      )}
      {modal === "guide" && (
        <Modal title="Review guide" close={close}>
          <div className="stack guide">
            <p>
              Use synthetic examples for practice. Only upload material you have
              permission to process.
            </p>
            <h3>1. Check the source</h3>
            <p>
              Confirm who spoke, fix text and mark incomplete conversations.
              Under 60% evidence coverage the overall score is withheld.
              Unobservable criteria carry no penalty.
            </p>
            <h3>2. Follow the evidence</h3>
            <p>
              Select a quote to jump to its message or recording. Verify claims
              with an expert. Assign an owner and track resolution
              independently.
            </p>
            <h3>3. Prepare a recap</h3>
            <p>
              On calls, choose exact excerpts for the customer. Review and
              approve before copying. Nothing is sent automatically.
            </p>
            <p className="hint">
              {index.claude
                ? "Claude enabled for uploads."
                : "Claude key absent. Uploads use a provisional rules-based report."}{" "}
              {index.deepgram
                ? "Diarization enabled."
                : "Local speech recognition groups speakers provisionally. Confirm roles before scoring."}{" "}
              Samples use local rules and synthetic references.
            </p>
            <button
              className="btn primary"
              disabled={!index.cases.some((c) => c.id === "sample-0")}
              onClick={() => go("sample-0")}
            >
              Try the sample consultation
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}
function match(c: Row, q: string) {
  return [c.title, c.member, c.owner, c.kind, channels[c.channel], ...c.topics]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
function Queue({
  page,
  rows,
  go,
  add,
  toggleSamples,
  hidden,
}: {
  page: number;
  rows: Row[];
  go: (id: string) => void;
  add: () => void;
  toggleSamples: () => void;
  hidden: boolean;
}) {
  const [filter, setFilter] = useState(-1),
    [expanded, expand] = useState(page > 0),
    [sort, order] = useState(!!page),
    [q, search] = useState(""),
    [status, state] = useState(""),
    [member, by] = useState(""),
    [date, since] = useState(""),
    [channel, source] = useState("");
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
      (!date ||
        Date.parse(c.created) >= new Date(date + "T00:00:00").getTime()) &&
      (!channel || c.channel === channel) &&
      match(c, q),
  );
  const cases = filtered.filter(
    (c) => filter === -1 || metrics[filter].check(c),
  );
  if (!sort) cases.sort((a, b) => priority(a) - priority(b));
  return (
    <>
      {!page && (
        <section className="stats" aria-label="Attention filters">
          {metrics.map(({ label, check, icon: Icon }, i) => (
            <button
              key={label}
              aria-pressed={filter === i}
              onClick={() => setFilter(filter === i ? -1 : i)}
            >
              <span className="metric">
                <span className={"tint t" + i}>
                  <Icon size={17} />
                </span>
                {label}
              </span>
              <strong>{filtered.filter(check).length}</strong>
            </button>
          ))}
        </section>
      )}
      <div className="row apart heading">
        <h2>
          {["Review queue", "Conversations", "Calls", "Case patterns"][page]}{" "}
          <span className="count">{cases.length}</span>
        </h2>
        <div className="row">
          {page !== 3 && (
            <button className="btn small" onClick={() => order(!sort)}>
              <ArrowUpDown size={14} />
              {sort ? "Recent" : "Priority"}
            </button>
          )}
          <button
            className={"btn small " + (expanded ? "pressed" : "")}
            onClick={() => expand(!expanded)}
            aria-expanded={expanded}
          >
            <ListFilter size={15} />
            Filter{(q || status || date || channel || member) && " •"}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="filters">
          <input
            aria-label="Search this list"
            placeholder="Search cases"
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
            {Array.from(new Set(scoped.map((c) => c.member || "Unknown"))).map(
              (n) => (
                <option key={n}>{n}</option>
              ),
            )}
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
              value={date}
              onChange={(e) => since(e.target.value)}
            />
          </label>
          <button
            className="icon"
            aria-label="Reset filters"
            onClick={() => {
              search("");
              source("");
              since("");
              by("");
              state("");
              setFilter(-1);
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {page === 3 && cases.length > 0 ? (
        <Insights rows={cases} go={go} />
      ) : (
        <section className="list surface">
          <div className="caseRow labels">
            <span>Conversation</span>
            <span>{page ? "Review focus" : "Needs attention"}</span>
            <span>Status</span>
            <span>Updated</span>
            <span />
          </div>
          {cases.map((c) => (
            <button className="caseRow" key={c.id} onClick={() => go(c.id)}>
              <div className="who">
                <ChannelIcon channel={c.channel} />
                <div>
                  <strong>{c.title}</strong>
                  <small>
                    {channels[c.channel]} <span>·</span> {c.member || "Unknown"}
                    {c.sample && !hidden && (
                      <span className="sample"> Sample</span>
                    )}
                  </small>
                </div>
              </div>
              <div className="need">
                <i className={"dot p" + priority(c)} />
                <span>{need(c)}</span>
                {issues(c).length > 1 && <small>+{issues(c).length - 1}</small>}
              </div>
              <Status c={c} />
              <span className="when">{elapsed(c.updated)}</span>
              <ChevronRight className="chev" size={16} />
            </button>
          ))}
          {!cases.length && (
            <div className="empty">
              <Check size={25} />
              <h3>
                {!page ? "Nothing needs attention here" : "No matching cases"}
              </h3>
              <p>Try a different filter or add a new conversation.</p>
              <button className="btn" onClick={add}>
                <Plus size={15} />
                New analysis
              </button>
            </div>
          )}
        </section>
      )}
      <div className="foot row apart">
        <span>
          {page === 3
            ? "Ready reports only"
            : !page
              ? "Resolved cases stay in their channel."
              : "Select a case to inspect its source."}
        </span>
        <button onClick={toggleSamples}>
          {hidden ? "Show" : "Hide"} sample cases
          <ChevronDown size={13} />
        </button>
      </div>
    </>
  );
}
function Insights({ rows, go }: { rows: Row[]; go: (id: string) => void }) {
  const groups = [
    { title: "Customer concerns", values: (c: Row) => c.topics },
    {
      title: "Review findings",
      values: (c: Row) => c.findings.map((f) => f.category),
    },
    {
      title: "Confirmed team members",
      values: (c: Row) => [c.member || "Unknown"],
    },
  ];
  return (
    <div className="insights">
      <p className="hint">
        Based on {rows.length} reports. Each case counts once per category.{" "}
        {rows.some((c) => c.sample) && "Includes synthetic cases. "}
        {rows.length < 20 &&
          "Small sample. Review individual cases before drawing conclusions."}
      </p>
      {groups.map(({ title, values }) => {
        const names = Array.from(new Set(rows.flatMap(values)));
        return (
          <section key={title} className="surface">
            <h3>{title}</h3>
            {names.length === 0 && <p>No matching categories yet.</p>}
            {names.map((n) => {
              const subset = rows.filter((r) => values(r).includes(n));
              return (
                <details key={n}>
                  <summary>
                    {n}
                    <span>
                      {subset.length} / {rows.length}
                    </span>
                  </summary>
                  {subset.map((r) => (
                    <button key={r.id} onClick={() => go(r.id)}>
                      {r.title} · {need(r)} <ChevronRight size={14} />
                    </button>
                  ))}
                </details>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
