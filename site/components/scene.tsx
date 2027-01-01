/** The holiday behind the headline. Drawn here, so that it is sharp on every screen and there is nothing to download. */
export const Scene = () => (
  <svg className="scene" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fdbdc" /><stop offset="1" stopColor="#3fb3b8" /></linearGradient>
      <linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f8263" /><stop offset="1" stopColor="#0f5a45" /></linearGradient>
    </defs>
    <circle className="sun-disc" cx="860" cy="330" r="92" fill="#ffc233" />
    <g className="sky"><g className="cloud one" fill="#fff"><ellipse cx="690" cy="96" rx="80" ry="20" /><ellipse cx="718" cy="80" rx="42" ry="28" /><ellipse cx="662" cy="84" rx="32" ry="20" /></g>
    <g className="cloud two" fill="#fff"><ellipse cx="1120" cy="120" rx="104" ry="26" /><ellipse cx="1090" cy="98" rx="52" ry="34" /><ellipse cx="1152" cy="104" rx="40" ry="26" /></g></g>
    <path d="M0 430C150 360 260 380 380 420S640 350 800 400s260-70 400-30 180 50 240 30v360H0Z" fill="#b5e0d2" />
    <rect y="455" width="1440" height="305" fill="url(#sea)" />
    <g stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".55"><path d="M120 500h70M420 488h46M640 520h90M980 496h60M1230 524h80M300 540h54" /></g>
    <g className="boat-place"><g className="boat"><path d="M560 496h112l-20 28h-72Z" fill="#f2643d" /><path d="M612 490V404l46 80Z" fill="#fff" /><path d="M604 490v-70l-36 64Z" fill="#ffe3a3" /></g></g>
    <path d="M0 600c190-76 400-66 600-20s420 50 840-60v240H0Z" fill="#f6dc9d" />
    <path d="M0 650c240-80 460-50 700-14s480 30 740-60v184H0Z" fill="url(#near)" />
    <path d="M0 706c260-60 470-34 720-6s470 14 720-50" fill="none" stroke="#f3f0df" strokeWidth="26" />
    <path d="M0 706c260-60 470-34 720-6s470 14 720-50" fill="none" stroke="#0f5a45" strokeWidth="3" strokeDasharray="22 20" />
    <g fill="#0b4636">{[[70, 620, 1], [128, 612, 0.75], [1330, 560, 1.05], [1392, 556, 0.8], [770, 634, 0.6]].map(([x, y, s]) => (
      <g key={x} className={x < 200 ? "left" : undefined} transform={`translate(${x} ${y}) scale(${s})`}><path d="M0-96 34-34H18L42 8H-42L-18-34H-34Z" /><rect x="-6" y="8" width="12" height="18" /></g>
    ))}</g>
    <g className="van-place"><g className="van">
      <rect x="318" y="582" width="48" height="24" rx="5" fill="#f2643d" /><rect x="372" y="574" width="40" height="32" rx="5" fill="#ffc233" /><rect x="418" y="586" width="34" height="20" rx="5" fill="#3fb3b8" />
      <path d="M300 622a16 16 0 0 1 16-16h146c20 0 34 32 44 46 8 4 12 10 12 18v20H300Z" fill="#fff" />
      <path d="M300 658h206c8 4 12 8 12 14v18H300Z" fill="#f2643d" />
      <rect x="316" y="618" width="42" height="28" rx="6" fill="#0b4636" /><rect x="366" y="618" width="42" height="28" rx="6" fill="#0b4636" /><path d="M418 618h40c10 4 18 18 24 28h-64Z" fill="#0b4636" />
      <g fill="#12261f"><circle cx="346" cy="690" r="18" /><circle cx="472" cy="690" r="18" /></g><g fill="#fff"><circle cx="346" cy="690" r="7" /><circle cx="472" cy="690" r="7" /></g>
    </g></g>
  </svg>
);
