import React from "react";

/**
 * Displays Ideal vs. Noisy Quantum Hardware Comparison:
 * - State Fidelity, Hellinger Fidelity, Purity Tr(rho^2), Circuit Depth, 2Q Gates
 * - Side-by-side probability distribution bars for every basis state
 */
export default function NoiseComparisonPanel({ comparison, simMode, noisePresetLabel }) {
  if (!comparison) return null;

  const { idealProbs, noisyProbs, metrics } = comparison;
  const allStates = Array.from(
    new Set([...Object.keys(idealProbs || {}), ...Object.keys(noisyProbs || {})])
  ).sort();

  const fidelityPct = (metrics.stateFidelity * 100).toFixed(2);
  const hellingerPct = (metrics.hellingerFidelity * 100).toFixed(2);
  const purityPct = (metrics.purity * 100).toFixed(2);

  return (
    <div className="mt-8 animate-fade-in rounded-2xl border border-[var(--color-app-border)] bg-[var(--color-app-card-bg)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-app-border)] pb-4 mb-5">
        <div>
          <h3 className="font-editorial text-base font-bold text-[var(--color-app-text-main)]">
            {simMode === "noisy" ? "Noisy Hardware Simulation" : "Ideal vs. Noisy Hardware Comparison"}
          </h3>
          <p className="text-xs text-[var(--color-app-text-muted)] mt-0.5">
            Profile: <span className="font-mono text-[var(--color-app-text-main)]">{noisePresetLabel}</span>
          </p>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-1 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface-hover)] text-[var(--color-app-text-muted)]">
          Density-Matrix Kraus Simulation
        </span>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        <div className="rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-3.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-app-text-light)]">
            State Fidelity
          </div>
          <div className="text-lg font-bold font-mono tabular-nums mt-1 text-[var(--color-app-success)]">
            {fidelityPct}%
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-3.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-app-text-light)]">
            Hellinger Fidelity
          </div>
          <div className="text-lg font-bold font-mono tabular-nums mt-1 text-[var(--color-app-primary)]">
            {hellingerPct}%
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-3.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-app-text-light)]">
            Purity Tr(ρ²)
          </div>
          <div className="text-lg font-bold font-mono tabular-nums mt-1 text-[var(--color-app-text-main)]">
            {purityPct}%
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-3.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-app-text-light)]">
            Circuit Depth
          </div>
          <div className="text-lg font-bold font-mono tabular-nums mt-1 text-[var(--color-app-text-main)]">
            {metrics.circuitDepth}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-app-border)] bg-[var(--color-app-surface)] p-3.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-app-text-light)]">
            2-Qubit Gates
          </div>
          <div className="text-lg font-bold font-mono tabular-nums mt-1 text-[var(--color-app-warning)]">
            {metrics.twoQubitGates}
          </div>
        </div>
      </div>

      {/* Basis State Probability Comparison */}
      <div>
        <div className="flex items-center justify-between text-xs mb-3">
          <span className="font-mono uppercase tracking-wider text-[var(--color-app-text-muted)]">
            Basis State Probabilities
          </span>
          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span className="flex items-center gap-1.5 text-[var(--color-app-text-main)]">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[var(--color-app-success)]" />
              Ideal
            </span>
            <span className="flex items-center gap-1.5 text-[var(--color-app-text-main)]">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[var(--color-app-primary)]" />
              Noisy
            </span>
          </div>
        </div>

        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1" data-lenis-prevent="true">
          {allStates.map((state) => {
            const pIdeal = (idealProbs[state] || 0) * 100;
            const pNoisy = (noisyProbs[state] || 0) * 100;
            return (
              <div
                key={state}
                className="rounded-lg border border-[var(--color-app-border-light)] bg-[var(--color-app-surface)] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between text-xs font-mono tabular-nums mb-1.5">
                  <span className="font-bold text-[var(--color-app-text-main)]">|{state}⟩</span>
                  <div className="flex items-center gap-4 text-[11px]">
                    <span className="text-[var(--color-app-success)]">
                      Ideal: {pIdeal.toFixed(2)}%
                    </span>
                    <span className="text-[var(--color-app-primary)]">
                      Noisy: {pNoisy.toFixed(2)}%
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-[var(--color-app-surface-alt)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-app-success)] transition-all duration-300"
                      style={{ width: `${Math.min(100, pIdeal)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--color-app-surface-alt)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-app-primary)] transition-all duration-300"
                      style={{ width: `${Math.min(100, pNoisy)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
