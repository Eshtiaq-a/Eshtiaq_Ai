import { logger } from "../observability/logger";
import { withSpan, type ParentTraceContext } from "../observability/tracing";
import {
  CircuitBreaker,
  CircuitOpenError,
  type CircuitBreakerSnapshot,
} from "./circuitBreaker";

export type LoadBalancingStrategy = "priority-failover" | "weighted-round-robin";

export interface UpstreamExecutionContext {
  traceparent: string;
  signal?: AbortSignal;
}

export interface UpstreamNodeConfig<T> {
  id: string;
  label: string;
  weight?: number;
  circuitBreaker?: CircuitBreaker;
  execute: (ctx: UpstreamExecutionContext) => Promise<T>;
  healthCheck?: (ctx: UpstreamExecutionContext) => Promise<boolean>;
}

export interface UpstreamNodeMetrics {
  id: string;
  label: string;
  weight: number;
  healthy: boolean;
  avgLatencyMs: number;
  requests: number;
  failures: number;
  lastUsedAt: string | null;
  circuit: CircuitBreakerSnapshot;
}

export interface UpstreamNode<T> {
  readonly id: string;
  readonly label: string;
  readonly weight: number;
  readonly circuitBreaker: CircuitBreaker;
  readonly execute: (ctx: UpstreamExecutionContext) => Promise<T>;
  readonly healthCheck?: (ctx: UpstreamExecutionContext) => Promise<boolean>;
  healthy: boolean;
  avgLatencyMs: number;
  requests: number;
  failures: number;
  lastUsedAt: string | null;
}

export interface PoolHealthSnapshot {
  poolName: string;
  strategy: LoadBalancingStrategy;
  healthyNodes: number;
  totalNodes: number;
  status: "healthy" | "degraded" | "unavailable";
  nodes: UpstreamNodeMetrics[];
}

export interface LoadBalancerOptions<T> {
  name: string;
  strategy?: LoadBalancingStrategy;
  nodes: UpstreamNodeConfig<T>[];
}

export interface LoadBalancerExecuteOptions {
  signal?: AbortSignal;
  parentContext?: ParentTraceContext | string;
}

export interface LoadBalancerExecutionMeta<T> {
  data: T;
  nodeId: string;
  nodeLabel: string;
  attempts: number;
  durationMs: number;
  traceId: string;
}

export class AllUpstreamsUnavailableError extends Error {
  public readonly poolName: string;
  public readonly attempts: Array<{ nodeId: string; error: string }>;

  constructor(poolName: string, attempts: Array<{ nodeId: string; error: string }>) {
    super(
      `All upstreams in pool "${poolName}" failed (${attempts.length} attempt${
        attempts.length === 1 ? "" : "s"
      }).`
    );
    this.name = "AllUpstreamsUnavailableError";
    this.poolName = poolName;
    this.attempts = attempts;
  }
}

interface InternalNode<T> extends UpstreamNode<T> {
  totalLatencyMs: number;
  currentWeight: number;
  lastHealthCheckOk: boolean;
}

const poolRegistry = new Map<string, { getPoolHealth: () => PoolHealthSnapshot }>();

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

export class LoadBalancer<T> {
  public readonly name: string;
  public readonly strategy: LoadBalancingStrategy;
  private readonly nodes: InternalNode<T>[];

  constructor(options: LoadBalancerOptions<T>) {
    if (!options.nodes.length) {
      throw new Error(`LoadBalancer "${options.name}" requires at least one upstream node.`);
    }
    this.name = options.name;
    this.strategy = options.strategy ?? "priority-failover";
    this.nodes = options.nodes.map((cfg) => {
      const weight = Math.max(1, Math.floor(cfg.weight ?? 1));
      const circuitBreaker =
        cfg.circuitBreaker ??
        new CircuitBreaker({
          name: `${options.name}:${cfg.id}`,
          failureThreshold: 3,
          resetTimeoutMs: 30_000,
          halfOpenMaxAttempts: 1,
        });

      return {
        id: cfg.id,
        label: cfg.label,
        weight,
        circuitBreaker,
        execute: cfg.execute,
        healthCheck: cfg.healthCheck,
        healthy: circuitBreaker.getState() !== "OPEN",
        avgLatencyMs: 0,
        requests: 0,
        failures: 0,
        lastUsedAt: null,
        totalLatencyMs: 0,
        currentWeight: 0,
        lastHealthCheckOk: true,
      };
    });

    poolRegistry.set(this.name, this);
  }

  private refreshNodeHealth(node: InternalNode<T>): boolean {
    const circuitState = node.circuitBreaker.getState();
    node.healthy = circuitState !== "OPEN" && node.lastHealthCheckOk;
    return node.healthy;
  }

  private pickWeightedOrder(candidates: InternalNode<T>[]): InternalNode<T>[] {
    if (candidates.length <= 1) return [...candidates];

    // Smooth weighted round-robin selection for the primary node, followed by remaining candidates by weight
    const totalWeight = candidates.reduce((sum, node) => sum + node.weight, 0);
    let selected: InternalNode<T> = candidates[0];

    for (const node of candidates) {
      node.currentWeight += node.weight;
      if (node.currentWeight > selected.currentWeight) {
        selected = node;
      }
    }
    selected.currentWeight -= totalWeight;

    const rest = candidates
      .filter((node) => node.id !== selected.id)
      .sort((a, b) => b.weight - a.weight);

    return [selected, ...rest];
  }

  private orderCandidates(): InternalNode<T>[] {
    const healthy: InternalNode<T>[] = [];
    const degraded: InternalNode<T>[] = [];

    for (const node of this.nodes) {
      if (this.refreshNodeHealth(node)) {
        healthy.push(node);
      } else {
        degraded.push(node);
      }
    }

    if (this.strategy === "weighted-round-robin") {
      return [...this.pickWeightedOrder(healthy), ...degraded];
    }

    return [...healthy, ...degraded];
  }

  public async executeWithMeta(
    options?: LoadBalancerExecuteOptions
  ): Promise<LoadBalancerExecutionMeta<T>> {
    const startClock = nowMs();

    return withSpan(
      `load_balancer.${this.name}`,
      async (poolSpan) => {
        const orderedNodes = this.orderCandidates();
        const attemptErrors: Array<{ nodeId: string; error: string }> = [];
        let attempts = 0;

        for (const node of orderedNodes) {
          if (options?.signal?.aborted) {
            throw new DOMException("Request aborted", "AbortError");
          }

          if (!node.circuitBreaker.isAvailable()) {
            const snapshot = node.circuitBreaker.getSnapshot();
            attemptErrors.push({
              nodeId: node.id,
              error: `Circuit OPEN (next attempt: ${snapshot.nextAttemptAt ?? "unknown"})`,
            });
            logger.debug("load_balancer.node_skipped_open_circuit", {
              traceId: poolSpan.traceId,
              spanId: poolSpan.spanId,
              context: {
                pool: this.name,
                nodeId: node.id,
                circuitState: snapshot.state,
              },
            });
            continue;
          }

          attempts += 1;
          const nodeStart = nowMs();

          try {
            const value = await withSpan(
              `upstream.${this.name}.${node.id}`,
              async (nodeSpan) =>
                node.circuitBreaker.execute(() =>
                  node.execute({
                    traceparent: nodeSpan.traceparent,
                    signal: options?.signal,
                  })
                ),
              {
                "lb.pool": this.name,
                "lb.strategy": this.strategy,
                "upstream.id": node.id,
                "upstream.label": node.label,
              },
              {
                traceId: poolSpan.traceId,
                spanId: poolSpan.spanId,
              }
            );

            const latencyMs = Math.max(0, nowMs() - nodeStart);
            node.requests += 1;
            node.totalLatencyMs += latencyMs;
            node.avgLatencyMs = Math.round((node.totalLatencyMs / node.requests) * 100) / 100;
            node.lastUsedAt = new Date().toISOString();
            node.lastHealthCheckOk = true;
            this.refreshNodeHealth(node);

            poolSpan.setAttribute("upstream.selected", node.id);
            poolSpan.setAttribute("lb.attempts", attempts);

            return {
              data: value,
              nodeId: node.id,
              nodeLabel: node.label,
              attempts,
              durationMs: Math.round((nowMs() - startClock) * 100) / 100,
              traceId: poolSpan.traceId,
            };
          } catch (err) {
            if (options?.signal?.aborted || (err as { name?: string } | null)?.name === "AbortError") {
              throw err;
            }
            const latencyMs = Math.max(0, nowMs() - nodeStart);
            node.requests += 1;
            node.failures += 1;
            node.totalLatencyMs += latencyMs;
            node.avgLatencyMs = Math.round((node.totalLatencyMs / node.requests) * 100) / 100;
            node.lastUsedAt = new Date().toISOString();
            this.refreshNodeHealth(node);

            const errorMessage = err instanceof Error ? err.message : String(err);
            attemptErrors.push({ nodeId: node.id, error: errorMessage });

            logger.warn("load_balancer.upstream_failover", {
              traceId: poolSpan.traceId,
              spanId: poolSpan.spanId,
              durationMs: latencyMs,
              context: {
                pool: this.name,
                failedNodeId: node.id,
                isCircuitOpen: err instanceof CircuitOpenError,
                error: errorMessage,
                attempt: attempts,
              },
            });
          }
        }

        throw new AllUpstreamsUnavailableError(this.name, attemptErrors);
      },
      {
        "lb.pool": this.name,
        "lb.strategy": this.strategy,
        "lb.node_count": this.nodes.length,
      },
      options?.parentContext
    );
  }

  public async execute(options?: LoadBalancerExecuteOptions): Promise<T> {
    const result = await this.executeWithMeta(options);
    return result.data;
  }

  public async runHealthChecks(signal?: AbortSignal): Promise<PoolHealthSnapshot> {
    await withSpan(`load_balancer.health_check.${this.name}`, async (span) => {
      await Promise.all(
        this.nodes.map(async (node) => {
          if (!node.healthCheck) {
            this.refreshNodeHealth(node);
            return;
          }
          try {
            const ok = await node.healthCheck({
              traceparent: span.traceparent,
              signal,
            });
            node.lastHealthCheckOk = Boolean(ok);
          } catch {
            node.lastHealthCheckOk = false;
          }
          this.refreshNodeHealth(node);
        })
      );
    });
    return this.getPoolHealth();
  }

  public getNodes(): readonly UpstreamNode<T>[] {
    for (const node of this.nodes) {
      this.refreshNodeHealth(node);
    }
    return this.nodes;
  }

  public getPoolHealth(): PoolHealthSnapshot {
    const metrics: UpstreamNodeMetrics[] = this.nodes.map((node) => {
      const healthy = this.refreshNodeHealth(node);
      return {
        id: node.id,
        label: node.label,
        weight: node.weight,
        healthy,
        avgLatencyMs: node.avgLatencyMs,
        requests: node.requests,
        failures: node.failures,
        lastUsedAt: node.lastUsedAt,
        circuit: node.circuitBreaker.getSnapshot(),
      };
    });

    const healthyNodes = metrics.filter((m) => m.healthy).length;
    const status: PoolHealthSnapshot["status"] =
      healthyNodes === metrics.length
        ? "healthy"
        : healthyNodes > 0
          ? "degraded"
          : "unavailable";

    return {
      poolName: this.name,
      strategy: this.strategy,
      healthyNodes,
      totalNodes: metrics.length,
      status,
      nodes: metrics,
    };
  }
}

export function getAllLoadBalancerHealth(): PoolHealthSnapshot[] {
  return Array.from(poolRegistry.values()).map((pool) => pool.getPoolHealth());
}
