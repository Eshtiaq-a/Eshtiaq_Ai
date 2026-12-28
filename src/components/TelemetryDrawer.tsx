import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Shield, Terminal, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  getRecentLogs,
  subscribeLogs,
  type LogEntry,
} from "../lib/observability/logger";
import {
  getRecentSpans,
  subscribeSpans,
  type SpanRecord,
} from "../lib/observability/tracing";
import {
  getAllCircuitSnapshots,
  subscribeCircuitSnapshots,
  type CircuitBreakerSnapshot,
} from "../lib/resilience/circuitBreaker";
import {
  getAllLoadBalancerHealth,
  type PoolHealthSnapshot,
} from "../lib/resilience/loadBalancer";
import { githubRefreshLimiter } from "../lib/security/rateLimiter";

export type TelemetryDrawerProps = {
  open: boolean;
  onClose: () => void;
  telemetryEnabled: boolean;
};

export function TelemetryDrawer({ open, onClose, telemetryEnabled }: TelemetryDrawerProps) {
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<"health" | "traces" | "logs">("health");
  const [spans, setSpans] = useState<readonly SpanRecord[]>(() => getRecentSpans());
  const [logs, setLogs] = useState<readonly LogEntry[]>(() => getRecentLogs());
  const [circuits, setCircuits] = useState<CircuitBreakerSnapshot[]>(() => getAllCircuitSnapshots());
  const [pools, setPools] = useState<PoolHealthSnapshot[]>(() => getAllLoadBalancerHealth());

  useEffect(() => {
    if (!open) return;
    setSpans(getRecentSpans());
    setLogs(getRecentLogs());
    setCircuits(getAllCircuitSnapshots());
    setPools(getAllLoadBalancerHealth());

    const unsubSpans = subscribeSpans(() => setSpans(getRecentSpans()));
    const unsubLogs = subscribeLogs(() => setLogs(getRecentLogs()));
    const unsubCircuits = subscribeCircuitSnapshots(() => {
      setCircuits(getAllCircuitSnapshots());
      setPools(getAllLoadBalancerHealth());
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unsubSpans();
      unsubLogs();
      unsubCircuits();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const ratePeek = githubRefreshLimiter.peek("portfolio-refresh");

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="telemetry-backdrop"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="System health and request telemetry"
            className="telemetry-drawer"
            initial={reduceMotion ? false : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { x: 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="telemetry-header">
              <div className="telemetry-title-group">
                <Activity size={18} aria-hidden="true" />
                <div>
                  <h2 className="telemetry-title">System diagnostics</h2>
                  <p className="telemetry-subtitle mono">
                    Local browser observability · zero external tracking
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="telemetry-close-btn"
                onClick={onClose}
                aria-label="Close system diagnostics"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="telemetry-tabs" role="tablist" aria-label="Diagnostics view">
              {(["health", "traces", "logs"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className="telemetry-tab"
                  data-active={tab === key}
                  onClick={() => setTab(key)}
                >
                  {key === "health"
                    ? "Circuit & pool"
                    : key === "traces"
                      ? `OTel traces (${spans.length})`
                      : `Structured logs (${logs.length})`}
                </button>
              ))}
            </div>

            <div className="telemetry-body">
              {tab === "health" ? (
                <div className="telemetry-stack">
                  <div className="telemetry-card">
                    <div className="telemetry-card-head">
                      <span className="telemetry-label">Rate limiter · GitHub sync</span>
                      <span className="telemetry-pill mono">
                        {ratePeek.remaining}/{ratePeek.limit} remaining
                      </span>
                    </div>
                    <p className="telemetry-note">
                      Sliding-window guard protects manual sync calls and admin submissions against rapid bursts.
                    </p>
                  </div>

                  <div className="telemetry-card">
                    <div className="telemetry-card-head">
                      <span className="telemetry-label">Security posture</span>
                      <span className="telemetry-pill telemetry-pill-ok mono">
                        <Shield size={12} aria-hidden="true" /> Enforced
                      </span>
                    </div>
                    <ul className="telemetry-kv-list">
                      <li>SQLi &amp; PostgREST input guard: Active</li>
                      <li>Telemetry capture: {telemetryEnabled ? "Enabled (local only)" : "Minimal (essential only)"}</li>
                      <li>Third-party trackers: None</li>
                    </ul>
                  </div>

                  {pools.map((pool) => (
                    <div className="telemetry-card" key={pool.poolName}>
                      <div className="telemetry-card-head">
                        <span className="telemetry-label">Load balancer · {pool.poolName}</span>
                        <span className="telemetry-pill mono">{pool.strategy}</span>
                      </div>
                      <div className="telemetry-nodes">
                        {pool.nodes.map((node) => (
                          <div className="telemetry-node-row" key={node.id}>
                            <span className="telemetry-node-name">
                              {node.healthy ? (
                                <CheckCircle2 size={14} className="telemetry-ok-icon" aria-hidden="true" />
                              ) : (
                                <AlertTriangle size={14} className="telemetry-warn-icon" aria-hidden="true" />
                              )}
                              {node.label}
                            </span>
                            <span className="telemetry-node-meta mono">
                              {node.circuit.state} · {Math.round(node.avgLatencyMs)}ms · {node.requests} req
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {circuits.length > 0 ? (
                    <div className="telemetry-card">
                      <div className="telemetry-card-head">
                        <span className="telemetry-label">Circuit breakers</span>
                        <span className="telemetry-pill mono">{circuits.length} active</span>
                      </div>
                      <div className="telemetry-nodes">
                        {circuits.map((cb) => (
                          <div className="telemetry-node-row" key={cb.name}>
                            <span className="telemetry-node-name">{cb.name}</span>
                            <span className="telemetry-node-meta mono">
                              {cb.state} · {cb.successCount} ok / {cb.failureCount} fail
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {tab === "traces" ? (
                <div className="telemetry-stack">
                  {spans.length === 0 ? (
                    <p className="telemetry-empty">No OpenTelemetry spans recorded yet.</p>
                  ) : (
                    [...spans].reverse().slice(0, 20).map((span) => (
                      <div className="telemetry-trace-row" key={span.spanId}>
                        <div className="telemetry-trace-top">
                          <span className="telemetry-trace-name">{span.name}</span>
                          <span
                            className={`telemetry-pill mono ${
                              span.status === "ERROR" ? "telemetry-pill-warn" : "telemetry-pill-ok"
                            }`}
                          >
                            {span.status} · {span.durationMs.toFixed(1)}ms
                          </span>
                        </div>
                        <div className="telemetry-trace-id mono">
                          trace={span.traceId.slice(0, 16)}… · span={span.spanId}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : null}

              {tab === "logs" ? (
                <div className="telemetry-stack">
                  {logs.length === 0 ? (
                    <p className="telemetry-empty">No structured log records captured yet.</p>
                  ) : (
                    [...logs].reverse().slice(0, 25).map((entry, idx) => (
                      <div className="telemetry-log-row mono" key={`${entry.timestamp}-${idx}`}>
                        <div className="telemetry-log-top">
                          <span className={`telemetry-log-level telemetry-level-${entry.level}`}>
                            <Terminal size={11} aria-hidden="true" /> {entry.level}
                          </span>
                          <span className="telemetry-log-event">{entry.event}</span>
                        </div>
                        <div className="telemetry-log-meta">
                          {entry.timestamp.slice(11, 23)}
                          {entry.durationMs !== undefined ? ` · ${entry.durationMs.toFixed(1)}ms` : ""}
                          {entry.traceId ? ` · trace=${entry.traceId.slice(0, 12)}` : ""}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
