import React, { useEffect, useState } from "react";

const MESSAGE =
  "We're migrating to a new server. Your library and data are safe, and the site will be back online shortly.";

export default function Maintenance() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = requestAnimationFrame(() => setVisible(true));

    const prevTitle = document.title;
    document.title = "Maintenance · AniPulse";

    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);

    return () => {
      cancelAnimationFrame(t);
      document.title = prevTitle;
      if (meta.parentNode) meta.parentNode.removeChild(meta);
    };
  }, []);

  return (
    <div
      className={`mt-root${visible ? " mt-visible" : ""}`}
      role="alert"
      aria-live="polite"
      aria-label="AniPulse is under maintenance"
    >
      <main className="mt-content">
        <img src="/icon/Anipulse.png" alt="AniPulse" className="mt-logo" />

        <div className="mt-badge">
          <span>Maintenance</span>
        </div>

        <h1 className="mt-title">Temporarily offline</h1>

        <p className="mt-message">{MESSAGE}</p>

        <div className="mt-status">
          <div>
            <div className="mt-status-label">Current status</div>
            <div className="mt-status-value">
              <span className="mt-dot" aria-hidden="true" />
              Server migration in progress
            </div>
          </div>
        </div>

        <button
          type="button"
          className="mt-btn"
          onClick={() => window.location.reload()}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-3-6.7" />
            <path d="M21 3v6h-6" />
          </svg>
          Refresh page
        </button>

        <p className="mt-footer">AniPulse · Your anime library, organized</p>
      </main>

      <style>{`
        .mt-root {
          position: fixed;
          inset: 0;
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--bg-page);
          color: var(--text-primary);
          font-family: var(--font-sans);
          padding: var(--sp-6);
          opacity: 0;
          transition: opacity 300ms var(--ease-standard);
        }
        .mt-root.mt-visible { opacity: 1; }

        .mt-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          width: 100%;
          max-width: 420px;
        }

        .mt-logo {
          width: clamp(88px, 20vw, 112px);
          height: clamp(88px, 20vw, 112px);
          object-fit: contain;
          display: block;
          margin-bottom: var(--sp-5);
        }

        .mt-badge {
          display: inline-flex;
          align-items: center;
          padding: 5px 12px;
          border-radius: var(--r-pill);
          background: var(--brand-yellow-soft);
          border: 1px solid var(--brand-yellow-border);
          font-size: var(--fs-12);
          font-weight: var(--fw-semibold);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--brand-yellow);
          margin-bottom: var(--sp-5);
        }

        .mt-title {
          font-size: clamp(1.375rem, 4vw, var(--fs-28));
          font-weight: var(--fw-bold);
          line-height: var(--lh-tight);
          letter-spacing: -0.02em;
          color: var(--text-primary);
          margin: 0 0 var(--sp-3);
        }

        .mt-message {
          font-size: var(--fs-15);
          font-weight: var(--fw-regular);
          line-height: var(--lh-normal);
          color: var(--text-secondary);
          margin: 0 0 var(--sp-6);
          max-width: 380px;
        }

        .mt-status {
          width: 100%;
          padding: var(--sp-4) var(--sp-5);
          border-radius: var(--r-md);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          text-align: left;
          margin-bottom: var(--sp-5);
        }

        .mt-status-label {
          font-size: var(--fs-12);
          font-weight: var(--fw-semibold);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin-bottom: var(--sp-2);
        }

        .mt-status-value {
          display: flex;
          align-items: center;
          gap: var(--sp-2);
          font-size: var(--fs-14);
          font-weight: var(--fw-medium);
          color: var(--text-primary);
        }

        .mt-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--brand-yellow);
          flex-shrink: 0;
          animation: mtPulse 1.8s var(--ease-standard) infinite;
        }

        .mt-btn {
          display: inline-flex;
          align-items: center;
          gap: var(--sp-2);
          padding: var(--sp-3) var(--sp-5);
          border-radius: var(--r-pill);
          background: var(--brand-yellow);
          color: var(--text-inverse);
          border: none;
          font-family: inherit;
          font-size: var(--fs-14);
          font-weight: var(--fw-semibold);
          line-height: 1;
          cursor: pointer;
          transition: background-color var(--dur-fast) var(--ease-standard);
        }
        .mt-btn:hover { background: var(--brand-yellow-hover); }
        .mt-btn:active { background: var(--brand-yellow-deep); }
        .mt-btn:focus-visible {
          outline: 2px solid var(--brand-yellow);
          outline-offset: 3px;
        }

        .mt-footer {
          font-size: var(--fs-12);
          color: var(--text-disabled);
          margin: var(--sp-6) 0 0;
        }

        @keyframes mtPulse {
          0%, 100% { opacity: 1; }
          50%      { opacity: 0.4; }
        }

        @media (max-width: 480px) {
          .mt-btn {
            width: 100%;
            justify-content: center;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation: none !important;
            transition: none !important;
          }
          .mt-root { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
