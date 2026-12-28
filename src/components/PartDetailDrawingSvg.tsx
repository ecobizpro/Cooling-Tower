import type { Lang, PartDef } from '../types/engineering';
import type { PartDrawingSpec, GdtCallout } from '../data/partDrawingSpecs';
import { MST_WATERMARK_SRC, MST_WATERMARK_TEXT } from '../utils/watermark';

interface PartDetailDrawingSvgProps {
  lang: Lang;
  part: PartDef;
  spec: PartDrawingSpec;
  snapshotDataUrl?: string;
  svgId?: string;
}

const GDT_GLYPH: Record<GdtCallout['symbol'], string> = {
  flatness: '⏥',
  perp: '⊥',
  parallel: '∥',
  conc: '◎',
  runout: '↗',
  cyl: '○',
};

function DimH({ x1, x2, y, extY, label }: { x1: number; x2: number; y: number; extY: number; label: string }) {
  const mid = (x1 + x2) / 2;
  return (
    <g stroke="#0f172a" strokeWidth="0.8" fill="#0f172a">
      <line x1={x1} y1={extY} x2={x1} y2={y + (y > extY ? 5 : -5)} stroke="#475569" strokeWidth="0.55" />
      <line x1={x2} y1={extY} x2={x2} y2={y + (y > extY ? 5 : -5)} stroke="#475569" strokeWidth="0.55" />
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <polygon points={`${x1},${y} ${x1 + 6},${y - 2} ${x1 + 6},${y + 2}`} />
      <polygon points={`${x2},${y} ${x2 - 6},${y - 2} ${x2 - 6},${y + 2}`} />
      <rect x={mid - label.length * 3.1} y={y - 10} width={label.length * 6.2} height="11" fill="#fff" stroke="none" />
      <text x={mid} y={y - 2} fontSize="9" fontWeight="700" fontFamily="monospace" textAnchor="middle" stroke="none">
        {label}
      </text>
    </g>
  );
}

function DimV({ y1, y2, x, extX, label }: { y1: number; y2: number; x: number; extX: number; label: string }) {
  const mid = (y1 + y2) / 2;
  return (
    <g stroke="#0f172a" strokeWidth="0.8" fill="#0f172a">
      <line x1={extX} y1={y1} x2={x + (x > extX ? 5 : -5)} y2={y1} stroke="#475569" strokeWidth="0.55" />
      <line x1={extX} y1={y2} x2={x + (x > extX ? 5 : -5)} y2={y2} stroke="#475569" strokeWidth="0.55" />
      <line x1={x} y1={y1} x2={x} y2={y2} />
      <polygon points={`${x},${y1} ${x - 2},${y1 + 6} ${x + 2},${y1 + 6}`} />
      <polygon points={`${x},${y2} ${x - 2},${y2 - 6} ${x + 2},${y2 - 6}`} />
      <rect x={x - 11} y={mid - 20} width="12" height="40" fill="#fff" stroke="none" />
      <text x={x - 2} y={mid} fontSize="9" fontWeight="700" fontFamily="monospace" textAnchor="middle" stroke="none" transform={`rotate(-90 ${x - 2} ${mid})`}>
        {label}
      </text>
    </g>
  );
}

/** Orthographic FRONT VIEW tailored per mechanical shape kind */
function renderFrontView(spec: PartDrawingSpec) {
  const c = '#0f172a';
  switch (spec.shapeKind) {
    case 'basin':
      return (
        <g>
          {/* Open hollow inverted trapezoidal FRP hopper basin (no top lid closing the cavity) */}
          <path
            d="M65,128 L275,128 Q275,140 268,150 L242,184 Q233,196 218,196 L122,196 Q107,196 98,184 L72,150 Q65,140 65,128 Z"
            fill="#f4f2ec"
            stroke={c}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Perimeter open collar tabs on left & right shoulders */}
          <rect x="54" y="118" width="22" height="10" rx="2" fill="#e6e4dc" stroke={c} strokeWidth="1.5" />
          <rect x="264" y="118" width="22" height="10" rx="2" fill="#e6e4dc" stroke={c} strokeWidth="1.5" />
          {/* Inner cavity wall dashed profile (open straight through from top) */}
          <path
            d="M76,120 L76,128 Q76,138 82,146 L104,178 Q111,188 124,188 L216,188 Q229,188 236,178 L258,146 Q264,138 264,128 L264,120"
            fill="none"
            stroke="#475569"
            strokeWidth="1.1"
            strokeDasharray="5 3"
          />
          <line x1="88" y1="154" x2="252" y2="154" stroke="#0284c7" strokeWidth="1.4" strokeDasharray="8 3" />
          <line x1="170" y1="106" x2="170" y2="210" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'suction':
      return (
        <g>
          <rect x="62" y="96" width="110" height="96" fill="#f1f5f9" stroke={c} strokeWidth="2" />
          {[76, 94, 112, 130, 148].map((x) => (
            <line key={x} x1={x} y1="108" x2={x} y2="180" stroke="#475569" strokeWidth="1" strokeDasharray="3 2" />
          ))}
          <rect x="172" y="118" width="76" height="52" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          {/* Tapered weld-neck hub + RF flange + gasket + bolt ticks */}
          <polygon points="244,118 256,110 256,178 244,170" fill="#cbd5e1" stroke={c} strokeWidth="1.4" />
          <rect x="256" y="100" width="12" height="88" fill="#dbe2e8" stroke={c} strokeWidth="1.8" />
          <rect x="268" y="110" width="3.5" height="68" fill="#f8fafc" stroke={c} strokeWidth="1" />
          <rect x="271.5" y="112" width="2.5" height="64" fill="#1e293b" />
          {[108, 179].map((by) => (
            <line key={by} x1="250" y1={by} x2="274" y2={by} stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          <rect x="206" y="88" width="14" height="30" fill="#0f172a" />
          <line x1="190" y1="88" x2="236" y2="88" stroke="#d97706" strokeWidth="4" />
          <line x1="50" y1="144" x2="288" y2="144" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'valve':
      return (
        <g>
          <rect x="62" y="128" width="190" height="28" fill="#f8fafc" stroke={c} strokeWidth="1.8" />
          <rect x="52" y="110" width="12" height="64" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          <rect x="132" y="114" width="32" height="56" fill="#e2e8f0" stroke={c} strokeWidth="1.6" />
          <line x1="164" y1="142" x2="238" y2="162" stroke={c} strokeWidth="2.5" />
          <circle cx="252" cy="166" r="22" fill="#dbeafe" stroke={c} strokeWidth="1.8" />
          <line x1="42" y1="142" x2="282" y2="142" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'column':
      return (
        <g>
          {/* H.D.G.S. WF Column with top/bottom bolted flange collars & splice gussets */}
          <rect x="136" y="54" width="68" height="8" fill="#64748b" stroke={c} strokeWidth="1.4" />
          <rect x="150" y="62" width="40" height="137" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          <line x1="158" y1="62" x2="158" y2="199" stroke={c} strokeWidth="1" />
          <line x1="182" y1="62" x2="182" y2="199" stroke={c} strokeWidth="1" />
          {/* Top & bottom splice bolt patterns (M16 KD) */}
          {[76, 90, 172, 186].map((by) => (
            <g key={by}>
              <circle cx="154" cy={by} r="2.2" fill="#0f172a" />
              <circle cx="154" cy={by} r="1" fill="#e2e8f0" />
              <circle cx="186" cy={by} r="2.2" fill="#0f172a" />
              <circle cx="186" cy={by} r="1" fill="#e2e8f0" />
            </g>
          ))}
          {/* Base plate + 4 M20 anchor bolts */}
          <rect x="130" y="199" width="80" height="10" fill="#94a3b8" stroke={c} strokeWidth="1.8" />
          {[140, 200].map((bx) => (
            <g key={bx}>
              <rect x={bx - 3.5} y="191" width="7" height="8" fill="#cbd5e1" stroke={c} strokeWidth="1" />
              <line x1={bx} y1="188" x2={bx} y2="213" stroke="#0369a1" strokeWidth="0.6" strokeDasharray="3 2" />
            </g>
          ))}
          <line x1="170" y1="42" x2="170" y2="218" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <text x="170" y="232" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">H.D.G.S. BOX / WF COLUMN · KD BOLTED</text>
        </g>
      );
    case 'bracing':
      return (
        <g>
          {/* Inner filler-face diagonal SS316 X-bracing rods + 4 corner gusset plates + center turnbuckle */}
          <line x1="74" y1="70" x2="266" y2="194" stroke={c} strokeWidth="5.5" />
          <line x1="266" y1="70" x2="74" y2="194" stroke={c} strokeWidth="5.5" />
          {[[70, 66], [250, 66], [70, 178], [250, 178]].map(([gx, gy]) => (
            <g key={`${gx}-${gy}`}>
              <rect x={gx} y={gy} width="20" height="20" fill="#cbd5e1" stroke={c} strokeWidth="1.3" />
              <circle cx={gx + 10} cy={gy + 10} r="3" fill="#0f172a" />
              <circle cx={gx + 10} cy={gy + 10} r="1.4" fill="#e2e8f0" />
            </g>
          ))}
          <polygon points="154,116 186,116 196,132 186,148 154,148 144,132" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          <circle cx="170" cy="132" r="10" fill="none" stroke="#0369a1" strokeDasharray="3 2" strokeWidth="0.9" />
          <circle cx="170" cy="132" r="3.6" fill="#0f172a" />
          <circle cx="170" cy="132" r="1.6" fill="#e2e8f0" />
          <line x1="170" y1="58" x2="170" y2="206" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <text x="170" y="220" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">INNER FILLER-FACE X-BRACING + GUSSETS</text>
        </g>
      );
    case 'casing':
      return (
        <g>
          <rect x="60" y="64" width="220" height="132" fill="#f8fafc" stroke={c} strokeWidth="2" />
          {[78, 96, 114, 132, 150, 168, 186, 204, 222, 240, 258].map((x) => (
            <line key={x} x1={x} y1="64" x2={x} y2="196" stroke="#94a3b8" strokeWidth="0.8" />
          ))}
          {/* Horizontal mid-panel KD seam strip */}
          <rect x="60" y="127" width="220" height="6" fill="#e2e8f0" stroke={c} strokeWidth="0.9" />
          {[100, 170, 240].map((x) => (
            <rect key={x} x={x - 3.5} y="64" width="7" height="132" fill="#cbd5e1" stroke={c} strokeWidth="0.9" />
          ))}
          {/* Perimeter & mid-seam KD bolt holes + SS316 washers */}
          {[70, 100, 135, 170, 205, 240, 270].map((bx) => (
            <g key={bx}>
              <circle cx={bx} cy="71" r="2.2" fill="#0f172a" />
              <circle cx={bx} cy="71" r="1" fill="#e2e8f0" />
              <circle cx={bx} cy="130" r="2" fill="#0f172a" />
              <circle cx={bx} cy="130" r="0.9" fill="#e2e8f0" />
              <circle cx={bx} cy="189" r="2.2" fill="#0f172a" />
              <circle cx={bx} cy="189" r="1" fill="#e2e8f0" />
            </g>
          ))}
          <rect x="86" y="106" width="46" height="66" fill="#dbeafe" stroke={c} strokeWidth="1.2" strokeDasharray="4 2" />
          <text x="170" y="214" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">CORRUGATED FRP PANEL · KD BOLT SEAMS</text>
        </g>
      );
    case 'deck':
      return (
        <g>
          <rect x="58" y="128" width="224" height="18" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          {/* Hollow circular fan opening cut straight through deck */}
          <rect x="108" y="128" width="124" height="18" fill="#fff" stroke={c} strokeWidth="1" strokeDasharray="4 2" />
          <line x1="108" y1="128" x2="108" y2="146" stroke={c} strokeWidth="1.5" />
          <line x1="232" y1="128" x2="232" y2="146" stroke={c} strokeWidth="1.5" />
          {/* Curb collar ring + bolted stack anchor flange */}
          <rect x="100" y="116" width="140" height="12" fill="#94a3b8" stroke={c} strokeWidth="1.4" />
          {[72, 92, 248, 268].map((bx) => (
            <g key={bx}>
              <rect x={bx - 2.5} y="123" width="5" height="5" fill="#0f172a" />
              <line x1={bx} y1="118" x2={bx} y2="150" stroke="#0369a1" strokeWidth="0.55" strokeDasharray="3 2" />
            </g>
          ))}
          <line x1="170" y1="96" x2="170" y2="165" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <text x="170" y="182" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">OPEN FAN THROAT · 16× M12 BOLT CIRCLE</text>
        </g>
      );
    case 'louver':
      return (
        <g>
          {/* Outer C-channel frame + center vertical stiffener post */}
          <rect x="64" y="60" width="212" height="142" fill="#f8fafc" stroke={c} strokeWidth="2" />
          <rect x="64" y="60" width="9" height="142" fill="#cbd5e1" stroke={c} strokeWidth="1.1" />
          <rect x="267" y="60" width="9" height="142" fill="#cbd5e1" stroke={c} strokeWidth="1.1" />
          <rect x="167" y="60" width="6" height="142" fill="#94a3b8" stroke={c} strokeWidth="1" />
          {[78, 96, 114, 132, 150, 168, 186].map((y) => (
            <g key={y}>
              <line x1="73" y1={y} x2="267" y2={y + 6} stroke={c} strokeWidth="1.5" />
              <line x1="73" y1={y + 5} x2="267" y2={y + 11} stroke="#64748b" strokeWidth="0.7" strokeDasharray="4 2" />
              <circle cx="68.5" cy={y + 2} r="1.4" fill="#0f172a" />
              <circle cx="271.5" cy={y + 2} r="1.4" fill="#0f172a" />
            </g>
          ))}
          <text x="170" y="218" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">CHEVRON LOUVER BANK · KD BOLTED FRAME</text>
        </g>
      );
    case 'grating':
      return (
        <g>
          <rect x="62" y="116" width="216" height="32" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          {[82, 102, 122, 142, 162, 182, 202, 222, 242, 262].map((x) => (
            <line key={x} x1={x} y1="116" x2={x} y2="148" stroke={c} strokeWidth="1" />
          ))}
        </g>
      );
    case 'fill':
      return (
        <g>
          <rect x="70" y="70" width="200" height="122" fill="#e0f2fe" fillOpacity="0.45" stroke={c} strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <line key={`a${i}`} x1={70 + i * 32} y1="70" x2={110 + i * 32} y2="192" stroke="#0369a1" strokeWidth="1" />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <line key={`b${i}`} x1={110 + i * 32} y1="70" x2={70 + i * 32} y2="192" stroke="#0284c7" strokeWidth="0.8" strokeDasharray="4 2" />
          ))}
        </g>
      );
    case 'drift':
      return (
        <g>
          <rect x="66" y="102" width="208" height="62" fill="#ccfbf1" fillOpacity="0.35" stroke={c} strokeWidth="1.8" />
          {[80, 104, 128, 152, 176, 200, 224, 248].map((x) => (
            <path key={x} d={`M${x},162 Q${x + 12},144 ${x},132 T${x + 8},104`} fill="none" stroke="#0f766e" strokeWidth="1.5" />
          ))}
        </g>
      );
    case 'riser':
      return (
        <g>
          <path d="M112,190 L112,92 Q112,72 134,72 L236,72 L236,102 L144,102 L144,190 Z" fill="#ffedd5" fillOpacity="0.5" stroke={c} strokeWidth="1.8" />
          {/* Bottom RF weld-neck flange + gasket + bolts */}
          <polygon points="112,184 106,192 150,192 144,184" fill="#cbd5e1" stroke={c} strokeWidth="1.2" />
          <rect x="94" y="192" width="68" height="9" fill="#dbe2e8" stroke={c} strokeWidth="1.6" />
          <rect x="103" y="201" width="50" height="3" fill="#1e293b" />
          {[102, 154].map((bx) => (
            <line key={bx} x1={bx} y1="186" x2={bx} y2="207" stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          {/* Mid mated bolted RF coupling flange */}
          <rect x="98" y="114" width="60" height="7" fill="#dbe2e8" stroke={c} strokeWidth="1.3" />
          <rect x="104" y="121" width="48" height="3" fill="#1e293b" />
          <rect x="98" y="124" width="60" height="7" fill="#dbe2e8" stroke={c} strokeWidth="1.3" />
          {[104, 152].map((bx) => (
            <line key={`m${bx}`} x1={bx} y1="109" x2={bx} y2="136" stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          {/* Top outlet RF weld-neck flange + gasket + bolts */}
          <polygon points="232,72 240,66 240,108 232,102" fill="#cbd5e1" stroke={c} strokeWidth="1.2" />
          <rect x="240" y="54" width="10" height="66" fill="#dbe2e8" stroke={c} strokeWidth="1.6" />
          <rect x="250" y="62" width="3" height="50" fill="#f8fafc" stroke={c} strokeWidth="0.9" />
          <rect x="253" y="64" width="2.5" height="46" fill="#1e293b" />
          {[62, 112].map((by) => (
            <line key={by} x1="234" y1={by} x2="257" y2={by} stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          <rect x="108" y="144" width="40" height="16" fill="#334155" />
          <line x1="128" y1="214" x2="128" y2="87" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <line x1="128" y1="87" x2="268" y2="87" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'header':
      return (
        <g>
          <rect x="68" y="114" width="204" height="32" fill="#ffedd5" fillOpacity="0.45" stroke={c} strokeWidth="1.8" />
          {/* Left (-X) main RF weld-neck flange + gasket + bolts */}
          <polygon points="74,114 66,108 66,152 74,146" fill="#cbd5e1" stroke={c} strokeWidth="1.2" />
          <rect x="56" y="98" width="10" height="64" fill="#dbe2e8" stroke={c} strokeWidth="1.6" />
          <rect x="53" y="106" width="3" height="48" fill="#f8fafc" stroke={c} strokeWidth="0.9" />
          <rect x="50.5" y="108" width="2.5" height="44" fill="#1e293b" />
          {[105, 155].map((by) => (
            <line key={`l${by}`} x1="47" y1={by} x2="72" y2={by} stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          {/* Right (+X) bolted blind flange */}
          <polygon points="266,114 274,108 274,152 266,146" fill="#cbd5e1" stroke={c} strokeWidth="1.2" />
          <rect x="274" y="98" width="10" height="64" fill="#dbe2e8" stroke={c} strokeWidth="1.6" />
          <rect x="284" y="102" width="6" height="56" fill="#cbd5e1" stroke={c} strokeWidth="1.4" />
          {[105, 155].map((by) => (
            <line key={`r${by}`} x1="268" y1={by} x2="294" y2={by} stroke="#0369a1" strokeWidth="1" strokeDasharray="3 1.5" />
          ))}
          {/* Branch lateral RF flanges with bolt hole circles */}
          {[96, 134, 172, 210, 248].map((x) => (
            <g key={x}>
              <circle cx={x} cy="130" r="12" fill="#dbe2e8" stroke={c} strokeWidth="1.2" />
              <circle cx={x} cy="130" r="9.5" fill="none" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="2.5 2" />
              <circle cx={x} cy="130" r="6" fill="#fff" stroke={c} strokeWidth="1.3" />
            </g>
          ))}
          <line x1="42" y1="130" x2="298" y2="130" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'nozzle':
      return (
        <g>
          <rect x="144" y="58" width="52" height="22" fill="#fde68a" stroke={c} strokeWidth="1.6" />
          <rect x="134" y="80" width="72" height="20" fill="#fbbf24" stroke={c} strokeWidth="1.8" />
          <path d="M138,100 L118,144 L132,188 L208,188 L222,144 L202,100 Z" fill="#fef3c7" stroke={c} strokeWidth="1.8" />
          <line x1="154" y1="58" x2="154" y2="188" stroke="#475569" strokeWidth="1" strokeDasharray="4 2" />
          <line x1="186" y1="58" x2="186" y2="188" stroke="#475569" strokeWidth="1" strokeDasharray="4 2" />
          <line x1="170" y1="44" x2="170" y2="206" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'stack':
      return (
        <g>
          <path d="M62,192 Q74,158 84,132 L72,62 L268,62 L256,132 Q266,158 278,192 Z" fill="#f1f5f9" stroke={c} strokeWidth="1.8" />
          {/* Molded horizontal base mounting flange + 24× anchor bolts */}
          <rect x="48" y="192" width="244" height="8" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          {[60, 82, 104, 126, 148, 192, 214, 236, 258, 280].map((bx) => (
            <circle key={bx} cx={bx} cy="196" r="1.6" fill="#0f172a" />
          ))}
          <line x1="78" y1="100" x2="262" y2="100" stroke="#475569" strokeWidth="1.3" />
          <line x1="84" y1="138" x2="256" y2="138" stroke="#475569" strokeWidth="1.3" />
          {/* 4-quadrant vertical bolted knockdown seam flanges */}
          {[112, 228].map((sx) => (
            <g key={sx}>
              <rect x={sx - 3.5} y="62" width="7" height="130" fill="#cbd5e1" stroke={c} strokeWidth="0.9" />
              {[76, 98, 120, 142, 164, 182].map((sy) => (
                <circle key={sy} cx={sx} cy={sy} r="1.5" fill="#0f172a" />
              ))}
            </g>
          ))}
          <line x1="170" y1="44" x2="170" y2="212" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <text x="170" y="224" fontSize="7" fill="#334155" fontWeight="600" textAnchor="middle">4-QUADRANT KD FAN STACK · 24× BASE BOLTS</text>
        </g>
      );
    case 'hub':
      return (
        <g>
          {/* Stationary gearbox top bearing tower & bolted oil-seal cap */}
          <rect x="132" y="178" width="76" height="22" rx="2" fill="#475569" stroke={c} strokeWidth="1.6" />
          <rect x="142" y="170" width="56" height="8" fill="#64748b" stroke={c} strokeWidth="1.3" />
          <rect x="150" y="164" width="40" height="6" fill="#0f172a" />
          {/* Air guiding FRP seal disk beneath hub */}
          <rect x="86" y="156" width="168" height="6" rx="1.5" fill="#f1f5f9" stroke={c} strokeWidth="1.3" />
          {/* Spool hub body (bottom flange, core sleeve, top flange) */}
          <rect x="110" y="146" width="120" height="10" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          <rect x="136" y="116" width="68" height="30" fill="#94a3b8" stroke={c} strokeWidth="1.5" />
          <rect x="114" y="106" width="112" height="10" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          {/* Cutaway aerodynamic FRP nose cone (dashed so inner bolt & shaft stay readable!) */}
          <path d="M118,106 Q170,50 222,106" fill="#e2e8f0" fillOpacity="0.45" stroke={c} strokeWidth="1.5" strokeDasharray="5 3" />
          {/* Vertical gearbox output shaft + parallel key + taper-lock bushing + retaining bolt */}
          <rect x="158" y="88" width="24" height="114" fill="#e2e8f0" stroke={c} strokeWidth="1.6" />
          <rect x="179" y="102" width="5" height="44" fill="#f8fafc" stroke={c} strokeWidth="1" />
          <polygon points="146,108 194,108 188,144 152,144" fill="none" stroke="#0369a1" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="151" y="84" width="38" height="7" fill="#334155" stroke={c} strokeWidth="1.2" />
          <rect x="165" y="77" width="10" height="7" fill="#f8fafc" stroke={c} strokeWidth="1.2" />
          {/* Left & Right split U-bolt blade clamping saddles + blade root shanks + pitch rings */}
          {[
            { sx: 78, rx: 46, px: 105 },
            { sx: 230, rx: 262, px: 230 },
          ].map(({ sx, rx, px }, idx) => (
            <g key={idx}>
              <rect x={sx} y="118" width="32" height="26" fill="#64748b" stroke={c} strokeWidth="1.5" />
              <line x1={sx + 10} y1="114" x2={sx + 10} y2="148" stroke="#0f172a" strokeWidth="1.4" />
              <line x1={sx + 22} y1="114" x2={sx + 22} y2="148" stroke="#0f172a" strokeWidth="1.4" />
              <rect x={px} y="116" width="5" height="30" fill="#f59e0b" stroke={c} strokeWidth="0.9" />
              <rect x={rx} y="123" width="32" height="16" fill="#e2e8f0" stroke={c} strokeWidth="1.4" />
            </g>
          ))}
          <text x="170" y="216" fontSize="7.4" fontWeight="700" fontFamily="monospace" fill="#475569" textAnchor="middle">
            GEARBOX OUTPUT SHAFT
          </text>
          <line x1="170" y1="54" x2="170" y2="206" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <line x1="40" y1="131" x2="300" y2="131" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'blade':
      return (
        <g>
          {/* Dashed hub clamp socket reference */}
          <rect x="64" y="112" width="36" height="46" rx="2" fill="none" stroke="#64748b" strokeWidth="1.3" strokeDasharray="4 2" />
          {[74, 90].map((ux) => (
            <line key={ux} x1={ux} y1="108" x2={ux} y2="162" stroke="#0369a1" strokeWidth="1.1" strokeDasharray="3 1.5" />
          ))}
          {/* Anti-pullout retention lip + grooved steel mounting shank */}
          <rect x="56" y="119" width="7" height="32" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          <rect x="63" y="124" width="46" height="22" fill="#94a3b8" stroke={c} strokeWidth="1.6" />
          {[75, 85, 95].map((gx) => (
            <line key={gx} x1={gx} y1="124" x2={gx} y2="146" stroke="#334155" strokeWidth="1" />
          ))}
          {/* Split pitch-clamp collar + amber pitch-angle degree ring */}
          <rect x="109" y="114" width="14" height="42" fill="#cbd5e1" stroke={c} strokeWidth="1.6" />
          <rect x="123" y="116" width="6" height="38" fill="#f59e0b" stroke={c} strokeWidth="1.1" />
          {/* Cambered twisted FRP airfoil profile + dark PU leading-edge erosion tape + tip band */}
          <path d="M129,124 Q196,104 282,126 L282,141 Q196,162 129,146 Z" fill="#bae6fd" stroke={c} strokeWidth="1.8" />
          <path d="M174,114 Q228,111 282,126 L282,131 Q228,117 174,119 Z" fill="#0f172a" />
          <rect x="266" y="123" width="10" height="20" fill="#ea580c" stroke={c} strokeWidth="0.9" />
          <text x="82" y="176" fontSize="6.8" fontWeight="700" fontFamily="monospace" fill="#475569" textAnchor="middle">HUB CLAMP</text>
          <text x="126" y="176" fontSize="6.8" fontWeight="700" fontFamily="monospace" fill="#b45309" textAnchor="middle">±15°</text>
          <text x="234" y="106" fontSize="6.8" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="middle">PU LE TAPE</text>
          <line x1="46" y1="135" x2="294" y2="135" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'gearbox':
      return (
        <g>
          {/* Baseplate + anchor feet + gussets */}
          <rect x="78" y="186" width="166" height="12" rx="2" fill="#334155" stroke={c} strokeWidth="1.8" />
          {[92, 230].map((fx) => (
            <g key={fx}>
              <rect x={fx - 8} y="180" width="16" height="6" fill="#64748b" stroke={c} strokeWidth="1.1" />
              <line x1={fx} y1="174" x2={fx} y2="205" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="4 2" />
            </g>
          ))}
          {/* Lower oil sump housing + vertical stiffening ribs */}
          <rect x="100" y="138" width="122" height="48" rx="4" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          {[116, 134, 152, 170, 188, 206].map((rx) => (
            <line key={rx} x1={rx} y1="141" x2={rx} y2="183" stroke="#475569" strokeWidth="1.1" />
          ))}
          {/* Bolted horizontal split-line flange */}
          <rect x="93" y="131" width="136" height="7" rx="1" fill="#64748b" stroke={c} strokeWidth="1.4" />
          <line x1="94" y1="134.5" x2="228" y2="134.5" stroke="#0f172a" strokeWidth="1.2" strokeDasharray="3 2" />
          {[104, 132, 161, 190, 218].map((bx) => (
            <line key={bx} x1={bx} y1="127" x2={bx} y2="142" stroke="#0f172a" strokeWidth="1.2" />
          ))}
          {/* Upper gear casing + horizontal cooling fins */}
          <rect x="103" y="96" width="116" height="35" rx="4" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          {[106, 114, 122].map((fy) => (
            <line key={fy} x1="99" y1={fy} x2="223" y2={fy} stroke="#475569" strokeWidth="1.2" />
          ))}
          {/* Vertical output bearing tower, seal collar, coupling & keyed shaft */}
          <rect x="132" y="81" width="58" height="15" rx="2" fill="#94a3b8" stroke={c} strokeWidth="1.6" />
          <rect x="140" y="73" width="42" height="8" fill="#475569" stroke={c} strokeWidth="1.4" />
          <rect x="147" y="64" width="28" height="9" fill="#cbd5e1" stroke={c} strokeWidth="1.3" />
          <rect x="152" y="36" width="18" height="28" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          <rect x="158" y="40" width="6" height="18" fill="#f8fafc" stroke={c} strokeWidth="0.9" />
          {/* Breather standpipe + lifting eyebolt */}
          <rect x="115" y="84" width="6" height="12" fill="#94a3b8" stroke={c} strokeWidth="1.1" />
          <rect x="111" y="77" width="14" height="7" rx="1.5" fill="#f59e0b" stroke={c} strokeWidth="1.1" />
          <circle cx="204" cy="85" r="6" fill="none" stroke={c} strokeWidth="1.6" />
          <line x1="204" y1="91" x2="204" y2="96" stroke={c} strokeWidth="1.8" />
          {/* Horizontal input pinion housing (+X), bearing cap & keyed shaft */}
          <rect x="222" y="114" width="22" height="40" rx="2" fill="#94a3b8" stroke={c} strokeWidth="1.6" />
          <rect x="244" y="109" width="8" height="50" fill="#64748b" stroke={c} strokeWidth="1.4" />
          <rect x="252" y="122" width="10" height="24" fill="#cbd5e1" stroke={c} strokeWidth="1.3" />
          <rect x="262" y="127" width="32" height="14" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          <rect x="268" y="124" width="20" height="4" fill="#f8fafc" stroke={c} strokeWidth="0.9" />
          {/* Oil sight glass gauge + drain plug + nameplate */}
          <circle cx="128" cy="162" r="9" fill="#f59e0b" fillOpacity="0.65" stroke="#ca8a04" strokeWidth="1.8" />
          <line x1="120" y1="162" x2="136" y2="162" stroke="#78350f" strokeWidth="0.9" />
          <rect x="122" y="176" width="12" height="6" fill="#64748b" stroke={c} strokeWidth="1" />
          <rect x="172" y="106" width="36" height="18" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="175" y="109" width="30" height="4" fill="#f59e0b" />
          {/* Dual orthogonal ISO centerlines */}
          <line x1="161" y1="26" x2="161" y2="210" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
          <line x1="88" y1="134" x2="306" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'shaft':
      return (
        <g>
          <rect x="78" y="122" width="184" height="24" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          <rect x="66" y="104" width="12" height="60" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          <rect x="262" y="104" width="12" height="60" fill="#cbd5e1" stroke={c} strokeWidth="1.8" />
          <line x1="50" y1="134" x2="288" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'motor':
      return (
        <g>
          {/* Steel skid base & mounting feet with gussets */}
          <rect x="66" y="182" width="182" height="14" rx="1.5" fill="#475569" stroke={c} strokeWidth="1.8" />
          <rect x="92" y="172" width="130" height="10" fill="#0b4f4a" fillOpacity="0.45" stroke={c} strokeWidth="1.4" />
          {[106, 208].map((fx) => (
            <line key={fx} x1={fx} y1="166" x2={fx} y2="204" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="4 2" />
          ))}
          {/* NDE (-X) rounded fan cowl with intake louver slits */}
          <path d="M98,94 L72,94 Q56,94 56,136 Q56,178 72,178 L98,178 Z" fill="#99f6e4" fillOpacity="0.4" stroke={c} strokeWidth="1.8" />
          {[106, 118, 130, 142, 154, 166].map((ly) => (
            <line key={ly} x1="63" y1={ly} x2="88" y2={ly} stroke="#0f766e" strokeWidth="1.2" />
          ))}
          {/* Main finned stator barrel */}
          <rect x="98" y="92" width="118" height="88" fill="#ccfbf1" fillOpacity="0.6" stroke={c} strokeWidth="1.8" />
          {[102, 112, 122, 132, 142, 152, 162, 172].map((y) => (
            <line key={y} x1="100" y1={y} x2="214" y2={y} stroke="#0f766e" strokeWidth="1.05" />
          ))}
          {/* DE (+X) bolted end-bell + bearing cap + grease nipple + stepped keyed shaft */}
          <path d="M216,92 L232,96 L236,118 L236,154 L232,176 L216,180 Z" fill="#99f6e4" fillOpacity="0.55" stroke={c} strokeWidth="1.8" />
          <line x1="224" y1="102" x2="224" y2="170" stroke="#0f766e" strokeWidth="0.8" strokeDasharray="3 3" />
          <rect x="236" y="121" width="10" height="30" fill="#475569" stroke={c} strokeWidth="1.4" />
          <rect x="223" y="102" width="5" height="8" fill="#eab308" stroke={c} strokeWidth="0.9" />
          <rect x="246" y="126" width="8" height="20" fill="#cbd5e1" stroke={c} strokeWidth="1.3" />
          <rect x="254" y="129" width="40" height="14" fill="#e2e8f0" stroke={c} strokeWidth="1.8" />
          <rect x="260" y="126" width="26" height="4" fill="#f8fafc" stroke={c} strokeWidth="0.9" />
          {/* Top terminal box with bolted lid & cable glands */}
          <rect x="136" y="81" width="44" height="11" fill="#0d9488" fillOpacity="0.5" stroke={c} strokeWidth="1.4" />
          <rect x="130" y="54" width="56" height="27" rx="1.5" fill="#99f6e4" stroke={c} strokeWidth="1.6" />
          <rect x="128" y="49" width="60" height="5" fill="#0f766e" stroke={c} strokeWidth="1.3" />
          <circle cx="148" cy="68" r="5" fill="#eab308" stroke={c} strokeWidth="1.1" />
          <circle cx="166" cy="68" r="5" fill="#eab308" stroke={c} strokeWidth="1.1" />
          {/* Lifting eyebolt */}
          <circle cx="114" cy="76" r="7" fill="none" stroke={c} strokeWidth="1.8" />
          <line x1="114" y1="83" x2="114" y2="92" stroke={c} strokeWidth="2.2" />
          {/* Riveted nameplate outline */}
          <rect x="132" y="125" width="44" height="22" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="135" y="128" width="38" height="4.5" fill="#2dd4bf" />
          {/* ISO Centerline */}
          <line x1="44" y1="136" x2="306" y2="136" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
        </g>
      );
    case 'handrail':
      return (
        <g>
          {/* H.D.G.S. Vertical Access Ladder w/ Floor Baseplates + 2 Chassis Tie-Brackets + Gooseneck */}
          <rect x="86" y="72" width="7" height="126" fill="#cbd5e1" stroke={c} strokeWidth="1.4" />
          <rect x="132" y="72" width="7" height="126" fill="#cbd5e1" stroke={c} strokeWidth="1.4" />
          <rect x="80" y="198" width="18" height="6" fill="#64748b" stroke={c} strokeWidth="1.1" />
          <rect x="126" y="198" width="18" height="6" fill="#64748b" stroke={c} strokeWidth="1.1" />
          {[88, 102, 116, 130, 144, 158, 172, 186].map((ry) => (
            <line key={ry} x1="93" y1={ry} x2="132" y2={ry} stroke={c} strokeWidth="2.2" />
          ))}
          {/* Side Profile showing EXACTLY 2 bolted chassis stand-off brackets + gooseneck */}
          <line x1="226" y1="68" x2="226" y2="198" stroke={c} strokeWidth="4" />
          <path d="M226,68 Q226,52 212,52 Q196,52 196,82" fill="none" stroke={c} strokeWidth="3.2" />
          <rect x="218" y="198" width="16" height="6" fill="#64748b" stroke={c} strokeWidth="1.1" />
          {[86, 168].map((by) => (
            <g key={by}>
              <rect x="196" y={by - 3} width="30" height="6" fill="#94a3b8" stroke={c} strokeWidth="1.1" />
              <rect x="192" y={by - 10} width="4" height="20" fill="#475569" stroke={c} strokeWidth="1" />
              <circle cx="194" cy={by - 6} r="1.3" fill="#e2e8f0" />
              <circle cx="194" cy={by + 6} r="1.3" fill="#e2e8f0" />
              <circle cx="226" cy={by} r="1.4" fill="#0f172a" />
            </g>
          ))}
          <text x="194" y="216" fontSize="6.4" fill="#334155" fontWeight="600" textAnchor="middle">2× CHASSIS TIE-BRACKETS (BOLTED)</text>
          <text x="112" y="216" fontSize="6.4" fill="#334155" fontWeight="600" textAnchor="middle">FRONT VIEW</text>
        </g>
      );
    case 'instrument':
      return (
        <g>
          <rect x="108" y="64" width="108" height="132" rx="4" fill="#f1f5f9" stroke={c} strokeWidth="1.8" />
          <rect x="122" y="78" width="80" height="54" fill="#bae6fd" stroke={c} strokeWidth="1.4" />
          <circle cx="142" cy="162" r="14" fill="#fff" stroke={c} strokeWidth="1.5" />
          <circle cx="184" cy="162" r="7" fill="#ef4444" stroke={c} strokeWidth="1.2" />
          <rect x="230" y="96" width="8" height="84" fill="#cbd5e1" stroke={c} strokeWidth="1.4" />
        </g>
      );
  }
}

export function PartDetailDrawingSvg({ lang, part, spec, snapshotDataUrl, svgId }: PartDetailDrawingSvgProps) {
  const isId = lang === 'id';
  const notes = isId ? spec.notesId : spec.notesEn;

  return (
    <svg
      id={svgId}
      viewBox="0 0 1188 840"
      className="min-w-[840px] w-full bg-white"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="hatch45" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#64748b" strokeWidth="1" />
        </pattern>
      </defs>

      {/* ISO 5457 A3 Outer Double Frame & Zone Grid */}
      <rect x="16" y="16" width="1156" height="808" fill="#fff" stroke="#0f172a" strokeWidth="2.4" />
      <rect x="28" y="28" width="1132" height="784" fill="none" stroke="#0f172a" strokeWidth="1" />

      {/* Zone reference ticks */}
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n, i) => {
        const x = 98 + i * 141.5;
        return (
          <g key={n}>
            <text x={x} y="25" fontSize="8.5" fontWeight="600" fill="#475569" textAnchor="middle">{n}</text>
            <text x={x} y="821" fontSize="8.5" fontWeight="600" fill="#475569" textAnchor="middle">{n}</text>
            {i > 0 && <line x1={28 + i * 141.5} y1="16" x2={28 + i * 141.5} y2="28" stroke="#0f172a" strokeWidth="0.7" />}
          </g>
        );
      })}
      {['A', 'B', 'C', 'D', 'E', 'F'].map((ch, i) => {
        const y = 94 + i * 130;
        return (
          <g key={ch}>
            <text x="22" y={y} fontSize="8.5" fontWeight="600" fill="#475569" textAnchor="middle">{ch}</text>
            <text x="1166" y={y} fontSize="8.5" fontWeight="600" fill="#475569" textAnchor="middle">{ch}</text>
            {i > 0 && <line x1="16" y1={28 + i * 130.6} x2="28" y2={28 + i * 130.6} stroke="#0f172a" strokeWidth="0.7" />}
          </g>
        );
      })}

      {/* Centering marks */}
      <line x1="594" y1="16" x2="594" y2="38" stroke="#0f172a" strokeWidth="1.4" />
      <line x1="594" y1="802" x2="594" y2="824" stroke="#0f172a" strokeWidth="1.4" />
      <line x1="16" y1="420" x2="38" y2="420" stroke="#0f172a" strokeWidth="1.4" />
      <line x1="1150" y1="420" x2="1172" y2="420" stroke="#0f172a" strokeWidth="1.4" />

      {/* ================================================================= */}
      {/* VIEW 1: FRONT VIEW (TOP LEFT)                                     */}
      {/* ================================================================= */}
      <g transform="translate(54, 48)">
        <rect x="0" y="0" width="356" height="286" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />
        <text x="178" y="274" fontSize="10.5" fontWeight="700" fill="#0f172a" textAnchor="middle">
          FRONT VIEW · {isId ? 'TAMPAK DEPAN' : 'ORTHOGRAPHIC'} (SCALE {spec.scale})
        </text>
        {renderFrontView(spec)}
        {/* Cutting plane line A-A */}
        <line x1="170" y1="30" x2="170" y2="232" stroke="#dc2626" strokeWidth="1.1" strokeDasharray="12 4 2 4" />
        <path d="M170,32 L186,32" stroke="#dc2626" strokeWidth="1.6" />
        <polygon points="186,32 179,28 179,36" fill="#dc2626" />
        <text x="193" y="36" fontSize="11" fontWeight="800" fill="#dc2626">A</text>
        <path d="M170,228 L186,228" stroke="#dc2626" strokeWidth="1.6" />
        <polygon points="186,228 179,224 179,232" fill="#dc2626" />
        <text x="193" y="232" fontSize="11" fontWeight="800" fill="#dc2626">A</text>

        {/* Dimensions */}
        <DimH x1={64} x2={276} y={248} extY={198} label={`${spec.lengthMm} mm`} />
        <DimV y1={62} y2={198} x={32} extX={66} label={`${spec.heightMm} mm`} />
      </g>

      {/* ================================================================= */}
      {/* VIEW 2: SECTION A-A (TOP CENTER)                                  */}
      {/* ================================================================= */}
      <g transform="translate(428, 48)">
        <rect x="0" y="0" width="320" height="286" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />
        <text x="160" y="274" fontSize="10.5" fontWeight="700" fill="#0f172a" textAnchor="middle">
          SECTION A-A (t = {spec.wallThickMm} mm)
        </text>
        {/* Cross-section profile with ISO 45° hatching */}
        {spec.shapeKind === 'gearbox' ? (
          <g>
            {/* Outer cast-iron hatched gear housing shell */}
            <rect x="72" y="84" width="148" height="114" rx="6" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="88" y="98" width="116" height="86" rx="3" fill="#fff" stroke="#0f172a" strokeWidth="1.3" />
            {/* Oil sump level fill (ISO VG 320 amber dashed) */}
            <rect x="89" y="150" width="114" height="33" fill="#fef3c7" fillOpacity="0.6" />
            <line x1="89" y1="150" x2="203" y2="150" stroke="#d97706" strokeWidth="1.2" strokeDasharray="6 3" />
            {/* Split flange tabs */}
            <rect x="64" y="136" width="10" height="8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
            <rect x="218" y="136" width="10" height="8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
            {/* Vertical output shaft + tapered roller bearings (X symbol) */}
            <rect x="137" y="42" width="18" height="130" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" />
            {[[121, 90], [155, 90], [121, 160], [155, 160]].map(([bx, by], idx) => (
              <g key={idx}>
                <rect x={bx} y={by} width="16" height="14" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
                <line x1={bx} y1={by} x2={bx + 16} y2={by + 14} stroke="#475569" strokeWidth="0.9" />
                <line x1={bx + 16} y1={by} x2={bx} y2={by + 14} stroke="#475569" strokeWidth="0.9" />
              </g>
            ))}
            {/* Meshing spiral bevel ring gear (vertical shaft) */}
            <polygon points="104,132 188,132 178,118 114,118" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
            <polygon points="114,118 178,118 178,108 114,108" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
            {/* Horizontal input shaft + tapered roller bearings + bevel pinion */}
            <rect x="176" y="133" width="96" height="14" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" />
            <polygon points="168,125 186,120 186,160 168,155" fill="#64748b" stroke="#0f172a" strokeWidth="1.5" />
            {[[204, 120], [204, 147]].map(([bx, by], idx) => (
              <g key={`hb${idx}`}>
                <rect x={bx} y={by} width="14" height="13" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
                <line x1={bx} y1={by} x2={bx + 14} y2={by + 13} stroke="#475569" strokeWidth="0.9" />
                <line x1={bx + 14} y1={by} x2={bx} y2={by + 13} stroke="#475569" strokeWidth="0.9" />
              </g>
            ))}
            {/* Orthogonal axes */}
            <line x1="146" y1="34" x2="146" y2="210" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="60" y1="140" x2="282" y2="140" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <text x="146" y="226" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#475569" textAnchor="middle">
              90° SPIRAL BEVEL MESH · RATIO 10:1
            </text>
            <text x="146" y="238" fontSize="7.5" fontFamily="monospace" fill="#d97706" textAnchor="middle">
              OIL LEVEL ISO VG 320
            </text>
          </g>
        ) : spec.shapeKind === 'motor' ? (
          <g>
            {/* Radial finned stator frame exterior */}
            {Array.from({ length: 24 }).map((_, i) => {
              const a = (i / 24) * Math.PI * 2;
              const x1 = 160 + Math.cos(a) * 68;
              const y1 = 140 + Math.sin(a) * 68;
              const x2 = 160 + Math.cos(a) * 80;
              const y2 = 140 + Math.sin(a) * 80;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0f766e" strokeWidth="3" />;
            })}
            {/* Top terminal box section */}
            <rect x="132" y="42" width="56" height="24" fill="#99f6e4" stroke="#0f172a" strokeWidth="1.5" />
            {/* Mounting foot pads */}
            <path d="M98,196 L122,196 L126,208 L92,208 Z" fill="#0b4f4a" stroke="#0f172a" strokeWidth="1.4" />
            <path d="M222,196 L198,196 L194,208 L228,208 Z" fill="#0b4f4a" stroke="#0f172a" strokeWidth="1.4" />
            {/* Cast-iron hatched frame */}
            <circle cx="160" cy="140" r="68" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.8" />
            {/* Laminated stator core & copper winding slot ring */}
            <circle cx="160" cy="140" r="56" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="160" cy="140" r="46" fill="none" stroke="#d97706" strokeWidth="5.5" strokeDasharray="5 4" />
            {/* Air gap + squirrel-cage rotor */}
            <circle cx="160" cy="140" r="39" fill="#fff" stroke="#0f172a" strokeWidth="1.1" />
            <circle cx="160" cy="140" r="35" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i / 16) * Math.PI * 2;
              return <circle key={i} cx={160 + Math.cos(a) * 28} cy={140 + Math.sin(a) * 28} r="2.2" fill="#475569" />;
            })}
            {/* Rotor shaft + keyway */}
            <circle cx="160" cy="140" r="14" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="156" y="123" width="8" height="6" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
            {/* Centerlines */}
            <line x1="68" y1="140" x2="252" y2="140" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="160" y1="36" x2="160" y2="220" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <text x="160" y="232" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#475569" textAnchor="middle">
              STATOR / ROTOR LAMINATION · 4-POLE
            </text>
          </g>
        ) : spec.shapeKind === 'hub' ? (
          <g>
            {/* Cutaway: Gearbox Output Shaft -> Key -> Taper-Lock Bushing -> Hub -> U-Bolt Blade Clamp */}
            {/* 1. Gearbox top bearing housing & oil seal */}
            <rect x="92" y="160" width="136" height="28" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="128" y="160" width="64" height="28" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
            <rect x="126" y="152" width="68" height="8" fill="#1e293b" />
            {/* 2. Vertical gearbox output shaft + parallel steel key */}
            <rect x="142" y="54" width="36" height="142" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="174" y="68" width="9" height="62" fill="#fef3c7" stroke="#0f172a" strokeWidth="1.3" />
            {/* 3. Conical Taper-Lock Bushing */}
            <polygon points="118,68 142,68 142,130 124,130" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
            <polygon points="178,68 202,68 196,130 178,130" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
            {/* 4. Spool hub hatched body + top axial retaining plate & lock bolt */}
            <rect x="74" y="68" width="44" height="62" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="202" y="68" width="44" height="62" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="126" y="46" width="68" height="9" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
            <rect x="150" y="34" width="20" height="12" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.4" />
            {/* 5. Side U-bolt blade clamp + root shank cross section */}
            <rect x="44" y="84" width="30" height="30" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.4" />
            <rect x="246" y="84" width="30" height="30" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.4" />
            {/* Numbered assembly callouts */}
            {[
              [142, 180, '1'],
              [194, 82, '2'],
              [114, 98, '3'],
              [82, 56, '4'],
              [184, 38, '5'],
              [262, 74, '6'],
            ].map(([cx, cy, num]) => (
              <g key={num as string}>
                <circle cx={cx as number} cy={cy as number} r="8" fill="#0369a1" />
                <text x={cx as number} y={(cy as number) + 3} fontSize="8.5" fontWeight="800" fill="#fff" textAnchor="middle">{num}</text>
              </g>
            ))}
            <line x1="160" y1="26" x2="160" y2="200" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            {/* Compact legend mapping numbers to assembly steps */}
            <text x="160" y="213" fontSize="6.8" fontFamily="monospace" fill="#1e293b" textAnchor="middle">
              ① SHAFT ② KEY ③ TAPER-LOCK
            </text>
            <text x="160" y="225" fontSize="6.8" fontFamily="monospace" fill="#1e293b" textAnchor="middle">
              ④ HUB FLANGE ⑤ LOCK BOLT ⑥ U-BOLT
            </text>
            <text x="160" y="238" fontSize="7.2" fontWeight="700" fontFamily="monospace" fill="#0369a1" textAnchor="middle">
              {isId ? 'SAMBUNGAN HUB → POROS GEARBOX' : 'HUB → GEARBOX SHAFT JOINT'}
            </text>
          </g>
        ) : spec.shapeKind === 'blade' ? (
          <g>
            {/* Airfoil Root (26° Twist) vs Tip (8° Twist) Cross-Section Overlay */}
            {/* Root section (hollow molded FRP + internal spar web) */}
            <g transform="translate(160, 114) rotate(-26)">
              <path d="M-86,0 C-74,-22 18,-26 88,0 C22,12 -64,18 -86,0 Z" fill="#bae6fd" stroke="#0f172a" strokeWidth="1.9" />
              <path d="M-66,-1 C-56,-13 10,-15 54,0 C12,6 -48,10 -66,-1 Z" fill="#fff" stroke="#0f172a" strokeWidth="1.1" strokeDasharray="4 2" />
              {/* Internal shear spar web */}
              <line x1="-18" y1="-15" x2="-18" y2="9" stroke="#334155" strokeWidth="4" />
              {/* PU leading-edge erosion cap */}
              <path d="M-86,0 C-78,-14 -64,-18 -54,-18 L-58,10 C-68,9 -80,5 -86,0 Z" fill="#0f172a" />
            </g>
            {/* Tip section overlay dashed (8° twist, thinner chord) */}
            <g transform="translate(160, 168) rotate(-8)">
              <path d="M-64,0 C-54,-14 14,-16 66,0 C16,7 -46,10 -64,0 Z" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.5" strokeDasharray="5 2.5" />
            </g>
            {/* Pitch reference horizontal datum lines */}
            <line x1="60" y1="114" x2="262" y2="114" stroke="#64748b" strokeWidth="0.8" strokeDasharray="6 3" />
            <line x1="78" y1="168" x2="242" y2="168" stroke="#64748b" strokeWidth="0.8" strokeDasharray="6 3" />
            <text x="262" y="102" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="end">ROOT 26°</text>
            <text x="252" y="160" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#0369a1" textAnchor="end">TIP 8°</text>
            <text x="160" y="214" fontSize="7.4" fontFamily="monospace" fill="#475569" textAnchor="middle">
              HOLLOW EPOXY-FRP · t = {spec.wallThickMm} mm + SPAR WEB
            </text>
            <text x="160" y="228" fontSize="7.4" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="middle">
              ■ PU LEADING-EDGE EROSION CAP
            </text>
          </g>
        ) : spec.outerDiaMm ? (
          <g>
            <rect x="86" y="72" width="148" height="128" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="114" y="72" width="92" height="128" fill="#fff" stroke="#0f172a" strokeWidth="1.4" />
            <line x1="160" y1="54" x2="160" y2="216" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={86} x2={234} y={232} extY={202} label={`Ø${spec.outerDiaMm}`} />
            {spec.innerDiaMm && (
              <DimH x1={114} x2={206} y={56} extY={72} label={`Ø${spec.innerDiaMm} ID`} />
            )}
          </g>
        ) : (
          <g>
            <rect x="92" y="68" width="136" height="132" fill="url(#hatch45)" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="112" y="88" width="96" height="92" fill="#fff" stroke="#0f172a" strokeWidth="1.4" />
            <line x1="160" y1="54" x2="160" y2="216" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={92} x2={228} y={232} extY={202} label={`W ${spec.widthMm}`} />
          </g>
        )}
        <text x="160" y="252" fontSize="8.5" fontFamily="monospace" fill="#475569" textAnchor="middle">
          WALL / WEB THK: {spec.wallThickMm} mm
        </text>
      </g>

      {/* ================================================================= */}
      {/* VIEW 3: ISOMETRIC 3D PICTURE FRAME (TOP RIGHT)                    */}
      {/* ================================================================= */}
      <g transform="translate(766, 48)">
        <rect x="0" y="0" width="372" height="286" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.2" />
        <rect x="0" y="0" width="372" height="24" fill="#0f172a" />
        <text x="12" y="16" fontSize="9.5" fontWeight="700" fill="#fff">
          ISOMETRIC 3D CAD VIEW · {part.code} (NTS)
        </text>
        {snapshotDataUrl && (
          <image href={snapshotDataUrl} x="6" y="28" width="360" height="252" preserveAspectRatio="xMidYMid meet" />
        )}
      </g>

      {/* ================================================================= */}
      {/* VIEW 4: TOP PLAN VIEW (BOTTOM LEFT)                               */}
      {/* ================================================================= */}
      <g transform="translate(54, 354)">
        <rect x="0" y="0" width="356" height="288" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />
        <text x="178" y="274" fontSize="10.5" fontWeight="700" fill="#0f172a" textAnchor="middle">
          TOP PLAN VIEW · {isId ? 'TAMPAK ATAS' : 'PLAN PROJECTION'}
        </text>
        {spec.shapeKind === 'gearbox' ? (
          <g>
            {/* Baseplate footprint + 4 anchor bolt holes */}
            <rect x="64" y="66" width="180" height="136" rx="10" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.8" />
            {[[82, 82], [226, 82], [82, 186], [226, 186]].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="6.5" fill="#fff" stroke="#0f172a" strokeWidth="1.4" />
            ))}
            {/* Housing split flange & casing body */}
            <rect x="90" y="80" width="128" height="108" rx="8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.6" />
            {/* Circular output bearing turret + PCD bolt circle + output shaft & keyway */}
            <circle cx="154" cy="134" r="42" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="154" cy="134" r="32" fill="none" stroke="#0369a1" strokeWidth="0.8" strokeDasharray="6 3" />
            {Array.from({ length: 8 }).map((_, idx) => {
              const a = (idx / 8) * Math.PI * 2;
              return <circle key={idx} cx={154 + Math.cos(a) * 32} cy={134 + Math.sin(a) * 32} r="3" fill="#fff" stroke="#0f172a" strokeWidth="1.1" />;
            })}
            <circle cx="154" cy="134" r="14" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="150" y="117" width="8" height="6" fill="#fff" stroke="#0f172a" strokeWidth="1.1" />
            {/* Breather cap & lifting lugs */}
            <circle cx="110" cy="100" r="8" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.2" />
            <circle cx="198" cy="168" r="7" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
            {/* Oil sight glass + drain elbow on +Z (bottom) */}
            <rect x="112" y="188" width="22" height="10" fill="#eab308" stroke="#0f172a" strokeWidth="1.1" />
            <rect x="118" y="198" width="10" height="12" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.1" />
            {/* Protruding horizontal input shaft (+X) with keyway */}
            <rect x="218" y="112" width="22" height="44" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
            <rect x="240" y="124" width="44" height="20" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="248" y="131" width="26" height="6" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
            <line x1="48" y1="134" x2="300" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="154" y1="48" x2="154" y2="218" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={64} x2={244} y={242} extY={204} label={`${spec.lengthMm} mm`} />
            <DimV y1={66} y2={202} x={34} extX={64} label={`${spec.widthMm} mm`} />
          </g>
        ) : spec.shapeKind === 'motor' ? (
          <g>
            {/* Steel skid & 4 slotted mounting feet */}
            <rect x="64" y="66" width="184" height="136" rx="4" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.6" />
            {[[88, 82], [202, 82], [88, 186], [202, 186]].map(([fx, fy], idx) => (
              <rect key={idx} x={fx} y={fy - 4} width="22" height="8" rx="4" fill="#fff" stroke="#0f172a" strokeWidth="1.3" />
            ))}
            {/* NDE Fan Cowl */}
            <rect x="52" y="92" width="38" height="84" rx="10" fill="#99f6e4" fillOpacity="0.45" stroke="#0f172a" strokeWidth="1.8" />
            {/* Finned Stator Body */}
            <rect x="90" y="90" width="128" height="88" fill="#ccfbf1" fillOpacity="0.6" stroke="#0f172a" strokeWidth="1.8" />
            {[98, 108, 118, 128, 138, 148, 158, 168].map((ly) => (
              <line key={ly} x1="92" y1={ly} x2="216" y2={ly} stroke="#0f766e" strokeWidth="0.9" />
            ))}
            {/* DE End-bell & protruding keyed drive shaft */}
            <rect x="218" y="94" width="22" height="80" rx="4" fill="#99f6e4" fillOpacity="0.55" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="240" y="124" width="52" height="20" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.7" />
            <rect x="252" y="131" width="32" height="6" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
            {/* Top Terminal Box & dual brass M40 cable glands exiting +Z */}
            <rect x="136" y="106" width="56" height="56" rx="3" fill="#99f6e4" stroke="#0f172a" strokeWidth="1.6" />
            {[150, 172].map((gx) => (
              <g key={gx}>
                <rect x={gx - 5} y="162" width="10" height="12" fill="#eab308" stroke="#0f172a" strokeWidth="1.1" />
                <rect x={gx - 3.5} y="174" width="7" height="10" fill="#1e293b" />
              </g>
            ))}
            {/* Lifting eyebolt */}
            <circle cx="114" cy="134" r="6" fill="none" stroke="#0f172a" strokeWidth="1.6" />
            <line x1="40" y1="134" x2="306" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="156" y1="48" x2="156" y2="218" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={52} x2={292} y={242} extY={204} label={`${spec.lengthMm} mm`} />
            <DimV y1={66} y2={202} x={32} extX={64} label={`${spec.widthMm} mm`} />
          </g>
        ) : spec.shapeKind === 'hub' ? (
          <g>
            {/* Outer air-guiding seal disk */}
            <circle cx="178" cy="134" r="92" fill="#f8fafc" stroke="#64748b" strokeWidth="1.2" strokeDasharray="5 3" />
            {/* Main circular HDG hub flange + PCD bolt circle */}
            <circle cx="178" cy="134" r="62" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.8" />
            <circle cx="178" cy="134" r="48" fill="none" stroke="#0369a1" strokeWidth="0.8" strokeDasharray="6 3" />
            {Array.from({ length: 12 }).map((_, idx) => {
              const a = (idx / 12) * Math.PI * 2;
              return <circle key={idx} cx={178 + Math.cos(a) * 48} cy={134 + Math.sin(a) * 48} r="2.6" fill="#fff" stroke="#0f172a" strokeWidth="1" />;
            })}
            {/* 6 radial split U-bolt blade clamp saddles */}
            {Array.from({ length: 6 }).map((_, idx) => {
              const deg = idx * 60;
              return (
                <g key={idx} transform={`translate(178, 134) rotate(${deg})`}>
                  <rect x="52" y="-12" width="28" height="24" rx="2" fill="#64748b" stroke="#0f172a" strokeWidth="1.3" />
                  <rect x="80" y="-14" width="5" height="28" fill="#f59e0b" stroke="#0f172a" strokeWidth="0.9" />
                  {(idx === 0 || idx === 3) && (
                    <rect x="85" y="-10" width="28" height="20" fill="#bae6fd" stroke="#0f172a" strokeWidth="1.2" />
                  )}
                </g>
              );
            })}
            {/* Center gearbox output shaft bore + keyway + taper-lock collar */}
            <circle cx="178" cy="134" r="26" fill="#475569" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="178" cy="134" r="14" fill="#fff" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="174" y="116" width="8" height="6" fill="#fef3c7" stroke="#0f172a" strokeWidth="1" />
            <line x1="60" y1="134" x2="296" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="178" y1="30" x2="178" y2="238" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={116} x2={240} y={248} extY={140} label={`HUB Ø${spec.outerDiaMm}`} />
          </g>
        ) : spec.shapeKind === 'blade' ? (
          <g>
            {/* Dashed hub socket clamp outline */}
            <rect x="52" y="106" width="44" height="56" rx="3" fill="none" stroke="#64748b" strokeWidth="1.3" strokeDasharray="4 2" />
            {/* Steel root shank & split collar */}
            <rect x="46" y="121" width="52" height="26" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
            <rect x="98" y="113" width="14" height="42" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
            <rect x="112" y="115" width="7" height="38" fill="#f59e0b" stroke="#0f172a" strokeWidth="1" />
            {/* Tapered wide-chord paddle airfoil planform */}
            <path d="M119,120 Q176,88 286,108 L292,150 Q192,172 119,148 Z" fill="#bae6fd" stroke="#0f172a" strokeWidth="1.8" />
            {/* Leading-edge PU erosion tape */}
            <path d="M168,101 Q228,96 286,108 L286,116 Q228,105 168,109 Z" fill="#0f172a" />
            {/* Dashed internal structural spar web */}
            <line x1="119" y1="132" x2="288" y2="128" stroke="#334155" strokeWidth="1.2" strokeDasharray="6 3" />
            {/* Tip warning band */}
            <rect x="276" y="106" width="10" height="44" fill="#ea580c" stroke="#0f172a" strokeWidth="0.9" />
            <line x1="38" y1="134" x2="308" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            {/* Stack wall tip-clearance callout */}
            <line x1="298" y1="90" x2="298" y2="174" stroke="#dc2626" strokeWidth="1.2" strokeDasharray="4 2" />
            <text x="298" y="84" fontSize="6.8" fontWeight="700" fontFamily="monospace" fill="#dc2626" textAnchor="middle">CLR 18 mm</text>
            <DimH x1={46} x2={292} y={240} extY={162} label={`${spec.lengthMm} mm`} />
            <DimV y1={98} y2={166} x={32} extX={119} label={`W ${spec.widthMm}`} />
          </g>
        ) : spec.outerDiaMm ? (
          <g>
            <circle cx="178" cy="134" r="88" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.8" />
            <circle cx="178" cy="134" r="70" fill="none" stroke="#0369a1" strokeWidth="0.9" strokeDasharray="8 3 2 3" />
            <circle cx="178" cy="134" r="46" fill="#fff" stroke="#0f172a" strokeWidth="1.5" />
            {Array.from({ length: 12 }).map((_, idx) => {
              const a = (idx / 12) * Math.PI * 2;
              return (
                <circle key={idx} cx={178 + Math.cos(a) * 70} cy={134 + Math.sin(a) * 70} r="4.5" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
              );
            })}
            <line x1="72" y1="134" x2="284" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="178" y1="30" x2="178" y2="238" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={90} x2={266} y={248} extY={140} label={`OD Ø${spec.outerDiaMm}`} />
          </g>
        ) : (
          <g>
            <rect x="64" y="64" width="228" height="140" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="76" y="76" width="204" height="116" fill="none" stroke="#64748b" strokeWidth="0.9" strokeDasharray="6 3" />
            {[[82, 82], [274, 82], [82, 186], [274, 186]].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="5" fill="#fff" stroke="#0f172a" strokeWidth="1.3" />
            ))}
            <line x1="50" y1="134" x2="306" y2="134" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <line x1="178" y1="44" x2="178" y2="224" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="10 3 2 3" />
            <DimH x1={64} x2={292} y={244} extY={206} label={`${spec.lengthMm} mm`} />
            <DimV y1={64} y2={204} x={32} extX={64} label={`${spec.widthMm} mm`} />
          </g>
        )}
      </g>

      {/* ================================================================= */}
      {/* GD&T, SURFACE FINISH & FABRICATION NOTES (BOTTOM CENTER+RIGHT)    */}
      {/* ================================================================= */}
      <g transform="translate(428, 354)">
        <rect x="0" y="0" width="710" height="288" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.1" />
        <rect x="0" y="0" width="710" height="24" fill="#1e293b" />
        <text x="14" y="16" fontSize="10" fontWeight="700" fill="#fff">
          {isId ? 'SPESIFIKASI TEKNIS, TOLERANSI GD&T & CATATAN FABRIKASI' : 'TECHNICAL SPECIFICATIONS, GD&T & FABRICATION NOTES'}
        </text>

        {/* Left column: Notes */}
        <text x="16" y="46" fontSize="9.5" fontWeight="700" fill="#0369a1">
          {isId ? '1. CATATAN PEMESINAN / PABRIKASI:' : '1. FABRICATION / MACHINING NOTES:'}
        </text>
        {notes.map((line, idx) => (
          <text key={idx} x="16" y={66 + idx * 18} fontSize="9.2" fill="#1e293b">
            {idx + 1}. {line}
          </text>
        ))}

        {/* Bolt / Interface Note */}
        {spec.boltInfo && (
          <g transform="translate(16, 152)">
            <rect x="0" y="0" width="380" height="26" fill="#fff" stroke="#cbd5e1" rx="3" />
            <text x="10" y="17" fontSize="9.2" fontWeight="700" fontFamily="monospace" fill="#0f172a">
              INTERFACE: {spec.boltInfo}
            </text>
          </g>
        )}

        {/* Right column: GD&T Feature Control Frames */}
        <g transform="translate(424, 38)">
          <text x="0" y="8" fontSize="9.5" fontWeight="700" fill="#0369a1">
            2. GD&amp;T CONTROL FRAMES (ASME Y14.5):
          </text>
          {spec.gdt.map((g, i) => (
            <g key={i} transform={`translate(0, ${20 + i * 28})`}>
              <rect x="0" y="0" width="32" height="22" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
              <text x="16" y="15" fontSize="13" fontWeight="700" fill="#0f172a" textAnchor="middle">{GDT_GLYPH[g.symbol]}</text>
              <rect x="32" y="0" width="76" height="22" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
              <text x="70" y="15" fontSize="10" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="middle">
                {g.tol} mm
              </text>
              {g.datum && (
                <>
                  <rect x="108" y="0" width="28" height="22" fill="#fef3c7" stroke="#0f172a" strokeWidth="1.2" />
                  <text x="122" y="15" fontSize="10.5" fontWeight="700" fill="#0f172a" textAnchor="middle">{g.datum}</text>
                </>
              )}
            </g>
          ))}

          {/* Surface Finish Roughness Symbol (ISO 1302) */}
          <g transform="translate(0, 108)">
            <text x="0" y="10" fontSize="9" fontWeight="700" fill="#0369a1">3. SURFACE FINISH &amp; TOLERANCE:</text>
            <path d="M8,36 L14,48 L28,22 L76,22" fill="none" stroke="#0f172a" strokeWidth="1.5" />
            <text x="32" y="36" fontSize="11" fontWeight="700" fontFamily="monospace" fill="#0f172a">{spec.surfaceRa}</text>
            <text x="0" y="64" fontSize="9.2" fontFamily="monospace" fill="#334155">
              GEN. TOL: {spec.toleranceClass}
            </text>
          </g>
        </g>

        {/* Part summary strip */}
        <g transform="translate(16, 206)">
          <rect x="0" y="0" width="678" height="64" fill="#fff" stroke="#cbd5e1" />
          <text x="14" y="20" fontSize="8.5" fill="#64748b">MATERIAL SPECIFICATION</text>
          <text x="14" y="38" fontSize="10.5" fontWeight="700" fill="#0f172a">{part.material}</text>
          <text x="14" y="54" fontSize="9" fill="#475569">{isId ? part.specId : part.specEn}</text>
          <line x1="450" y1="0" x2="450" y2="64" stroke="#cbd5e1" />
          <text x="466" y="20" fontSize="8.5" fill="#64748b">UNIT / TOTAL MASS</text>
          <text x="466" y="40" fontSize="11" fontWeight="700" fontFamily="monospace" fill="#0f172a">
            {part.massKg.toLocaleString()} kg · Qty {part.qty}
          </text>
          <text x="466" y="54" fontSize="8.5" fontFamily="monospace" fill="#0369a1">STD: {part.standard}</text>
        </g>
      </g>

      {/* ================================================================= */}
      {/* ISO 7200 TITLE BLOCK (BOTTOM FULL WIDTH)                          */}
      {/* ================================================================= */}
      <g transform="translate(54, 662)">
        <rect x="0" y="0" width="1084" height="128" fill="#fff" stroke="#0f172a" strokeWidth="2" />
        {/* Dividers */}
        <line x1="390" y1="0" x2="390" y2="128" stroke="#0f172a" strokeWidth="1.2" />
        <line x1="710" y1="0" x2="710" y2="128" stroke="#0f172a" strokeWidth="1.2" />
        <line x1="900" y1="0" x2="900" y2="128" stroke="#0f172a" strokeWidth="1.2" />
        <line x1="390" y1="62" x2="1084" y2="62" stroke="#0f172a" strokeWidth="1" />
        <line x1="0" y1="42" x2="390" y2="42" stroke="#0f172a" strokeWidth="0.9" />

        {/* Left: Company & Part Title */}
        <text x="16" y="26" fontSize="16" fontWeight="800" fill="#0f172a">CoolWorks Series XF</text>
        <text x="200" y="26" fontSize="9.5" fontWeight="600" fill="#0369a1">MECHANICAL CAD DETAIL</text>
        <text x="16" y="64" fontSize="8" fill="#64748b">PART TITLE / {isId ? 'NAMA KOMPONEN' : 'COMPONENT'}</text>
        <text x="16" y="86" fontSize="13.5" fontWeight="700" fill="#0f172a">
          {isId ? part.nameId : part.nameEn}
        </text>
        <text x="16" y="108" fontSize="9.5" fontFamily="monospace" fill="#475569">
          PART CODE: {part.code} · ASSY: XF_Crossflow
        </text>

        {/* Center-Left: Drawing Number & Material */}
        <text x="406" y="20" fontSize="8" fill="#64748b">DRAWING NUMBER</text>
        <text x="406" y="42" fontSize="14" fontWeight="800" fontFamily="monospace" fill="#0f172a">{spec.drawingNo}</text>
        <text x="406" y="82" fontSize="8" fill="#64748b">APPLICABLE STANDARD</text>
        <text x="406" y="102" fontSize="10.5" fontWeight="600" fill="#0f172a">{part.standard} · ISO 128</text>

        {/* Center-Right: Third-Angle Projection Symbol & Scale */}
        <text x="726" y="20" fontSize="8" fill="#64748b">SCALE / UNITS</text>
        <text x="726" y="44" fontSize="13" fontWeight="700" fontFamily="monospace" fill="#0f172a">{spec.scale} · mm</text>
        <text x="726" y="80" fontSize="8" fill="#64748b">PROJECTION (3RD ANGLE)</text>
        {/* Standard 3rd-angle symbol */}
        <g transform="translate(744, 96)">
          <circle cx="0" cy="4" r="10" fill="none" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="0" cy="4" r="5" fill="none" stroke="#0f172a" strokeWidth="1.2" />
          <polygon points="24,-6 54,-11 54,19 24,14" fill="none" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="-14" y1="4" x2="62" y2="4" stroke="#0369a1" strokeWidth="0.6" strokeDasharray="6 2 1 2" />
          <line x1="0" y1="-10" x2="0" y2="18" stroke="#0369a1" strokeWidth="0.6" strokeDasharray="6 2 1 2" />
        </g>

        {/* Right: Sheet & Rev */}
        <text x="916" y="20" fontSize="8" fill="#64748b">SHEET / SIZE</text>
        <text x="916" y="44" fontSize="14" fontWeight="800" fontFamily="monospace" fill="#0f172a">
          {spec.sheetNo} / 26 · A3
        </text>
        <text x="916" y="82" fontSize="8" fill="#64748b">REV / STATUS</text>
        <text x="916" y="106" fontSize="13" fontWeight="700" fontFamily="monospace" fill="#0369a1">
          REV {spec.rev} · FOR MFG
        </text>

        {/* MST Pasti Nempel title-block stamp */}
        <image
          data-wm="mst"
          href={MST_WATERMARK_SRC}
          x="284"
          y="72"
          width="96"
          height="46"
          preserveAspectRatio="xMidYMid meet"
        />
        <text x="16" y="121" fontSize="7" fill="#64748b">{MST_WATERMARK_TEXT}</text>
      </g>

      {/* Subtle diagonal center watermark across drawing sheet */}
      <g pointerEvents="none" opacity="0.09" transform="translate(594, 380) rotate(-18)">
        <image
          data-wm="mst"
          href={MST_WATERMARK_SRC}
          x="-210"
          y="-100"
          width="420"
          height="200"
          preserveAspectRatio="xMidYMid meet"
        />
      </g>
    </svg>
  );
}
