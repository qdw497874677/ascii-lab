/** A generated demo image so first-time visitors see the tool working immediately. */
export const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1730"/>
      <stop offset="0.34" stop-color="#33305c"/>
      <stop offset="0.58" stop-color="#8a4a63"/>
      <stop offset="0.74" stop-color="#dd6a42"/>
      <stop offset="0.9" stop-color="#ffc07a"/>
      <stop offset="1" stop-color="#ffe1ad"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff8dd"/>
      <stop offset="0.45" stop-color="#ffe9b0"/>
      <stop offset="0.75" stop-color="#ffb066" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffb066" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6b071" stop-opacity="0.85"/>
      <stop offset="0.5" stop-color="#8c5a5f"/>
      <stop offset="1" stop-color="#171226"/>
    </linearGradient>
    <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5b3f60"/>
      <stop offset="1" stop-color="#2a2038"/>
    </linearGradient>
    <linearGradient id="mid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#33243f"/>
      <stop offset="1" stop-color="#171226"/>
    </linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>

  <rect width="1200" height="900" fill="url(#sky)"/>
  <circle cx="760" cy="520" r="260" fill="url(#sun)"/>
  <circle cx="760" cy="520" r="86" fill="#fff3cf"/>

  <path d="M0 585 L120 520 L215 560 L330 470 L430 545 L520 505 L640 585 L760 540 L880 600 L1000 545 L1120 600 L1200 570 L1200 900 L0 900 Z" fill="url(#far)" opacity="0.9"/>
  <path d="M0 650 L90 610 L190 655 L290 590 L390 640 L500 600 L610 660 L720 615 L830 665 L950 620 L1060 670 L1200 630 L1200 900 L0 900 Z" fill="url(#mid)"/>

  <rect y="700" width="1200" height="200" fill="url(#lake)"/>
  <path d="M700 706 h130 M740 724 h90 M660 744 h210 M720 766 h150 M690 790 h120" stroke="#ffe2ae" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
  <path d="M0 872 L1200 838 L1200 900 L0 900 Z" fill="#0e0a18"/>

  <g fill="#120c1c" stroke="none">
    <path d="M214 300 q14 -12 28 0 q-14 6 -28 0Z"/>
    <path d="M258 322 q12 -10 24 0 q-12 5 -24 0Z"/>
    <path d="M300 288 q10 -9 20 0 q-10 5 -20 0Z"/>
    <path d="M330 336 q8 -7 16 0 q-8 4 -16 0Z"/>
    <path d="M176 350 q8 -7 16 0 q-8 4 -16 0Z"/>
  </g>

  <g filter="url(#soft)" opacity="0.5">
    <ellipse cx="300" cy="700" rx="260" ry="26" fill="#ffcf94"/>
    <ellipse cx="860" cy="690" rx="220" ry="20" fill="#ffcf94"/>
  </g>
</svg>`;
