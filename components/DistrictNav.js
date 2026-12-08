'use client';

import { DISTRICTS } from '@/content/districts';

export default function DistrictNav({ section, onSelect }) {
  return (
    <nav id="districtNav" aria-label="Districts">
      <button
        className="btn"
        type="button"
        aria-current={!section}
        onClick={() => onSelect(null)}
      >
        Overview
      </button>
      {DISTRICTS.map((d) => (
        <button
          key={d.id}
          className="btn"
          type="button"
          aria-current={section === d.id}
          onClick={() => onSelect(d.id)}
        >
          {d.label}
        </button>
      ))}
    </nav>
  );
}
