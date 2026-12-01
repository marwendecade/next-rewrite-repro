'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const ORDER = ['a', 'b', 'c', 'd'];
// Option each step asks for in the guide (any option reproduces; these make the URLs predictable).
const GUIDE_OPTION: Record<string, string> = { a: '1', b: '1', c: '2' };
const REACHED_END_KEY = 'repro:reached-d';
const NO_PREFETCH_KEY = 'repro:no-prefetch';

type Win = Window & { __noPrefetch?: boolean };

function readSession(key: string) {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSession(key: string, value: boolean) {
  try {
    if (value) sessionStorage.setItem(key, '1');
    else sessionStorage.removeItem(key);
  } catch {
    // ignore (private mode)
  }
}

export default function Steps({ step }: { step: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const base = pathname.startsWith('/pretty') ? '/pretty' : '/real';
  const index = ORDER.indexOf(step);
  const next = ORDER[index + 1];

  const [selected, setSelected] = useState<string | null>(null);
  const [currentUrl, setCurrentUrl] = useState('');
  const [reachedEnd, setReachedEnd] = useState(false);
  const [noPrefetch, setNoPrefetch] = useState(false);
  const [deadClick, setDeadClick] = useState<string | null>(null);
  const deadClickTimer = useRef<number | undefined>(undefined);

  // Client-only state (URL, session flags), read after mount to keep hydration stable.
  useEffect(() => {
    setSelected(new URLSearchParams(window.location.search).get(step));
    setCurrentUrl(window.location.pathname + window.location.search);
    if (step === 'd') writeSession(REACHED_END_KEY, true);
    setReachedEnd(readSession(REACHED_END_KEY));
    const off = readSession(NO_PREFETCH_KEY);
    (window as Win).__noPrefetch = off || (window as Win).__noPrefetch === true;
    setNoPrefetch((window as Win).__noPrefetch === true);
    return () => window.clearTimeout(deadClickTimer.current);
  }, [step]);

  // Option change: write the choice to the query string with a native replaceState,
  // the way a form-sync hook would (no navigation).
  function choose(value: string) {
    const params = new URLSearchParams(window.location.search);
    params.set(step, value);
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
    setSelected(value);
    setCurrentUrl(window.location.pathname + window.location.search);
  }

  const nextUrl = () => `${base}/${next}${window.location.search}`;

  function onContinue() {
    const target = nextUrl();
    setDeadClick(null);
    router.push(target);
    // If the URL has not changed shortly after, the navigation was swallowed: that is the bug.
    window.clearTimeout(deadClickTimer.current);
    deadClickTimer.current = window.setTimeout(() => {
      if (window.location.pathname + window.location.search !== target) setDeadClick(target);
    }, 3000);
  }

  function togglePrefetch(off: boolean) {
    (window as Win).__noPrefetch = off;
    writeSession(NO_PREFETCH_KEY, off);
    setNoPrefetch(off);
  }

  // Sidebar: a fully prefetched "edit this step" link for every completed step,
  // carrying the current query string (like a multi-step wizard's progress panel).
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const done = ORDER.slice(0, index);

  // Which guide item is the current one.
  let active: number;
  if (!reachedEnd) active = index; // 0: on A, 1: on B, 2: on C, 3: on D
  else if (step === 'd' || step === 'c') active = 3; // going back
  else if (step === 'b') active = 4; // the click that fails
  else active = 3;

  const guide = [
    <>On <b>Step A</b>: click <b>option 1</b>, then <b>Continue → Step B</b></>,
    <>On <b>Step B</b>: click <b>option 1</b>, then <b>Continue → Step C</b></>,
    <>On <b>Step C</b>: click <b>option 2</b>, then <b>Continue → Step D</b></>,
    <>On <b>Step D</b>: press the <b>browser Back button twice</b> (to get back to Step B)</>,
    <>Back on <b>Step B</b>: click <b>Continue → Step C</b>. With rewritten URLs nothing happens: the bug</>,
  ];

  const expectedOption = GUIDE_OPTION[step];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
        {ORDER.map((s, i) => (
          <span
            key={s}
            style={{
              padding: '2px 10px',
              borderRadius: 12,
              background: i === index ? '#1d4ed8' : i < index ? '#bfdbfe' : '#e5e7eb',
              color: i === index ? 'white' : '#111827',
              fontWeight: i === index ? 700 : 400,
            }}
          >
            {s.toUpperCase()}
          </span>
        ))}
        <code style={{ marginLeft: 12, color: '#374151' }}>{currentUrl}</code>
      </div>

      <section style={{ border: '1px solid #d1d5db', borderRadius: 8, padding: 12, background: '#f9fafb' }}>
        <strong>Reproduction steps</strong>
        <ol style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.7 }}>
          {guide.map((item, i) => (
            <li
              key={i}
              style={{
                color: i < active ? '#6b7280' : '#111827',
                textDecoration: i < active ? 'line-through' : 'none',
                background: i === active ? '#fef08a' : 'transparent',
                fontWeight: i === active ? 600 : 400,
              }}
            >
              {i < active ? '✓ ' : i === active ? '→ ' : ''}
              {item}
            </li>
          ))}
        </ol>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#4b5563' }}>
          Pause about a second between actions. <a href={`${base}/a`} onClick={() => writeSession(REACHED_END_KEY, false)}>Start over</a> (full reload).
        </p>
      </section>

      {deadClick && (
        <div role="alert" style={{ border: '2px solid #dc2626', background: '#fee2e2', color: '#991b1b', borderRadius: 8, padding: 12, fontWeight: 600 }}>
          Bug reproduced: router.push(&quot;{deadClick}&quot;) did not navigate (still on {currentUrl}). No request was sent.
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span>Choose an option{expectedOption ? ` (guide: option ${expectedOption})` : ''}:</span>
        {['1', '2'].map((v) => (
          <button
            key={v}
            id={`opt-${v}`}
            onClick={() => choose(v)}
            aria-pressed={selected === v}
            style={{
              padding: '6px 14px',
              borderRadius: 6,
              border: selected === v ? '2px solid #1d4ed8' : '1px solid #9ca3af',
              background: selected === v ? '#dbeafe' : 'white',
              fontWeight: selected === v ? 700 : 400,
            }}
          >
            {selected === v ? '✓ ' : ''}option {v}
          </button>
        ))}
      </div>

      {next ? (
        <div>
          <button
            id="continue"
            // Warm up the next step on hover, then navigate on click.
            onMouseEnter={() => {
              if (!(window as Win).__noPrefetch) router.prefetch(nextUrl());
            }}
            onClick={onContinue}
            style={{ padding: '10px 20px', fontSize: 16, fontWeight: 700, borderRadius: 6, border: 'none', background: '#1d4ed8', color: 'white' }}
          >
            Continue → Step {next.toUpperCase()}
          </button>
        </div>
      ) : (
        <p style={{ fontWeight: 600 }}>Last step. Now press the browser Back button twice.</p>
      )}

      <nav style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, display: 'flex', gap: 12, fontSize: 14 }}>
        <span>Completed steps:</span>
        {done.length === 0 && <span style={{ color: '#6b7280' }}>none yet</span>}
        {done.map((s) => (
          <Link key={s} prefetch={true} href={`${base}/${s}${search}`} id={`edit-${s}`}>
            Edit step {s.toUpperCase()}
          </Link>
        ))}
      </nav>

      <label style={{ fontSize: 13, color: '#4b5563' }}>
        <input type="checkbox" checked={noPrefetch} onChange={(e) => togglePrefetch(e.target.checked)} /> Control: disable the
        hover prefetch on Continue (the bug should not reproduce)
      </label>
    </div>
  );
}
