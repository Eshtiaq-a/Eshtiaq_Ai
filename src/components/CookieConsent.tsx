import { useCallback, useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";

export type ConsentPreferences = {
  essential: true;
  cache: boolean;
  telemetry: boolean;
  updatedAt: string;
};

const CONSENT_STORAGE_KEY = "portfolio_consent_v1";
const OPEN_CONSENT_EVENT = "portfolio:open-consent";

function detectPrivacySignal(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const win = typeof window !== "undefined" ? (window as Window & { doNotTrack?: string }) : null;
  return (
    nav.globalPrivacyControl === true ||
    nav.doNotTrack === "1" ||
    win?.doNotTrack === "1"
  );
}

export function readConsent(): ConsentPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    if (
      parsed.essential !== true ||
      typeof parsed.cache !== "boolean" ||
      typeof parsed.telemetry !== "boolean" ||
      typeof parsed.updatedAt !== "string"
    ) {
      return null;
    }
    return {
      essential: true,
      cache: parsed.cache,
      telemetry: parsed.telemetry,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

function writeConsent(prefs: ConsentPreferences) {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-browsing restrictions
  }
}

export type CookieConsentProps = {
  onNavigateLegal: (page: "privacy" | "terms") => void;
  onConsentChange: (prefs: ConsentPreferences) => void;
};

export function CookieConsent({ onNavigateLegal, onConsentChange }: CookieConsentProps) {
  const prefersReduced = useReducedMotion();
  const titleId = useId();
  const descId = useId();

  const privacySignalActive = detectPrivacySignal();
  const [savedConsent, setSavedConsent] = useState<ConsentPreferences | null>(() => readConsent());
  const [isOpen, setIsOpen] = useState<boolean>(() => readConsent() === null);
  const [showPreferences, setShowPreferences] = useState(false);

  const [cacheEnabled, setCacheEnabled] = useState<boolean>(() => {
    const existing = readConsent();
    if (existing) return existing.cache;
    return !privacySignalActive;
  });

  const [telemetryEnabled, setTelemetryEnabled] = useState<boolean>(() => {
    const existing = readConsent();
    if (existing) return existing.telemetry;
    return !privacySignalActive;
  });

  const commitPreferences = useCallback(
    (cache: boolean, telemetry: boolean) => {
      const next: ConsentPreferences = {
        essential: true,
        cache,
        telemetry,
        updatedAt: new Date().toISOString(),
      };
      writeConsent(next);
      setSavedConsent(next);
      setCacheEnabled(next.cache);
      setTelemetryEnabled(next.telemetry);
      setIsOpen(false);
      setShowPreferences(false);
      onConsentChange(next);
    },
    [onConsentChange]
  );

  useEffect(() => {
    function handleReopen() {
      const latest = readConsent();
      setSavedConsent(latest);
      if (latest) {
        setCacheEnabled(latest.cache);
        setTelemetryEnabled(latest.telemetry);
      } else if (privacySignalActive) {
        setCacheEnabled(false);
        setTelemetryEnabled(false);
      }
      setShowPreferences(true);
      setIsOpen(true);
    }

    window.addEventListener(OPEN_CONSENT_EVENT, handleReopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, handleReopen);
  }, [privacySignalActive]);

  useEffect(() => {
    if (!isOpen || !savedConsent) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setShowPreferences(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, savedConsent]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          className="consent-banner"
          role="region"
          aria-labelledby={titleId}
          aria-describedby={descId}
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.22, ease: "easeOut" }}
        >
          <div className="consent-header">
            <div className="consent-heading-group">
              <ShieldCheck size={16} strokeWidth={1.85} aria-hidden="true" className="consent-icon" />
              <h2 id={titleId} className="consent-title">
                Storage &amp; privacy choices
              </h2>
            </div>

            {savedConsent && (
              <button
                type="button"
                className="consent-close-btn"
                aria-label="Close storage preferences"
                onClick={() => {
                  setIsOpen(false);
                  setShowPreferences(false);
                }}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          <p id={descId} className="consent-copy">
            This site uses no advertising trackers or third-party cookies. Choose whether to enable
            local GitHub caching and in-browser request diagnostics.
          </p>

          {privacySignalActive && (
            <p className="consent-signal-note">
              Global Privacy Control or Do Not Track detected — optional storage defaults to off.
            </p>
          )}

          {showPreferences && (
            <div className="consent-prefs-panel" role="group" aria-label="Optional storage toggles">
              <div className="consent-pref-row">
                <div className="consent-pref-copy">
                  <span className="consent-pref-name">Essential storage</span>
                  <span className="consent-pref-desc">
                    Saves your privacy choice in this browser. Always active.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked="true"
                  aria-label="Essential storage (always active)"
                  disabled
                  className="consent-switch"
                  data-checked="true"
                >
                  <span className="consent-switch-thumb" />
                </button>
              </div>

              <div className="consent-pref-row">
                <div className="consent-pref-copy">
                  <span className="consent-pref-name">Local GitHub cache</span>
                  <span className="consent-pref-desc">
                    Caches public repository metadata locally for 15 minutes to prevent API rate limits.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cacheEnabled}
                  aria-label="Toggle local GitHub cache"
                  className="consent-switch"
                  data-checked={cacheEnabled ? "true" : "false"}
                  onClick={() => setCacheEnabled((prev) => !prev)}
                >
                  <span className="consent-switch-thumb" />
                </button>
              </div>

              <div className="consent-pref-row">
                <div className="consent-pref-copy">
                  <span className="consent-pref-name">In-browser request diagnostics</span>
                  <span className="consent-pref-desc">
                    Records fetch status and timing in memory for the telemetry panel. Never sent externally.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={telemetryEnabled}
                  aria-label="Toggle in-browser request diagnostics"
                  className="consent-switch"
                  data-checked={telemetryEnabled ? "true" : "false"}
                  onClick={() => setTelemetryEnabled((prev) => !prev)}
                >
                  <span className="consent-switch-thumb" />
                </button>
              </div>
            </div>
          )}

          <div className="consent-footer">
            <div className="consent-actions">
              <button
                type="button"
                className="consent-btn consent-btn-secondary"
                onClick={() => commitPreferences(false, false)}
              >
                Accept minimal
              </button>

              {showPreferences ? (
                <button
                  type="button"
                  className="consent-btn consent-btn-primary"
                  onClick={() => commitPreferences(cacheEnabled, telemetryEnabled)}
                >
                  Save choices
                </button>
              ) : (
                <button
                  type="button"
                  className="consent-btn consent-btn-primary"
                  onClick={() => commitPreferences(true, true)}
                >
                  Accept all
                </button>
              )}

              <button
                type="button"
                className="consent-btn consent-btn-ghost"
                aria-expanded={showPreferences}
                onClick={() => setShowPreferences((prev) => !prev)}
              >
                <SlidersHorizontal size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>{showPreferences ? "Hide preferences" : "Preferences"}</span>
              </button>
            </div>

            <div className="consent-legal-links">
              <button
                type="button"
                className="consent-link-btn"
                onClick={() => onNavigateLegal("privacy")}
              >
                Privacy Policy
              </button>
              <span className="consent-link-sep" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                className="consent-link-btn"
                onClick={() => onNavigateLegal("terms")}
              >
                Terms
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export type ConsentTriggerProps = {
  className?: string;
  label?: string;
  onClick?: () => void;
};

export function openConsentPreferences() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_CONSENT_EVENT));
  }
}

export function ConsentTrigger({
  className = "",
  label = "Privacy & storage settings",
  onClick,
}: ConsentTriggerProps) {
  return (
    <button
      type="button"
      className={`consent-trigger-btn ${className}`.trim()}
      onClick={() => {
        openConsentPreferences();
        onClick?.();
      }}
    >
      <ShieldCheck size={14} strokeWidth={1.85} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
