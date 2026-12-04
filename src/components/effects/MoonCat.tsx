import { useEffect, useRef } from 'react'

const INK = '#0b0b0d'

/** How long one round of the cat's day is, and of its tail's. The paw is licked once a round. */
const ROUND = '15s'
const WAG = '4.6s'

/** The middle line of the tail: as it was drawn, swung out and away, and curled in over the cat's back. */
const TAIL_REST = 'M960,1012 C1090,1016 1215,1030 1245,930 C1262,870 1255,820 1236,794'
const TAIL_OUT = 'M960,1012 C1090,1018 1225,1040 1275,950 C1300,905 1318,860 1322,822'
const TAIL_IN = 'M960,1012 C1090,1014 1205,1022 1228,925 C1240,870 1222,815 1190,800'

/** The near front leg: standing, swung clear of the ground, and folded up with the paw at the mouth. */
const LEG_DOWN = 'M352,560 C340,660 338,800 344,895 C335,925 298,925 300,952 C302,985 370,985 392,945 C400,900 404,840 403,775'
const LEG_CLEAR = 'M354,600 C335,660 300,720 290,770 C275,800 262,830 285,850 C310,872 350,850 362,815 C380,770 400,740 415,715'
const LEG_UP = 'M348,722 C340,662 368,592 394,552 C402,514 420,480 456,478 C502,476 516,520 504,565 C494,612 484,668 480,726'

/** The tongue: in, at the top of a lick, and at the bottom of one. */
const TONGUE_IN = 'M478,447 C476,460 504,466 505,455 Z'
const TONGUE_SHORT = 'M478,447 C474,478 505,486 505,455 Z'
const TONGUE_LONG = 'M478,447 C468,500 508,508 505,455 Z'

/** The head turns about the back of the neck: level, down on the paw, and up at the end of a lick. */
const LEVEL = '0 800 520'
const NOD_DOWN = '-10 800 520'
const NOD_UP = '-4 800 520'

const SOFT = '0.4 0 0.6 1'
const LINEAR = '0 0 1 1'

/** Three licks: the head comes down on the paw at 11.7s and goes up and down three times, to 13.95s. */
const LICK_TIMES = '0.78;0.81;0.83;0.86;0.88;0.91;0.93'
const LICK_SPLINES = Array(6).fill(SOFT).join(';')

/** The head's nod, shared by the head and by the tongue, which lies over the paw and so is drawn apart from it. */
function Nod() {
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      dur={ROUND}
      repeatCount="indefinite"
      calcMode="spline"
      keyTimes={`0;0.74;${LICK_TIMES};0.9667;1`}
      keySplines={`${LINEAR};0.4 0 0.3 1;${LICK_SPLINES};0.4 0 0.3 1;${LINEAR}`}
      values={[LEVEL, LEVEL, NOD_DOWN, NOD_UP, NOD_DOWN, NOD_UP, NOD_DOWN, NOD_UP, NOD_DOWN, LEVEL, LEVEL].join(';')}
    />
  )
}

function Wag() {
  return (
    <animate
      attributeName="d"
      dur={WAG}
      repeatCount="indefinite"
      calcMode="spline"
      keyTimes="0;0.2;0.42;0.62;0.82;1"
      keySplines={`0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;${LINEAR}`}
      values={[TAIL_REST, TAIL_OUT, TAIL_IN, TAIL_OUT, TAIL_REST, TAIL_REST].join(';')}
    />
  )
}

/**
 * The cat on the moon of the white page, drawn here rather than left in the
 * moon's picture so that it can move: the tail swishes twice and rests, over
 * and over, the eye blinks now and then, and once every fifteen seconds the
 * cat lifts a front paw, shuts its eye and licks the paw three times.
 *
 * It is a tracing of the owner's cat, in a space four times the moon
 * picture's pixels from where the cat stood in it (assets-src/scripts/
 * doodles.py takes the drawn cat out of the picture and leaves its shadow),
 * and is laid over the picture by `.moon-cat` (styles/index.css). The moving
 * is all the drawing's own (SMIL), on one clock, so the parts stay in step;
 * it stops while the cat is off the screen. `still` leaves it as it was drawn.
 */
export function MoonCat({ still }: { still: boolean }) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const svg = ref.current
    if (!svg || still || typeof IntersectionObserver === 'undefined') return
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) svg.unpauseAnimations()
      else svg.pauseAnimations()
    })
    seen.observe(svg)
    return () => seen.disconnect()
  }, [still])

  return (
    <svg
      ref={ref}
      className="moon-cat"
      viewBox="0 0 1440 1160"
      fill="none"
      stroke={INK}
      strokeWidth="22"
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
    >
      {/* The ground the lifted paw uncovers: the end of the horizon, and the start of the shadow */}
      <path d="M285,903 L352,917" strokeWidth="27" strokeLinecap="butt" />
      <path d="M302,968 C340,984 390,988 440,990" strokeWidth="24" />

      {/* The tail: one line drawn twice, wide in ink and narrower in white over it */}
      <path d={TAIL_REST} strokeWidth="132">
        {!still && <Wag />}
      </path>
      <path d={TAIL_REST} stroke="#fff" strokeWidth="88">
        {!still && <Wag />}
      </path>

      {/* The body, the front leg that stays down, and the hind foot */}
      <path
        stroke="none"
        fill="#fff"
        d="M372,560 L366,905 C362,935 330,940 330,958 L340,985 L420,978 L470,988 L650,1013 L850,1046 L1000,1048 L1040,980 L1058,966 C1088,900 1082,822 1040,730 C995,630 880,552 830,517 L812,502 Z"
      />
      <path d="M812,502 L830,517 C880,552 995,630 1040,730 C1082,822 1088,900 1058,966 L1040,980" />
      <path d="M367,690 C363,770 364,850 366,905 C362,935 330,940 330,958 C332,982 390,988 430,986" />
      <path d="M543,822 C537,865 524,900 508,932" />
      <path d="M585,842 C576,868 580,898 592,915" />
      <path fill={INK} strokeWidth="8" d="M530,925 L486,984 L556,998 C552,980 574,966 618,958 L590,925 L575,948 L552,940 Z" />

      {/* The head */}
      <g>
        {!still && <Nod />}
        <path
          fill="#fff"
          d="M357,557 C300,520 258,470 248,410 C240,350 262,280 322,235 L350,208 C372,150 410,60 448,38 C475,45 510,130 535,185 C580,180 620,186 662,198 L765,100 C785,78 810,85 820,130 C832,180 838,230 838,272 C862,300 885,360 880,415 C876,460 858,495 830,517"
        />
        <path d="M492,128 L538,204" strokeWidth="30" />
        <path fill={INK} strokeWidth="10" d="M729,207 L768,155 C776,150 780,160 778,200 L773,236 C768,244 760,242 754,234 Z" />
        <path strokeWidth="11" d="M247,348 L193,336 M243,386 L186,388 M246,420 L187,436" />
        <ellipse cx="333" cy="341" rx="16" ry="21" fill={INK} stroke="none" transform="rotate(10 333 341)">
          {/* Two blinks, and shut for as long as the paw is being licked */}
          {!still && (
            <animate
              attributeName="ry"
              dur={ROUND}
              repeatCount="indefinite"
              keyTimes="0;0.2;0.2067;0.2147;0.5;0.5067;0.5147;0.7667;0.78;0.9333;0.9467;1"
              values="21;21;2.5;21;21;2.5;21;21;2.5;2.5;21;21"
            />
          )}
        </ellipse>
        <ellipse cx="495" cy="399" rx="15" ry="13" fill={INK} stroke="none" />
        <path strokeWidth="9" d="M477,443 Q492,446 505,453" />
      </g>

      {/* The leg that lifts: it leaves the ground at 11s, is at the mouth by 11.6s, and is down again by 14.6s */}
      <g>
        {!still && (
          <animateTransform
            attributeName="transform"
            type="translate"
            dur={ROUND}
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes={`0;${LICK_TIMES};1`}
            keySplines={`${LINEAR};${LICK_SPLINES};${LINEAR}`}
            values="0 0;0 0;0 12;0 0;0 12;0 0;0 12;0 0;0 0"
          />
        )}
        <path fill="#fff" d={LEG_DOWN}>
          {!still && (
            <animate
              attributeName="d"
              dur={ROUND}
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;0.7333;0.752;0.773;0.9333;0.953;0.9733;1"
              keySplines={`${LINEAR};0.5 0 1 1;0 0 0.4 1;${LINEAR};0.6 0 1 1;0 0 0.5 1;${LINEAR}`}
              values={[LEG_DOWN, LEG_DOWN, LEG_CLEAR, LEG_UP, LEG_UP, LEG_CLEAR, LEG_DOWN, LEG_DOWN].join(';')}
            />
          )}
        </path>
      </g>

      {/* The tongue, which goes with the head but lies over the paw: long as the head comes down, short as it goes up */}
      {!still && (
        <g>
          <Nod />
          <path fill="#f3a0ab" strokeWidth="7" opacity="0" d={TONGUE_IN}>
            <animate attributeName="opacity" dur={ROUND} repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.778;0.932;1" values="0;1;0;0" />
            <animate
              attributeName="d"
              dur={ROUND}
              repeatCount="indefinite"
              keyTimes={`0;${LICK_TIMES};1`}
              values={[TONGUE_IN, TONGUE_LONG, TONGUE_SHORT, TONGUE_LONG, TONGUE_SHORT, TONGUE_LONG, TONGUE_SHORT, TONGUE_IN, TONGUE_IN].join(';')}
            />
          </path>
        </g>
      )}
    </svg>
  )
}
