import { memo, useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";

// Each ridge is drawn once, using the same coordinates at every viewport size.
function ridge(heights: number[], amount: number, seed: number, trees = 0) {
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const line: number[] = [heights[0]];
  function segment(a: number, b: number, width: number, amp: number) {
    if (width === 1) {
      line.push(b);
      return;
    }
    const mid = (a + b) / 2 + (random() - 0.5) * amp;
    segment(a, mid, width / 2, amp * 0.59);
    segment(mid, b, width / 2, amp * 0.59);
  }
  heights.forEach((y, i) => {
    if (i) segment(heights[i - 1], y, 64, amount);
  });
  const path =
    "M" + line.map((n, i) => i + "," + n.toFixed(1)).join(" ") + " V201 H0Z";
  let forest = "";
  if (trees)
    for (
      let i = 0;
      i < line.length;
      i += 1 + Math.floor((random() * trees) / 6)
    ) {
      const y = line[i],
        h = (0.15 + random() ** 2) * trees * (1 + Math.max(0, i - 620) / 140);
      if (y < 198)
        forest +=
          "M" +
          i +
          "," +
          y.toFixed(1) +
          "l" +
          (-h * 0.23).toFixed(1) +
          " 2 " +
          (h * 0.23).toFixed(1) +
          " " +
          (-h - 2).toFixed(1) +
          " " +
          (h * 0.23).toFixed(1) +
          " " +
          (h + 2).toFixed(1) +
          "Z";
    }
  return path + forest;
}
const layers = [
  [
    "#c6d4c2",
    ridge([201, 185, 156, 128, 104, 116, 89, 97, 64, 81, 44, 67, 35], 29, 10),
  ],
  [
    "#a8bfae",
    ridge(
      [192, 168, 165, 151, 130, 118, 107, 125, 100, 92, 75, 92, 65],
      25,
      73,
    ),
  ],
  [
    "#82a799",
    ridge(
      [198, 183, 174, 139, 133, 124, 119, 137, 150, 132, 107, 84, 73],
      18,
      870,
      3,
    ),
  ],
  [
    "#5b8c7e",
    ridge(
      [210, 190, 170, 165, 164, 143, 127, 149, 155, 173, 145, 117, 114],
      14,
      81,
      5,
    ),
  ],
  [
    "#396f65",
    ridge(
      [217, 207, 194, 180, 180, 178, 154, 159, 181, 171, 155, 123, 93],
      16,
      500,
      8,
    ),
  ],
  [
    "#20534b",
    ridge(
      [217, 210, 214, 201, 193, 174, 170, 166, 186, 183, 171, 136, 122],
      11,
      471,
      14,
    ),
  ],
  [
    "#103e39",
    ridge(
      [230, 232, 224, 211, 210, 220, 210, 200, 217, 210, 184, 169, 147],
      6,
      984,
      28,
    ),
  ],
];
export const Landscape = memo(function Landscape() {
  const scene = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = scene.current;
    if (!svg || !window.ResizeObserver) return;
    // The hills fill the banner. Keep the sun circular as the banner changes shape.
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height)
        svg.style.setProperty(
          "--solar-scale",
          String((768 * height) / (width * 200)),
        );
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  return (
    <svg
      ref={scene}
      className="landscape"
      viewBox="0 0 768 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="dawn" cx="63%" cy="46%" r="57%">
          <stop stopColor="#fff7d5" />
          <stop offset=".36" stopColor="#f6edce" />
          <stop offset=".81" stopColor="#dce6da" />
          <stop offset="1" stopColor="#d1e2da" />
        </radialGradient>
        <linearGradient id="mist">
          <stop stopColor="#eef3eb" />
          <stop offset=".33" stopColor="#eef3eb" stopOpacity=".84" />
          <stop offset=".64" stopColor="#eef3eb" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sunset" x2="0" y2="1">
          <stop stopColor="#edb468" />
          <stop offset="1" stopColor="#ffebaa" />
        </linearGradient>
        <filter id="paper">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".58"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <rect width="768" height="200" fill="url(#dawn)" />
      <g className="solar">
        <g className="disc">
          <circle cx="481" cy="85" r="41" fill="url(#sunset)" />
          <g fill="none" stroke="#ce9c4f" opacity=".83" strokeWidth=".72">
            <circle cx="481" cy="85" r="50" />
            <circle cx="481" cy="85" r="65" strokeDasharray="1 3" />
            <circle cx="481" cy="85" r="93" />
            <circle cx="481" cy="85" r="139" strokeDasharray="2 4" />
          </g>
        </g>
        <g fill="none" stroke="#ce9c4f" opacity=".83" strokeWidth=".72">
          <path d="M180 99Q415 -11 790 35 M274 0Q439 99 760 11" opacity=".65" />
        </g>
      </g>
      <g fill="#c08b38">
        {[
          [304, 59],
          [418, 36],
          [543, 23],
          [592, 39],
          [353, 24],
          [669, 17],
        ].map(([x, y], i) => (
          <path
            key={x}
            className="glint"
            style={{
              animationDelay: -i * 1.4 + "s",
              transformOrigin: x + "px " + y + "px",
            }}
            d={
              "M" +
              x +
              " " +
              y +
              "m0-7q.6 6.4 5.5 7-5 .5-5.5 7-.6-6.5-5.5-7q5-.6 5.5-7"
            }
          />
        ))}
      </g>
      <g
        className="birds"
        fill="none"
        stroke="#41645a"
        strokeWidth="1.3"
        strokeLinecap="round"
      >
        <path d="M542 55q4 0 6 3 2-5 6-6m5 13q3 0 5 2 1-3 5-4m5-18q2 0 4 2 1-3 4-3" />
      </g>
      {layers.map(([fill, d]) => (
        <path d={d} key={fill} fill={fill} />
      ))}
      <rect
        width="100%"
        height="100%"
        filter="url(#paper)"
        opacity=".105"
        style={{ mixBlendMode: "multiply" }}
      />
      <rect width="768" height="200" fill="url(#mist)" />
    </svg>
  );
});
export function Orbit() {
  return (
    <svg viewBox="0 0 225 165" aria-hidden className="orbit">
      <g stroke="currentColor" fill="none" strokeWidth=".7">
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d={
              "M-12 " +
              (73 + i * 7) +
              "Q40 " +
              (153 + i * 3) +
              " 104 " +
              (100 + i * 4) +
              "T240 " +
              (36 + i * 6)
            }
          />
        ))}
        <circle cx="114" cy="99" r="31" />
        <circle cx="114" cy="99" r="47" strokeDasharray="1 4" />
        <path d="M30 103A86 86 0 0 1 197 72" />
      </g>
      <g fill="currentColor">
        <circle cx="62" cy="33" r="2" />
        <circle cx="178" cy="44" r="2.6" />
        <path d="M114 74q1 12 11 13-10 1-11 13-1-12-11-13 10-1 11-13M145 49q.5 5 5 6-5 .5-5 6-.5-5-5-6 4.5-.5 5-6" />
      </g>
    </svg>
  );
}
export function Gauge({
  score,
  size = 36,
}: {
  score: number | null;
  size?: number;
}) {
  const radius = 29,
    arc = radius * Math.PI * 2;
  return (
    <span
      className={
        "gauge " + (score === null ? "insufficient" : score < 60 ? "watch" : "")
      }
      style={{ width: size, height: size }}
      aria-label={
        score === null
          ? "Insufficient evidence"
          : "Quality score " + score + " out of 100"
      }
      title={score === null ? "Insufficient evidence" : score + " out of 100"}
    >
      <svg viewBox="0 0 66 66" aria-hidden>
        <circle cx="33" cy="33" r={radius} className="track" />
        {score !== null && (
          <circle
            cx="33"
            cy="33"
            r={radius}
            className="arc"
            strokeDasharray={arc}
            strokeDashoffset={(arc * (100 - score)) / 100}
          />
        )}
      </svg>
      <strong>{score ?? "—"}</strong>
    </span>
  );
}
export function Processing({ report }: { report: boolean }) {
  return (
    <div className="surface splash processing" role="status">
      <div className="equalizer" aria-hidden>
        {Array.from({ length: 17 }, (_, i) => (
          <i
            key={i}
            style={{
              animationDelay: i * -0.23 + "s",
              height: 8 + Math.abs(Math.cos(i * 2)) * 23 + "px",
            }}
          />
        ))}
      </div>
      <h3>{report ? "Analyzing conversation" : "Preparing your transcript"}</h3>
      <p>
        {report
          ? "Checking the evidence, scoring the interaction and identifying next steps."
          : "Extracting messages, speaker labels and any details that need checking."}
      </p>
      <small>
        <LoaderCircle className="spin" size={14} /> You can leave this case
        while we work.
      </small>
    </div>
  );
}
