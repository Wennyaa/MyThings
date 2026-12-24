import type { CSSProperties } from 'react'
import { getIcon, palette } from './catalog.ts'

export function coverColors(color: string) {
  const [theme, pale] = palette(color)
  return { '--theme': theme, '--pale': pale } as CSSProperties
}

// 用主题色绘制本地封面。没有远程图片请求，切换颜色时插图跟着变化。
function Waves() {
  return (
    <>
      <circle cx="82" cy="48" r="30" opacity=".11" />
      <g fill="white" opacity=".86">
        <path d="M12 48h54q-1-5-10-6-7-17-20-3-7-5-12 5-10 0-12 4M113 34h38q-3-4-9-4-6-12-14-3-8-3-10 4z" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".72">
        <path d="M51 24q6-1 9 4 2-6 8-8M36 32q4-1 6 2 1-3 5-4M77 15q3 0 5 3 1-3 5-4" />
      </g>
      <g transform="translate(0 1) rotate(-5 92 72)">
        <path d="M112 47V28m-5 6h13" stroke="currentColor" strokeWidth="2" />
        <path d="M99 69V41h24v28" fill="white" />
        <path d="M100 42h21v21h-21z" opacity=".24" />
        <path d="M103 38h16v4h-16zm-6 6h28v7H97z" opacity=".8" />
        <path d="M100 46h4m2 0h4m2 0h4m2 0h4" stroke="white" strokeWidth="2" />
        <path d="M105 54h15m-15 4h15" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3 2" />
        {[44, 61, 78].map((x, i) => (
          <g key={x}>
            <rect x={x} y="56" width="16" height="10" rx="1" opacity={i === 1 ? 0.5 : 0.34} />
            <rect x={x} y="67" width="16" height="10" rx="1" opacity={i === 1 ? 0.86 : 0.65} />
            <path
              d={'M' + (x + 4) + ' 58v6m4-6v6m4-6v6m0 5v5m-4-5v5m-4-5v5'}
              stroke="white"
              opacity=".6"
              strokeWidth="1.3"
            />
          </g>
        ))}
        <path d="M27 65 59 70l6 6h31l5-12h37l-12 23H43z" opacity=".9" />
        <path d="m27 65 29 4 7 17H44z" opacity=".7" />
        <path d="M37 77q42 11 95-4l-6 14H44Z" fill="#263d89" opacity=".23" />
        <circle cx="46" cy="74" r="2.3" fill="white" />
      </g>
      <path d="M0 91q28-11 54-6c47 8 68-9 106-9v24H0Z" fill="white" />
      <path d="M0 91q28-11 54-6c47 8 68-9 106-9v24H0Z" opacity=".25" />
      <path d="M0 99q28-11 57-9t52 0q29-5 51-6v16H0z" opacity=".28" />
      <path
        d="M26 91h15m42-2h21m3 4h16m9-9h20"
        stroke="white"
        strokeWidth="1.6"
        opacity=".87"
        strokeLinecap="round"
      />
    </>
  )
}
function Stars() {
  return (
    <>
      {[
        [43, 37, 4],
        [116, 66, 5],
        [29, 70, 3],
        [64, 16, 3],
        [124, 31, 2],
        [109, 17, 2],
        [137, 54, 2],
        [55, 61, 2],
      ].map(([x, y, r]) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + y + ') scale(' + r / 5 + ')'}
          opacity=".68"
          d="M0-7Q1 0 6 0 1 0 0 7-1 0-6 0-1 0 0-7"
        />
      ))}
    </>
  )
}
function Rocket() {
  return (
    <>
      <path d="M0 96Q5 85 18 85q2-13 14-11 2-7 15-4l28-14 9 14-22 22 96 8H0" fill="white" />
      <path
        d="M0 100q10-9 24-9 6-10 16-8 8-9 15-5l38-24-14 37q13-10 25 1 7-8 19-5 5-14 21-11l16-8v32Z"
        opacity=".15"
      />
      <Stars />
      <g transform="translate(86 50) rotate(39)">
        <path d="m-13-4-11 15-1 17 14-9h22l14 9-1-17L13-4" opacity=".82" />
        <path d="M-7 27q-3 9 7 27 11-17 7-27z" fill="#ffc478" />
        <path d="M-3 27q-2 6 3 16 5-10 3-16" fill="white" />
        <rect x="-10" y="18" width="20" height="10" rx="3" />
        <path d="M0-43q-24 22-12 64h24Q24-21 0-43" fill="white" stroke="currentColor" strokeWidth="1.4" />
        <path d="M0-43Q10-14 2 21h10Q24-21 0-43" opacity=".25" />
        <path d="M0-43q-8 7-12 20h24Q8-36 0-43" opacity=".88" />
        <circle cy="-6" r="9" />
        <circle cy="-6" r="5.7" fill="white" opacity=".83" />
        <path d="M0 5q-7 12 0 29Q7 17 0 5" />
      </g>
      <path d="M112 84h41q-1-3-6-4-4-13-14-6-8-1-9 6-9-1-12 4" fill="white" opacity=".82" />
    </>
  )
}
function Flight() {
  return (
    <>
      <circle cx="107" cy="53" r="28" fill="#ffca69" opacity=".55" />
      <path
        d="M9 47h43q-3-4-10-4-6-13-14-4-7-4-10 4-6 0-9 4m99 15h50q-3-4-12-5-9-17-20-4-12-1-12 6Z"
        fill="white"
      />
      <path d="M0 99q57-43 98-21 34-17 62-12v34H0Z" opacity=".19" />
      <path d="M45 100q71-23 115-18v18Z" opacity=".29" />
      <path
        d="M4 78Q21 94 45 77T30 69q-7 19 43-6"
        fill="none"
        stroke="currentColor"
        opacity=".76"
        strokeDasharray="2.6 3.8"
        strokeLinecap="round"
        strokeWidth="1.4"
      />
      <g transform="translate(74 48) rotate(-24)">
        <path d="M-2-2-17-24h8L17 0" />
        <path
          d="M-38 1-47-14h8L-26-5H28q19 1 20 7T25 8h-47z"
          fill="white"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M-38 1-47-14h8L-26-5l-3 8zM29-5l4 6 14 1q-2-6-18-7Z" />
        <path d="M-32 1h60" stroke="currentColor" strokeWidth="2.6" strokeDasharray="2.4 3" />
        <path d="M-22 8q46-1 70-6-1 6-23 6Z" opacity=".46" />
        <path d="M-4 3-23 25h9L17 3Z" />
        <path d="M-28 1-40 7h-6l8-7z" />
      </g>
      <path
        d="m125 100 7-26m0 0q-14-9-20 2 12-4 20-2-15-1-13 13 6-9 13-13 4 12 9 12 3-10-9-12 13-4 18 0-7-12-18 0 2-12-6-13-4 6 6 13Z"
        stroke="currentColor"
        strokeWidth="2"
        opacity=".69"
      />
    </>
  )
}
function Books() {
  return (
    <>
      <circle cx="87" cy="55" r="38" opacity=".09" />
      <path d="M0 100q36-15 77-11t83-2v13" opacity=".14" />
      <path
        d="M121 78q-3-12 0-49m-2 33-12-16m13 9 14-15"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
      />
      <path
        d="M120 46q-18-17-5-31 15 10 5 31m1 8q2-23 21-24-1 17-21 24M119 64Q92 58 97 36q16 5 22 28"
        opacity=".74"
      />
      <path d="M121 68q5-16 24-17-6 16-24 17" opacity=".42" />
      <path d="M104 67h32l-5 25h-22Z" fill="white" />
      <path d="M104 67h32l-5 25h-22Z" opacity=".29" />
      <rect x="103" y="66" width="34" height="6" rx="2" opacity=".75" />
      <g transform="translate(0 -1)">
        {[0, 1, 2].map((n) => (
          <g
            key={n}
            transform={
              'translate(' + (28 + n * 5) + ' ' + (n * 17 + 42) + ') rotate(' + (n === 0 ? -9 : 0) + ')'
            }
          >
            <rect width="70" height="17" x="0" y="0" rx="4" opacity={[0.92, 0.53, 0.85][n]} />
            <path
              d={n === 1 ? 'M0 3h51a5.5 5.5 0 0 1 0 11H0z' : 'M70 3H19a5.5 5.5 0 0 0 0 11h51z'}
              fill="white"
            />
            <path d={n === 1 ? 'M4 7h42M5 10h24' : 'M66 7H20m46 3H35'} stroke="currentColor" opacity=".38" />
          </g>
        ))}
      </g>
      <path d="M63 78h9v16l-4-3-5 3z" fill="#ffc875" />
    </>
  )
}
function Mountains() {
  return (
    <>
      <circle cx="92" cy="50" r="23" fill="#ffb472" opacity=".65" />
      <path
        d="M35 42h41q-6-4-11-4-5-12-16-3-9-1-10 5zM110 47h43l-12-5q-7-8-14-1-9 0-17 6"
        fill="white"
        opacity=".86"
      />
      <path d="m0 91 27-21 15 4 27-26 11 12 8-6 22 13 19-20 31 23v30H0Z" opacity=".26" />
      <path d="m56 60 13-12 9 10-9-4-4 5-1-4z" fill="white" />
      <path d="M0 99q48-33 98-24l31-16 31 25v16Z" opacity=".4" />
      <path d="m0 100q55-13 73-13 37-2 87-17v30" opacity=".58" />
      <path d="M49 100q78-15 44-18-37-5-3-10-20 4 11 8t-24 20" fill="white" opacity=".84" />
      {[
        [120, 87, 1.05],
        [137, 83, 1.36],
        [108, 92, 0.66],
        [44, 92, 0.74],
        [35, 93, 0.49],
        [151, 79, 0.65],
      ].map(([x, y, r]) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'}
          d="M-1 1v-6h-8l6-9h-4l5-9h-3l5-11 5 11H2l5 9H3l6 9H1v6z"
        />
      ))}
      <path
        d="M43 25q5 0 7 4 2-5 7-5m5-7q5 0 6 3 1-4 6-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity=".78"
      />
    </>
  )
}
function Bulb() {
  return (
    <>
      <circle cx="82" cy="52" r="41" opacity=".08" />
      <Stars />
      <g transform="translate(82 51) rotate(13)">
        <path
          d="M-10 22c0-12-14-15-14-30A24 24 0 0 1 24-8C24 7 10 10 10 22Z"
          fill="#ffdb63"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M-17-7q1-11 11-16" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M-3 24V0q-2-9-8-5T2 1q12 0 9-6t-8 4v25" stroke="white" strokeWidth="2.2" fill="none" />
        <rect x="-10" y="22" width="20" height="12" rx="3" fill="#a07d52" />
        <path d="M-10 26h20m-20 4h20" stroke="white" opacity=".72" strokeWidth="2.4" />
        <path d="M-6 34q6 10 12 0" fill="#735d45" />
        <path
          d="M-33-8h-6M33-8h6M-27-27l-6-4m60 4 6-4m-61 42-6 4m61-4 7 4M0-40v-6"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <ellipse cx="76" cy="95" rx="26" ry="3" opacity=".16" />
    </>
  )
}

function Client() {
  return (
    <>
      <Stars />
      <ellipse cx="84" cy="90" rx="47" ry="4" opacity=".14" />
      <rect x="45" y="21" width="85" height="55" rx="9" transform="rotate(9 87 48)" opacity=".29" />
      <g transform="rotate(-9 78 52)">
        <rect
          x="33"
          y="23"
          width="90"
          height="58"
          rx="9"
          fill="white"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M33 35v-3q0-9 9-9h72q9 0 9 9v3Z" />
        <path d="M42 29h3m5 0h3" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <circle cx="59" cy="57" r="17" opacity=".15" />
        <circle cx="59" cy="52" r="7" />
        <path d="M46 68q2-8 13-8t13 8a17 17 0 0 1-26 0" />
        <path d="M84 48h18" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path
          d="M84 57h27m-27 8h14"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".42"
        />
      </g>
      <circle cx="119" cy="71" r="15" fill="#ffb64d" stroke="white" strokeWidth="2.5" />
      <path d="m119 61 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="white" />
    </>
  )
}
function Chat() {
  return (
    <>
      <circle cx="81" cy="53" r="43" opacity=".1" />
      <ellipse cx="88" cy="92" rx="41" ry="3" opacity=".14" />
      <g transform="rotate(-6 62 41)">
        <path
          d="M47 18h34a17 17 0 0 1 17 17v11a17 17 0 0 1-17 17H56L39 74l2-12a17 17 0 0 1-11-16V35a17 17 0 0 1 17-17Z"
          fill="white"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path
          d="M45 34h37m-37 11h19"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".56"
        />
      </g>
      <g transform="rotate(6 102 61)">
        <path d="M85 39h33a16 16 0 0 1 16 16v8q0 12-11 16l1 11-16-11H85a16 16 0 0 1-16-16v-8a16 16 0 0 1 16-16Z" />
        <path
          d="M71 71q8 4 19 4h22q19 0 22-16v4q0 12-11 16l1 11-16-11H85q-10 0-14-8Z"
          fill="#233c83"
          opacity=".18"
        />
        <g fill="white">
          <circle cx="87" cy="59" r="4" />
          <circle cx="101" cy="59" r="4" />
          <circle cx="115" cy="59" r="4" />
        </g>
      </g>
      <path d="m108 26 2-9m7 13 8-8m-2 16 10-2" stroke="#ffae46" strokeWidth="3.5" strokeLinecap="round" />
    </>
  )
}
function Assistant() {
  return (
    <>
      <circle cx="81" cy="53" r="42" opacity=".11" />
      <Stars />
      <ellipse cx="79" cy="93" rx="30" ry="3.5" opacity=".18" />
      <path d="M59 68q0 20 20 20t20-20Z" fill="white" stroke="currentColor" strokeWidth="2" />
      <path d="M59 69q0 12 14 17-6-5-6-10h25q-1 6-6 10 13-4 13-17Z" opacity=".27" />
      <g transform="rotate(-7 78 51)">
        <path d="M78 16v15" stroke="currentColor" strokeWidth="3.5" />
        <circle cx="78" cy="15" r="6.5" fill="#ffb64d" stroke="white" strokeWidth="2" />
        <rect x="36" y="40" width="84" height="20" rx="8" />
        <rect
          x="44"
          y="27"
          width="68"
          height="45"
          rx="19"
          fill="white"
          stroke="currentColor"
          strokeWidth="2"
        />
        <rect x="51" y="35" width="54" height="30" rx="14" />
        <rect x="51" y="35" width="54" height="30" rx="14" fill="#1e286a" opacity=".27" />
        <path d="M65 46v7m26-7v7" stroke="white" strokeWidth="5" strokeLinecap="round" />
        <path d="M73 54q5 6 10 0" stroke="white" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M59 56h3m32 0h3" stroke="#ffb39b" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path d="M121 10q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13" fill="#ffb64d" />
    </>
  )
}
function Chip() {
  return (
    <>
      <circle cx="80" cy="51" r="45" opacity=".1" />
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 80 51)`}>
          <g stroke="currentColor" fill="none" strokeLinecap="round">
            <path
              d="M54 34H44L33 23h-9m30 19H37l-7-7m24 16H19m35 9H37l-7 7m24 1H44L33 79h-9"
              strokeWidth="2.5"
              opacity=".57"
            />
            <path d="M62 26V14m12 12V9m12 17V9m12 17V14" strokeWidth="4" />
          </g>
          <circle cx="24" cy="23" r="3.5" />
          <circle cx="19" cy="51" r="4" />
          <circle cx="24" cy="79" r="3.5" fill="#ffb64d" />
        </g>
      ))}
      <rect x="50" y="21" width="60" height="60" rx="11" fill="white" stroke="currentColor" strokeWidth="3" />
      <rect x="55" y="26" width="50" height="50" rx="8" />
      <path d="M55 67q26-7 48-38l2 5v34q0 8-8 8H63q-8 0-8-9Z" fill="#1d336e" opacity=".16" />
      <path
        d="m66 62 8-22 8 22m-13-7h10m13-15v22"
        fill="none"
        stroke="white"
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  )
}
function Workflow() {
  return (
    <>
      <circle cx="77" cy="51" r="42" opacity=".1" />
      <path
        d="M37 51h54q13 0 13-13t13-13h7m-33 26q13 0 13 13t13 13h7"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
      />
      <rect x="17" y="36" width="30" height="30" rx="9" />
      <path d="m28 43 12 8-12 8z" fill="white" />
      <circle cx="76" cy="51" r="23" fill="white" stroke="currentColor" strokeWidth="3" />
      <path d="M79 33 63 54h11l-3 15 18-23H78l4-13Z" fill="#ffb337" />
      {[25, 77].map((y) => (
        <g key={y} transform={`translate(128 ${y})`}>
          <rect x="-15" y="-15" width="30" height="30" rx="9" />
          <path
            d="m-7 0 5 5L7-5"
            stroke="white"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      ))}
      <path d="M35 15q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9m15 53q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9" opacity=".55" />
    </>
  )
}
function Sync() {
  return (
    <>
      <circle cx="80" cy="51" r="38" opacity=".1" />
      <Stars />
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 80 51)`}>
          <path
            d="M35 53a45 43 0 0 1 70-38"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M106 5l7 18-20-1Z" />
        </g>
      ))}
      {[0, 1, 2].map((layer) => (
        <g key={layer} transform={`translate(80 ${32 + 13 * layer})`}>
          <path d="M-27 0a27 8 0 0 0 54 0v13a27 8 0 0 1-54 0Z" stroke="white" strokeWidth="2" />
          <path d="M5 8Q21 7 26 2v11q-3 6-21 7Z" fill="#223878" opacity=".21" />
          <circle cx="-16" cy="12" r="2.3" fill="white" />
        </g>
      ))}
      <ellipse cx="80" cy="32" rx="27" ry="8" fill="white" stroke="currentColor" strokeWidth="2" />
      <ellipse cx="80" cy="32" rx="21" ry="4.5" opacity=".28" />
    </>
  )
}

// 看板与样式列表共用静态插画，主题色由每张卡片独立继承。
const scenes = {
  ship: <Waves />,
  rocket: <Rocket />,
  plane: <Flight />,
  book: <Books />,
  mountain: <Mountains />,
  bulb: <Bulb />,
  client: <Client />,
  chat: <Chat />,
  ai: <Assistant />,
  chip: <Chip />,
  workflow: <Workflow />,
  sync: <Sync />,
}

// 这六款直接使用原画。其他封面把用户选定的矢量图案叠在同一套场景上。
const dreamCovers = new Set(['ship', 'rocket', 'plane', 'book', 'mountain', 'bulb'])

function LetterFolder() {
  return (
    <g className="letter-folder" display="none" transform="rotate(-10 80 50)" strokeLinejoin="round">
      <path d="M36 75V27q0-6 6-6h22l9 9h43q6 0 6 6v39Z" stroke="white" strokeWidth="1.4" />
      <g transform="rotate(8 80 50)">
        <rect x="49" y="17" width="66" height="55" rx="3" fill="#ffefd1" stroke="#dfa569" />
        <path d="M50 19l32 21 32-21M50 57l22-23m20 0 22 23" fill="#fffaf1" stroke="#e9b784" />
        <circle cx="82" cy="38" r="7" fill="#da5757" stroke="#ffc669" />
        <path d="M82 42q-7-5-3-7 2-1 3 1 1-2 3-1 4 2-3 7Z" fill="#fff3c8" />
      </g>
      <path d="M36 77l5-29h87l-6 29q-1 4-5 4H42q-6 0-6-4Z" stroke="white" strokeWidth="1.7" />
      <path d="M42 49h85l-5 25Q99 49 38 76Z" fill="white" opacity=".28" />
      <path d="M50 57h22m-23 5h15" stroke="#fff5d1" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}

export function Cover({ icon }: { icon: string }) {
  const Glyph = getIcon(icon)
  const illustrated = dreamCovers.has(icon)
  return (
    <svg
      className="cover"
      data-dream-cover={illustrated ? icon : undefined}
      data-dream-icon={illustrated ? undefined : icon}
      viewBox="0 0 160 100"
      fill="currentColor"
      aria-hidden="true"
    >
      {!illustrated && (
        <g className="stamp-print" display="none" transform="rotate(-9 89 52)">
          <rect x="38" y="16" width="102" height="71" fill="var(--pale)" stroke="#d8b393" />
          <circle cx="119" cy="34" r="11" fill="#ffd598" opacity=".65" />
          <path
            d="M42 41q5-8 12-6 8-15 16 0 7-2 9 6zm54 1q4-5 9-4 7-9 12 0 9-2 12 4Z"
            fill="#fff"
            opacity=".86"
          />
          <path d="M39 71q33-27 61-13t39-13v41H39Z" opacity=".17" />
          <path d="M39 76q18 8 60-2t40-6v18H39Z" opacity=".18" />
        </g>
      )}
      <g className="cover-ink">
        {icon === 'folder' && <LetterFolder />}
        {Object.hasOwn(scenes, icon) ? (
          scenes[icon as keyof typeof scenes]
        ) : (
          <>
            <Stars />
            <circle cx="85" cy="54" r="42" opacity=".09" />
            <g className="cover-glyph" transform="rotate(-12 83 54)">
              <Glyph x="56" y="26" size={57} strokeWidth={1.55} fill="white" />
            </g>
          </>
        )}
      </g>
    </svg>
  )
}
