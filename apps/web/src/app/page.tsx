'use client';

import { useEffect, useState } from 'react';

type HealthStatus = 'checking' | 'connected' | 'disconnected';

export default function HomePage() {
  const [health, setHealth] = useState<HealthStatus>('checking');

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';

    async function checkHealth() {
      try {
        const res = await fetch(`${apiUrl}/api/health`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setHealth(data.status === 'ok' ? 'connected' : 'disconnected');
        } else {
          setHealth('disconnected');
        }
      } catch {
        setHealth('disconnected');
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 30_000);
    return () => clearInterval(interval);
  }, []);

  const healthLabel: Record<HealthStatus, string> = {
    checking: 'Checking…',
    connected: 'API Connected',
    disconnected: 'API Disconnected',
  };

  return (
    <main className="page">
      <div className="brand">
        <h1 className="brand-title">SereneXus OS</h1>
        <span className="pill pill--accent">pre-alpha</span>
      </div>

      <hr className="divider" />

      <p className="tagline">
        Open-source virtual tabletop platform
      </p>

      <span className="version">v0.0.0</span>

      <div className={`health health--${health}`}>
        <span className="health-dot" />
        {healthLabel[health]}
      </div>
    </main>
  );
}
