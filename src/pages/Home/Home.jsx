import { useNavigate } from "react-router-dom";
import { useAlgorithmContext } from "../../context/AlgorithmContext";
import { APP_NAME, APP_TAGLINE, APP_DESCRIPTION, APP_ORG } from "../../utils/constants";
import { CATEGORIES } from "../../data/algorithms";

export default function Home() {
  const { algorithmList } = useAlgorithmContext();
  const navigate = useNavigate();

  const categoryCount = new Set(algorithmList.map((a) => a.category)).size;

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--color-app-base)] px-6 py-10">
      <div className="mx-auto max-w-5xl">

        {/* Hero Section */}
        <header className="mb-12 relative">
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-4 py-1.5 mb-4">
              <svg className="h-3.5 w-3.5 text-[var(--color-app-primary)]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
              </svg>
              <span className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-app-primary)]">
                {APP_ORG}
              </span>
            </div>

            <h1 className="font-editorial text-4xl font-bold tracking-tight text-[var(--color-app-text-main)] mb-3">
              {APP_NAME}
            </h1>
            <p className="text-xs font-medium text-[var(--color-app-primary)]">
              {APP_TAGLINE}
            </p>
            <p className="mt-3 text-xs text-[var(--color-app-text-light)] leading-relaxed max-w-2xl">
              {APP_DESCRIPTION}
            </p>

            {/* Stats Row */}
            <div className="mt-8 flex gap-4">
              <StatCard label="Algorithms" value={algorithmList.length} icon="⚛" />
              <StatCard label="Categories" value={categoryCount} icon="◈" />
              <StatCard label="Qiskit Powered" value="✓" icon="⟁" />
            </div>
          </div>

          <div className="mt-8 app-gradient-line" />
        </header>

        {/* Quick Actions */}
        <div className="mb-10 flex gap-3">
          <button
            onClick={() => navigate("/algorithm/grover-search")}
            className="rounded-lg bg-[var(--color-app-cta-bg)] px-5 py-2.5 text-xs font-bold text-[var(--color-app-cta-text)] hover:opacity-90 transition-all cursor-pointer"
          >
            Start with Grover's Search →
          </button>
          <button
            onClick={() => navigate("/sandbox")}
            className="rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-5 py-2.5 text-xs font-bold text-[var(--color-app-text-main)] hover:border-[var(--color-app-card-hover-border)] hover:bg-[var(--color-app-surface-hover)] transition-all cursor-pointer"
          >
            Open Sandbox
          </button>
        </div>

        {/* Categories Grid */}
        <section className="space-y-8">
          <h2 className="text-xs font-bold text-[var(--color-app-text-main)]">
            All Algorithms
          </h2>

          {Object.values(CATEGORIES).map((category) => {
            const algos = algorithmList.filter((a) => a.category === category);
            if (algos.length === 0) return null;

            return (
              <div key={category} className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-app-accent)] border-b border-[var(--color-app-border)] pb-2">
                  {category}
                </h3>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {algos.map((algo) => (
                    <AlgoGridCard
                      key={algo.id}
                      algorithm={algo}
                      onClick={() => navigate(`/algorithm/${algo.id}`)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

/* ─── Sub-components ─────────────────────────────── */

function StatCard({ label, value, icon }) {
  return (
    <div className="rounded-lg border border-[var(--color-app-card-border)] bg-[var(--color-app-card-bg)] px-5 py-3 min-w-[120px]">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs">{icon}</span>
        <span className="text-xs font-extrabold tabular-nums text-[var(--color-app-text-main)]">{value}</span>
      </div>
      <span className="text-xs uppercase tracking-wider text-[var(--color-app-text-muted)]">{label}</span>
    </div>
  );
}

function AlgoGridCard({ algorithm, onClick }) {
  return (
    <button
      onClick={onClick}
      className="text-left p-4 rounded-lg border border-[var(--color-app-card-border)] bg-[var(--color-app-card-bg)] app-card-hover block w-full cursor-pointer"
    >
      <h4 className="text-xs font-bold text-[var(--color-app-text-main)]">
        {algorithm.name}
      </h4>
      <p className="mt-1 text-xs text-[var(--color-app-text-muted)] line-clamp-2 leading-relaxed">
        {algorithm.shortDescription}
      </p>

      <div className="mt-3 flex gap-2 font-mono text-xs">
        <span className="bg-[var(--color-app-base)] text-[var(--color-app-primary)] px-2 py-0.5 rounded border border-[var(--color-app-border)]">
          {algorithm.timeComplexity}
        </span>
        <span className="bg-[var(--color-app-base)] text-[var(--color-app-accent-hover)] px-2 py-0.5 rounded border border-[var(--color-app-border)]">
          {algorithm.spaceComplexity}
        </span>
      </div>
    </button>
  );
}
