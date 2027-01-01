"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  LayoutDashboard,
  ChartNoAxesColumn,
  Plus,
  Search,
  Headphones,
  ChevronRight,
  CircleHelp,
  CirclePlay,
  PanelLeft,
  Bell,
  Check,
  Menu,
  ArrowUpRight,
  Settings2,
  PanelLeftClose,
  FlaskConical,
  ArrowRight,
  MessageSquareQuote,
  ClipboardCheck,
  FileAudio,
  ShieldCheck,
  ChevronDown,
  X,
  CircleCheck,
} from "lucide-react";
import {
  api,
  Index,
  channels,
  ChannelIcon,
  WhatsApp,
  elapsed,
  Mark,
  Modal,
} from "./common";
import { Import } from "./entry";
import Review from "./review";
import { Queue, match, need, priority } from "./queue";
import { Orbit } from "./art";

const pages = ["Today", "WhatsApp", "Consultations", "Insights"];
const icons = [LayoutDashboard, WhatsApp, Headphones, ChartNoAxesColumn];
const initialPrefs = { name: "", compact: false, motion: true };
export default function App() {
  const [index, load] = useState<Index>(),
    [error, fail] = useState(""),
    [page, setPage] = useState(0),
    [cid, open] = useState(""),
    [modal, show] = useState(""),
    [menu, toggle] = useState(false),
    [collapsed, collapse] = useState(false),
    [hide, hideSamples] = useState(false),
    [search, query] = useState(""),
    [toast, say] = useState(""),
    [prefs, preferences] = useState(initialPrefs),
    [start, setStart] = useState<"meet" | "recording" | "whatsapp">("whatsapp");
  const [clock, tick] = useState(() => Date.now());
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
  function toggleSamples() {
    localStorage.setItem("al-hide", String(!hide));
    hideSamples(!hide);
  }
  useEffect(() => {
    function hash() {
      const path = location.hash.slice(1);
      const upload = /^new\/(whatsapp|recording|meet)$/.exec(path);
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
      toggle(false);
      if (upload || path === "guide") {
        if (upload) setStart(upload[1] as keyof typeof channels);
        show(upload ? "new" : "guide");
        history.replaceState(history.state, "", "#today");
      } else show("");
      window.scrollTo(0, 0);
    }
    function keyboard(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) {
          query("");
          show("search");
          toggle(false);
        }
      }
      if (e.key === "Escape") toggle(false);
    }
    hash();
    window.addEventListener("hashchange", hash);
    window.addEventListener("keydown", keyboard);
    hideSamples(localStorage.getItem("al-hide") === "true");
    collapse(localStorage.getItem("al-nav") === "true");
    try {
      preferences({
        ...initialPrefs,
        ...JSON.parse(localStorage.getItem("al-prefs") || "{}"),
      });
    } catch {}
    sessionStorage.removeItem("al-key");
    refresh().catch((e) => fail(e.message));
    const t = setInterval(() => tick(Date.now()), 60000);
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("keydown", keyboard);
      clearInterval(t);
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
    const id = setInterval(() => refresh().catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [pending, refresh]);
  useEffect(() => {
    document.documentElement.classList.toggle("still", !prefs.motion);
  }, [prefs.motion]);
  if (!index)
    return (
      <main className="splash boot">
        <Mark />
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => location.reload()}>
              Retry connection
            </button>
          </>
        ) : (
          <>
            <b>AstroLaabh</b>
            <div className="loadbar" />
            <small>Opening your workspace…</small>
          </>
        )}
      </main>
    );
  const rows = index.cases
    .filter((c) => !hide || !c.sample)
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const current = index.cases.find((r) => r.id === cid),
    active = cid ? (current?.channel === "whatsapp" ? 1 : 2) : page;
  const urgent = rows
    .filter((c) => c.action !== "resolved" && priority(c) <= 2)
    .sort((a, b) => priority(a) - priority(b));
  const go = (id: string) => navigate("case/" + id);
  const close = () => {
    show("");
    query("");
  };
  function showBox(k: string) {
    toggle(false);
    query("");
    show(k);
  }
  const add = (type?: "meet" | "recording" | "whatsapp") => {
    setStart(type || (active === 2 ? "recording" : "whatsapp"));
    showBox("new");
  };
  const results =
    modal === "alerts" ? urgent : rows.filter((c) => match(c, search));
  const initials = prefs.name
    .trim()
    .split(/\s+/)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div
      className={
        "shell" + (collapsed ? " slim" : "") + (prefs.compact ? " compact" : "")
      }
    >
      {menu && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "expanded" : ""}>
        <div className="brandRow">
          <button
            className="brand"
            onClick={() => navigate("today")}
            aria-label="AstroLaabh home"
          >
            <Mark />
            <span>AstroLaabh</span>
          </button>
          <button
            className="icon mobileClose"
            onClick={() => toggle(false)}
            aria-label="Dismiss navigation"
          >
            <X size={19} />
          </button>
        </div>
        <nav aria-label="Workspace">
          <div className="kicker">Workspace</div>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <a
                key={p}
                title={p}
                aria-label={p}
                href={"#" + p.toLowerCase()}
                aria-current={active === i ? "page" : undefined}
                onClick={() => toggle(false)}
              >
                <Icon size={18} />
                <span>{p}</span>
                {!i && (
                  <b className="counter">
                    {rows.filter((c) => c.action !== "resolved").length}
                  </b>
                )}
              </a>
            );
          })}
        </nav>
        {!!rows.length && (
          <div className="recent">
            <div className="kicker">Recent cases</div>
            {rows.slice(0, 4).map((r) => (
              <button
                key={r.id}
                title={r.title}
                onClick={() => go(r.id)}
                className={cid === r.id ? "current" : ""}
              >
                <ChannelIcon channel={r.channel} />
                <span>{r.title}</span>
              </button>
            ))}
          </div>
        )}
        <div className="sideFoot">
          <Orbit />
          <button
            onClick={toggleSamples}
            title={hide ? "Show sample cases" : "Hide sample cases"}
            aria-pressed={!hide}
          >
            <FlaskConical size={17} />
            <span>Sample cases</span>
            <i className={"toggle " + (!hide ? "on" : "")} />
          </button>
          <button onClick={() => showBox("guide")} title="Review guide">
            <CircleHelp size={17} />
            <span>Review guide</span>
          </button>
          <button
            className="identity"
            aria-label="Workspace settings"
            title="Workspace settings"
            onClick={() => showBox("settings")}
          >
            <i className="avatar">{initials || <ShieldCheck size={18} />}</i>
            <span>
              {prefs.name || "Reviewer"}
              <small>Personal workspace</small>
            </span>
            <Settings2 size={16} />
          </button>
        </div>
      </aside>
      <div className="body">
        <header>
          <button
            className="icon menu"
            aria-label="Open menu"
            onClick={() => toggle(true)}
          >
            <Menu size={21} />
          </button>
          <button
            className="icon deskNav"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => {
              localStorage.setItem("al-nav", String(!collapsed));
              collapse(!collapsed);
            }}
          >
            {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={14} />
          </div>
          <a className="pageLink" href={"#" + pages[active].toLowerCase()}>
            {pages[active]}
          </a>
          {cid && (
            <div className="crumb sub">
              <ChevronRight size={14} />
              Case review
            </div>
          )}
          <div className="tools">
            <button
              className="searchBar"
              aria-label="Search cases"
              onClick={() => showBox("search")}
            >
              <Search size={17} />
              <span>Search cases</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon alerts"
              aria-label="Priority alerts"
              title="Priority alerts"
              onClick={() => showBox("alerts")}
            >
              <Bell size={18} />
              {urgent.length > 0 && <i />}
            </button>
            <button
              className="btn primary new"
              aria-label="New analysis"
              onClick={() => add()}
            >
              <Plus size={18} /> <span>New analysis</span>
            </button>
          </div>
        </header>
        {cid && (
          <Review
            key={cid}
            id={cid}
            index={index}
            back={() => navigate(pages[page].toLowerCase())}
            refresh={refresh}
            say={say}
          />
        )}
        <main hidden={!!cid} className="content" key={page}>
          <Queue
            viewingCase={!!cid}
            page={page}
            title={pages[page]}
            name={prefs.name}
            time={clock}
            rows={rows}
            go={go}
            add={add}
            hidden={hide}
            toggleSamples={toggleSamples}
          />
        </main>
      </div>
      {modal === "new" && (
        <Import
          index={index}
          initial={start}
          close={close}
          done={(id, d) => {
            go(id);
            refresh();
            if (d) say("This upload already exists. Opened the saved case.");
          }}
        />
      )}
      {(modal === "search" || modal === "alerts") && (
        <Modal
          title={modal === "alerts" ? "Priority alerts" : "Search cases"}
          close={close}
        >
          {modal === "search" ? (
            <div className="query">
              <Search size={18} />
              <input
                aria-label="Find a conversation"
                ref={searchInput}
                value={search}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length) go(results[0].id);
                }}
                onChange={(e) => query(e.target.value)}
                placeholder="Title, topic, channel or owner…"
              />
            </div>
          ) : (
            <p>Open cases with high-priority findings or processing issues.</p>
          )}
          <div className="results">
            {results.map((c) => (
              <button className="row" key={c.id} onClick={() => go(c.id)}>
                <ChannelIcon channel={c.channel} />
                <span>
                  {c.title}
                  <small>
                    {modal === "alerts"
                      ? need(c)
                      : [channels[c.channel], c.member, elapsed(c.updated)]
                          .filter(Boolean)
                          .join(" · ")}
                  </small>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
            {!results.length && (
              <div className="empty">
                <CircleCheck size={28} />
                {modal === "alerts"
                  ? "No priority alerts"
                  : "No matching cases"}
              </div>
            )}
          </div>
        </Modal>
      )}
      {modal === "guide" && (
        <Modal title="Review guide" close={close}>
          <div className="guide stack">
            <a href="/walkthrough/" className="videoLink">
              <CirclePlay size={26} />
              <span>
                <b>Watch the walkthrough</b>
                <small>WhatsApp, Google Meet and recorded calls</small>
              </span>
              <ArrowUpRight size={17} />
            </a>
            <section>
              <MessageSquareQuote />
              <div>
                <h3>Trace a critical finding</h3>
                <p>
                  Select a quotation to see the original message. Open Score
                  breakdown to check the reasons and weights. The overall score
                  requires at least 60% coverage.
                </p>
                {index.cases.some((c) => c.id === "sample-1") && (
                  <button className="guideLink" onClick={() => go("sample-1")}>
                    Ruby authenticity check <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </section>
            <section>
              <FileAudio />
              <div>
                <h3>Listen before approving a recap</h3>
                <p>
                  Play the sapphire call at 00:10 and compare it with Customer
                  draft. Correct the transcript to update the report. Changing
                  the source retires the old approval.
                </p>
                {index.cases.some((c) => c.id === "sample-0") && (
                  <button className="guideLink" onClick={() => go("sample-0")}>
                    Blue sapphire consultation <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </section>
            <section>
              <ClipboardCheck />
              <div>
                <h3>Review patterns and assign follow-up</h3>
                <p>
                  Filter Insights by channel or confirmed team member. Open a
                  concern to see the cases behind it. Choose Follow-up in a case
                  to set an owner or add a private note.
                </p>
                <button
                  className="guideLink"
                  onClick={() => navigate("insights")}
                >
                  Explore insights <ArrowRight size={14} />
                </button>
              </div>
            </section>
            <div className="hint">
              Saved samples are synthetic. To try a fresh analysis, choose a
              sample file or an authorized upload. Check the words, order and
              roles first. Google Meet uses an imported transcript or recording.
              Nothing is sent automatically.
            </div>
            <button className="btn primary" onClick={() => add()}>
              Start an analysis <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {modal === "settings" && (
        <Modal title="Workspace settings" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const p = {
                name: String(d.get("name") || "").trim(),
                compact: d.has("compact"),
                motion: !d.has("motion"),
              };
              preferences(p);
              localStorage.setItem("al-prefs", JSON.stringify(p));
              close();
              say("Preferences saved");
            }}
          >
            <label>
              Display name
              <input
                name="name"
                defaultValue={prefs.name}
                maxLength={30}
                placeholder="Reviewer"
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="compact"
                defaultChecked={prefs.compact}
              />
              Compact case list
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="motion"
                defaultChecked={!prefs.motion}
              />
              Reduce motion
            </label>
            <div className="hint">
              <b>This browser profile</b>
              <p>
                Cases are saved on the server and linked to this browser. Delete
                a case from History before clearing site data to avoid losing
                access.
              </p>
            </div>
            <button className="btn primary">
              <Check size={16} />
              Save preferences
            </button>
          </form>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
