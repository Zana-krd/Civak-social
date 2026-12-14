'use client';
import ErrorScreen from './ErrorScreen';

// Used when even the root layout crashes: it must bring its own <html> and <body>.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ku">
      <body style={{ margin: 0, background: '#0a0a0a' }}>
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
