import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 760, margin: '24px auto', padding: '0 16px', lineHeight: 1.6 }}>
      <h1>Dead click after Back on a rewritten URL</h1>
      <p>
        A 4-step wizard (A → B → C → D). Each step page guides you through the reproduction and shows a red banner when a
        click does not navigate.
      </p>
      <ul>
        <li>
          <Link href="/pretty/a">Start with rewritten URLs</Link> (<code>/pretty/:step</code> → <code>/real/:step</code>):{' '}
          <b>reproduces the bug</b>
        </li>
        <li>
          <Link href="/real/a">Start with direct URLs</Link> (no rewrite): control, works
        </li>
      </ul>
      <p>On a step page, the checkbox at the bottom turns off the hover prefetch: second control, works.</p>
    </main>
  );
}
