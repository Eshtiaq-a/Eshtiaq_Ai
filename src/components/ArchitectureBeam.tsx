import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Cpu,
  Database,
  GitBranch,
  Globe,
  Package,
  Pause,
  Play,
  Server,
  ShoppingBag,
} from "lucide-react";

type PipelineNode = {
  id: string;
  label: string;
  meta: string;
  side: "input" | "output";
  lane: 0 | 1 | 2;
  icon: "github" | "maritime" | "surplus" | "globe" | "cart" | "gateway";
};

const INPUT_NODES: PipelineNode[] = [
  {
    id: "github-repos",
    label: "GitHub Repos",
    meta: "Public API · 15m cache",
    side: "input",
    lane: 0,
    icon: "github",
  },
  {
    id: "maritime-data",
    label: "Maritime CSV / WebGL",
    meta: "22,950+ wreck records",
    side: "input",
    lane: 1,
    icon: "maritime",
  },
  {
    id: "surplus-inventory",
    label: "Surplus Inventory",
    meta: "Near-expiry product feeds",
    side: "input",
    lane: 2,
    icon: "surplus",
  },
];

const OUTPUT_NODES: PipelineNode[] = [
  {
    id: "wreckship-globe",
    label: "Wreckship 3D Globe",
    meta: "wreckship.me",
    side: "output",
    lane: 0,
    icon: "globe",
  },
  {
    id: "clear-cart-live",
    label: "Clear-Cart Live",
    meta: "clearcart.live",
    side: "output",
    lane: 1,
    icon: "cart",
  },
  {
    id: "agent-gateways",
    label: "Agent Gateways",
    meta: "Stripe MPP · API",
    side: "output",
    lane: 2,
    icon: "gateway",
  },
];

// Cubic Bezier paths aligned to the 3-column 960x320 diagram coordinate grid
const INPUT_PATHS: ReadonlyArray<{ id: string; nodeId: string; d: string; delay: number }> = [
  { id: "beam-in-0", nodeId: "github-repos", d: "M 250 56 C 345 56, 350 160, 405 160", delay: 0 },
  { id: "beam-in-1", nodeId: "maritime-data", d: "M 250 160 C 310 160, 345 160, 405 160", delay: 0.7 },
  { id: "beam-in-2", nodeId: "surplus-inventory", d: "M 250 264 C 345 264, 350 160, 405 160", delay: 1.4 },
];

const OUTPUT_PATHS: ReadonlyArray<{ id: string; nodeId: string; d: string; delay: number }> = [
  { id: "beam-out-0", nodeId: "wreckship-globe", d: "M 555 160 C 610 160, 615 56, 710 56", delay: 0.35 },
  { id: "beam-out-1", nodeId: "clear-cart-live", d: "M 555 160 C 615 160, 650 160, 710 160", delay: 1.05 },
  { id: "beam-out-2", nodeId: "agent-gateways", d: "M 555 160 C 610 160, 615 264, 710 264", delay: 1.75 },
];

function NodeIcon({ icon }: { icon: PipelineNode["icon"] }) {
  const props = { size: 16, strokeWidth: 1.75, "aria-hidden": true as const };
  switch (icon) {
    case "github":
      return <GitBranch {...props} />;
    case "maritime":
      return <Database {...props} />;
    case "surplus":
      return <Package {...props} />;
    case "globe":
      return <Globe {...props} />;
    case "cart":
      return <ShoppingBag {...props} />;
    case "gateway":
      return <Server {...props} />;
  }
}

export type ArchitectureBeamProps = {
  className?: string;
};

export function ArchitectureBeam({ className = "" }: ArchitectureBeamProps) {
  const uid = useId();
  const prefersReduced = useReducedMotion();
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  const isPaused = userPaused ?? Boolean(prefersReduced);
  const pulseGradInId = `arch-pulse-in-${uid}`;
  const pulseGradOutId = `arch-pulse-out-${uid}`;

  const activeLabel =
    [...INPUT_NODES, ...OUTPUT_NODES].find((n) => n.id === activeNodeId)?.label ??
    "All pipelines active";

  return (
    <div
      className={`arch-beam ${className}`.trim()}
      data-paused={isPaused ? "true" : "false"}
      role="region"
      aria-label="Engineering architecture pipeline"
    >
      <div className="arch-beam-toolbar">
        <div className="arch-beam-telemetry" aria-live="polite">
          <span className="arch-beam-dot" aria-hidden="true" />
          <span className="arch-beam-status-text">
            {isPaused ? "Signal paused" : "Signal active"} · {activeLabel}
          </span>
        </div>

        <button
          type="button"
          className="beam-pause-btn"
          aria-pressed={isPaused}
          aria-label={isPaused ? "Play animation" : "Pause animation"}
          title={isPaused ? "Play beam animation" : "Pause beam animation"}
          onClick={() => setUserPaused(!isPaused)}
        >
          {isPaused ? (
            <Play size={14} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Pause size={14} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="arch-beam-stage">
        <svg
          className="arch-beam-svg"
          viewBox="0 0 960 320"
          preserveAspectRatio="none"
          role="img"
          aria-label="Architecture diagram showing data flowing from GitHub Repos, Maritime CSV / WebGL, and Surplus Inventory into the AI & Data Engine core and out to Wreckship 3D Globe, Clear-Cart Live, and Agent Gateways"
        >
          <defs>
            <linearGradient id={pulseGradInId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--green, #3dd68c)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--green, #3dd68c)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--green, #3dd68c)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={pulseGradOutId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--green, #3dd68c)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--green, #3dd68c)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--green, #3dd68c)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {INPUT_PATHS.map((beam) => {
            const isHighlighted = activeNodeId === null || activeNodeId === beam.nodeId;
            return (
              <g
                key={beam.id}
                className="arch-beam-path-group"
                data-highlighted={isHighlighted ? "true" : "false"}
              >
                <path
                  d={beam.d}
                  className="arch-beam-track"
                  fill="none"
                  stroke="var(--border, #1c2620)"
                  strokeWidth={isHighlighted && activeNodeId ? 2 : 1.5}
                />
                <motion.path
                  d={beam.d}
                  className="arch-beam-pulse"
                  fill="none"
                  stroke={`url(#${pulseGradInId})`}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  initial={{ pathLength: 0.24, pathOffset: 0, opacity: isHighlighted ? 0.9 : 0.2 }}
                  animate={
                    isPaused
                      ? { pathLength: 0.24, pathOffset: 0.38, opacity: isHighlighted ? 0.55 : 0.15 }
                      : {
                          pathLength: [0.18, 0.28, 0.18],
                          pathOffset: [0, 1],
                          opacity: isHighlighted ? [0, 0.95, 0] : [0, 0.22, 0],
                        }
                  }
                  transition={
                    isPaused
                      ? { duration: 0 }
                      : {
                          duration: 2.8,
                          delay: beam.delay,
                          repeat: Infinity,
                          ease: "linear",
                        }
                  }
                />
              </g>
            );
          })}

          {OUTPUT_PATHS.map((beam) => {
            const isHighlighted = activeNodeId === null || activeNodeId === beam.nodeId;
            return (
              <g
                key={beam.id}
                className="arch-beam-path-group"
                data-highlighted={isHighlighted ? "true" : "false"}
              >
                <path
                  d={beam.d}
                  className="arch-beam-track"
                  fill="none"
                  stroke="var(--border, #1c2620)"
                  strokeWidth={isHighlighted && activeNodeId ? 2 : 1.5}
                />
                <motion.path
                  d={beam.d}
                  className="arch-beam-pulse"
                  fill="none"
                  stroke={`url(#${pulseGradOutId})`}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  initial={{ pathLength: 0.24, pathOffset: 0, opacity: isHighlighted ? 0.9 : 0.2 }}
                  animate={
                    isPaused
                      ? { pathLength: 0.24, pathOffset: 0.38, opacity: isHighlighted ? 0.55 : 0.15 }
                      : {
                          pathLength: [0.18, 0.28, 0.18],
                          pathOffset: [0, 1],
                          opacity: isHighlighted ? [0, 0.95, 0] : [0, 0.22, 0],
                        }
                  }
                  transition={
                    isPaused
                      ? { duration: 0 }
                      : {
                          duration: 2.8,
                          delay: beam.delay,
                          repeat: Infinity,
                          ease: "linear",
                        }
                  }
                />
              </g>
            );
          })}
        </svg>

        <div className="arch-beam-grid">
          <div className="arch-beam-col arch-beam-col-inputs" aria-label="Pipeline inputs">
            <span className="arch-beam-col-label">Inputs</span>
            {INPUT_NODES.map((node) => {
              const selected = activeNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  className="arch-beam-node"
                  data-side="input"
                  data-active={selected ? "true" : "false"}
                  aria-pressed={selected}
                  onClick={() => setActiveNodeId(selected ? null : node.id)}
                  onMouseEnter={() => setActiveNodeId(node.id)}
                  onMouseLeave={() => setActiveNodeId(null)}
                >
                  <span className="arch-beam-node-icon">
                    <NodeIcon icon={node.icon} />
                  </span>
                  <span className="arch-beam-node-copy">
                    <span className="arch-beam-node-title">{node.label}</span>
                    <span className="arch-beam-node-meta">{node.meta}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="arch-beam-col arch-beam-col-hub" aria-label="Core processing engine">
            <div className="arch-beam-hub" data-active={activeNodeId ? "true" : "false"}>
              <span className="arch-beam-hub-badge">
                <Cpu size={18} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="arch-beam-hub-title">AI &amp; Data Engine</h3>
              <p className="arch-beam-hub-stack">Python · NIM · Gemini · TypeScript</p>
              <dl className="arch-beam-hub-metrics">
                <div className="arch-beam-metric">
                  <dt>Inputs</dt>
                  <dd>3 sources</dd>
                </div>
                <div className="arch-beam-metric">
                  <dt>Outputs</dt>
                  <dd>3 targets</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="arch-beam-col arch-beam-col-outputs" aria-label="Pipeline outputs">
            <span className="arch-beam-col-label">Outputs</span>
            {OUTPUT_NODES.map((node) => {
              const selected = activeNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  className="arch-beam-node"
                  data-side="output"
                  data-active={selected ? "true" : "false"}
                  aria-pressed={selected}
                  onClick={() => setActiveNodeId(selected ? null : node.id)}
                  onMouseEnter={() => setActiveNodeId(node.id)}
                  onMouseLeave={() => setActiveNodeId(null)}
                >
                  <span className="arch-beam-node-icon">
                    <NodeIcon icon={node.icon} />
                  </span>
                  <span className="arch-beam-node-copy">
                    <span className="arch-beam-node-title">{node.label}</span>
                    <span className="arch-beam-node-meta">{node.meta}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
