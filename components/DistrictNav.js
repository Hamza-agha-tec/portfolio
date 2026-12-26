'use client';

import { DISTRICTS } from '@/content/districts';
import { PLAN, rect } from '@/lib/city/plan';

const paths = {
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  pause: 'M8 5v14m8-14v14',
  close: 'M5 5l14 14M19 5 5 19',
  exit: 'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  orbit: 'M12 3 2 9l10 6 10-6zM2 14l10 6 10-6',
  mouse: 'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0zM12 6v4',
  camera: 'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  jump: 'M5 12l7-7 7 7m-7-7v15',
  pin: 'M19 10q0 5-7 11-7-6-7-11a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
};
export function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 4 : 1.75}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function CityMap({ small = false, visit }) {
  return (
    <svg className="streetmap" viewBox={small ? '-55 -55 110 110' : '-53 -53 106 106'} aria-hidden="true">
      <path fill="#253242" d="M-55 -55H55V55H-55Z" />
      <path d="M-29 -29H29V29H-29ZM-55 0H33M0 -55V55" fill="none" stroke="#566578" strokeWidth="5" />
      <path d="M33 -55V55H55V-55Z" fill="#12647c" />
      {[-1, 1].map((s) => (
        <g key={s} transform={'scale(1 ' + s + ')'}>
          <path
            d="M-26 18h7v8h-7zM-18 18h7v8h-7zM11 18h7v8h-7zM19 18h7v8h-7zM-51 1h12v12h-12zM-51 15h12v12h-12zM-51 29h12v9h-12z"
            fill="#435468"
          />
          {[-39, -25, -11, 17, 26].map((x) => (
            <rect key={x} x={x - 5} y="39" width="10" height="13" fill="#435468" />
          ))}
          <path d="M5 10h7v3H5zM-12 10h7v3h-7zM11 1h3v6h-3zM-14 1h3v6h-3z" fill="#589883" />
        </g>
      ))}
      <rect x="4" y="-8" width="5.5" height="8" fill="#4ab8d4" rx=".85" />
      <circle cx="-6.66" cy="-4" r="2.35" fill="#919dad" />
      {Object.entries(PLAN).map(([id, lot]) => {
        const { x, z, width, depth } = rect(lot);
        return (
          <g key={id} className={visit ? 'lot' : ''} onClick={visit ? () => visit(id) : undefined}>
            <rect
              x={x - width / 2}
              y={z - depth / 2}
              width={width}
              height={depth}
              fill={id === 'projects' ? '#fff4df' : '#b4c4d9'}
              rx=".65"
            />
            {!small && (
              <text
                x={x}
                y={z + 0.8}
                textAnchor="middle"
                fontSize="2.95"
                fontWeight="700"
                stroke="#1b2c3e"
                strokeWidth="1.15"
                paintOrder="stroke"
                fill="#ffffff"
              >
                {DISTRICTS.find((d) => d.id === id).label}
              </text>
            )}
          </g>
        );
      })}
      {small && (
        <g data-player="">
          <circle r="8" fill="#fc622e" opacity=".18" />
          <path d="M0 -6 4.4 4.1 0 2.5-4.4 4.1Z" fill="#ff5927" stroke="#fffcdf" strokeWidth=".75" />
        </g>
      )}
    </svg>
  );
}

export default function DistrictNav({ visit, overview, toggle }) {
  return (
    <>
      <h2 id="dialog-title">City map</h2>
      <div className="atlas">
        <CityMap visit={visit} />
        <nav aria-label="Visit a building">
          {DISTRICTS.map((d) => (
            <button key={d.id} onClick={() => visit(d.id)}>
              <span>
                {d.place}
                <small>{d.label}</small>
              </span>
              <Icon name="arrow" />
            </button>
          ))}
        </nav>
      </div>
      <button className="btn" onClick={toggle}>
        <Icon name="orbit" />
        {overview ? 'Return to walking' : 'Bird’s-eye view'}
      </button>
    </>
  );
}
