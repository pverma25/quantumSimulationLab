import { useNavigate } from "react-router-dom";
import { useAlgorithmContext } from "../../context/AlgorithmContext";
import { useAuth } from "../../context/AuthContext";
import { useAITutor } from "../../context/AITutorContext";
import { deleteAlgorithm as deleteAlgoAPI, getMyProgress } from "../../services/api";
import { ALGORITHM_SERIES_ORDER } from "../../utils/constants";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";

function ProgressStat({ label, value, total, color }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-xs font-semibold" style={{ color: "var(--color-app-text-muted)" }}>{label}</span>
        <span className="text-xs font-mono font-bold tabular-nums" style={{ color: "var(--color-app-text-main)" }}>{value}/{total}</span>
      </div>
      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-app-surface-hover)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { algorithmList, refreshAlgorithms } = useAlgorithmContext();
  const { isAdmin, user } = useAuth();
  const { openTutor } = useAITutor();
  const navigate = useNavigate();
  const [selectedAlgo, setSelectedAlgo] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [progressSummary, setProgressSummary] = useState(null);


  useEffect(() => {
    getMyProgress()
      .then((data) => setProgressSummary(data.summary))
      .catch(() => {});

  }, []);



  // Sort algorithms by series order
  const sortedAlgorithms = [...algorithmList].sort((a, b) => {
    const idxA = ALGORITHM_SERIES_ORDER.indexOf(a.id);
    const idxB = ALGORITHM_SERIES_ORDER.indexOf(b.id);
    const posA = idxA === -1 ? 999 : idxA;
    const posB = idxB === -1 ? 999 : idxB;
    return posA - posB;
  });

  const handleGoToAlgorithm = () => {
    if (selectedAlgo) navigate(`/algorithm/${selectedAlgo}`);
  };

  const handleDelete = async (algoId, algoName) => {
    if (!window.confirm(`Are you sure you want to delete "${algoName}"?`)) return;
    setDeletingId(algoId);
    try {
      await deleteAlgoAPI(algoId);
      await refreshAlgorithms();
    } catch (err) {
      alert("Failed to delete: " + (err.response?.data?.error || err.message));
    }
    setDeletingId(null);
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-10" style={{ background: "var(--color-app-base)" }} data-lenis-prevent="true">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-10"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 mb-3" style={{ borderColor: "var(--color-app-border)", background: "var(--color-app-surface)" }}>
                <span className="app-pulse-dot" />
                <span className="text-xs font-bold uppercase tracking-[0.15em]" style={{ color: "var(--color-app-primary)" }}>
                  Welcome, {user?.name || user?.username || "User"}
                </span>
              </div>
              <h1 className="font-editorial text-3xl font-bold tracking-tight" style={{ color: "var(--color-app-text-main)" }}>
                Dashboard
              </h1>
              <p className="mt-1 text-sm" style={{ color: "var(--color-app-text-light)" }}>
                Explore, simulate, and analyze quantum algorithms
              </p>
            </div>
            {isAdmin && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate("/admin/add-algorithm")}
                className="rounded-lg px-5 py-2.5 text-xs font-bold transition-all cursor-pointer hover:opacity-90"
                style={{
                  background: "var(--color-app-cta-bg)",
                  color: "var(--color-app-cta-text)",
                }}
              >
                ➕ Add Algorithm
              </motion.button>
            )}
          </div>
        </motion.header>

        {/* ─── My Progress ─────────────────────── */}
        {progressSummary && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05, duration: 0.5 }}
            className="mb-10 rounded-xl p-6"
            style={{ background: "var(--color-app-card-bg)", border: "1px solid var(--color-app-card-border)" }}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-bold" style={{ color: "var(--color-app-text-main)" }}>My Progress</h2>
              <button
                onClick={() => openTutor("__RECOMMEND__")}
                className="text-xs font-bold px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                style={{ border: "1px solid var(--color-app-border)", background: "var(--color-app-surface)", color: "var(--color-app-primary)" }}
              >
                ✨ What should I learn next?
              </button>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              <ProgressStat label="Courses Completed" value={progressSummary.coursesCompleted} total={progressSummary.totalCourses} color="var(--color-app-primary)" />
              <ProgressStat label="Challenges Solved" value={progressSummary.challengesCompleted} total={progressSummary.totalChallenges} color="var(--color-app-success)" />
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-xs font-semibold" style={{ color: "var(--color-app-text-muted)" }}>Algorithms Explored</span>
                  <span className="text-xs font-mono font-bold tabular-nums" style={{ color: "var(--color-app-text-main)" }}>{progressSummary.algorithmsRun}</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-app-surface-hover)" }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, progressSummary.algorithmsRun * 10)}%`, background: "var(--color-app-warning)" }} />
                </div>
              </div>
            </div>


          </motion.section>
        )}

        {/* ─── Demonstrate Section ─────────────────────── */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-10 rounded-xl p-6"
          style={{ background: "var(--color-app-card-bg)", border: "1px solid var(--color-app-card-border)" }}
        >
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--color-app-text-main)" }}>
            <svg className="h-5 w-5" style={{ color: "var(--color-app-primary)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Demonstrate Algorithm
          </h2>
          <p className="text-xs mb-4" style={{ color: "var(--color-app-text-muted)" }}>
            Select a quantum algorithm from the dropdown to view its theory, set parameters, and run the simulation.
          </p>

          <div className="flex gap-3 items-center">
            <select
              value={selectedAlgo}
              onChange={(e) => setSelectedAlgo(e.target.value)}
              className="flex-1 rounded-lg px-4 py-3 text-sm outline-none transition-colors"
              style={{
                border: "1px solid var(--color-app-border)",
                background: "var(--color-app-surface)",
                color: "var(--color-app-text-main)",
              }}
            >
              <option value="">— Select an Algorithm —</option>
              {sortedAlgorithms.map((algo, idx) => (
                <option key={algo.id} value={algo.id}>
                  {idx + 1}. {algo.name}
                </option>
              ))}
            </select>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGoToAlgorithm}
              disabled={!selectedAlgo}
              className="rounded-lg px-6 py-3 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              style={{ background: "var(--color-app-cta-bg)", color: "var(--color-app-cta-text)" }}
            >
              Go →
            </motion.button>
          </div>
        </motion.section>

        {/* ─── Quick Access ──────────────────────────── */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="mb-10"
        >
          <h2 className="text-sm font-bold mb-4" style={{ color: "var(--color-app-text-main)" }}>Quick Access</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Quantum Sandbox", desc: "Write & run custom Qiskit code", path: "/sandbox", icon: "💻", color: "from-purple-500 to-indigo-600" },
              { label: "Circuit Simulator", desc: "Drag & drop quantum gates", path: "/circuit-simulator", icon: "🔧", color: "from-cyan-500 to-blue-600" },
              { label: "Bloch Sphere", desc: "3D interactive visualization", path: "/blochsphere", icon: "🌐", color: "from-emerald-500 to-teal-600" },
            ].map((item, i) => (
              <motion.button
                key={item.path}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1, duration: 0.4 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(item.path)}
                className="text-left p-5 rounded-xl app-card-hover cursor-pointer"
                style={{ background: "var(--color-app-card-bg)", border: "1px solid var(--color-app-card-border)" }}
              >
                <div className="text-2xl mb-2">{item.icon}</div>
                <h3 className="text-sm font-bold" style={{ color: "var(--color-app-text-main)" }}>{item.label}</h3>
                <p className="mt-1 text-xs" style={{ color: "var(--color-app-text-muted)" }}>{item.desc}</p>
              </motion.button>
            ))}
          </div>
        </motion.section>

        <div className="app-gradient-line my-8" />

        {/* ─── Algorithm Series ────────────────────────── */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="space-y-4 pb-10"
        >
          <h2 className="text-sm font-bold tabular-nums" style={{ color: "var(--color-app-text-main)" }}>
            Algorithm Series ({sortedAlgorithms.length})
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {sortedAlgorithms.map((algo, i) => (
                <motion.div
                  key={algo.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: i * 0.03 }}
                  className="relative group"
                >
                  <motion.button
                    whileHover={{ y: -2 }}
                    onClick={() => navigate(`/algorithm/${algo.id}`)}
                    className="text-left p-4 rounded-lg app-card-hover block w-full cursor-pointer"
                    style={{ background: "var(--color-app-card-bg)", border: "1px solid var(--color-app-card-border)" }}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <span
                        className="flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold font-mono tabular-nums"
                        style={{ background: "var(--color-app-primary-glow)", color: "var(--color-app-primary)" }}
                      >
                        {i + 1}
                      </span>
                      <h4 className="text-xs font-bold" style={{ color: "var(--color-app-text-main)" }}>
                        {algo.name}
                      </h4>
                    </div>
                    <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: "var(--color-app-text-muted)" }}>
                      {algo.shortDescription}
                    </p>
                    <div className="mt-3 flex gap-2 font-mono text-xs">
                      <span
                        className="px-2 py-0.5 rounded"
                        style={{ background: "var(--color-app-surface-hover)", color: "var(--color-app-primary)", border: "1px solid var(--color-app-border)" }}
                      >
                        {algo.timeComplexity}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded"
                        style={{ background: "var(--color-app-surface-hover)", color: "var(--color-app-accent)", border: "1px solid var(--color-app-border)" }}
                      >
                        {algo.spaceComplexity}
                      </span>
                    </div>
                  </motion.button>

                  {isAdmin && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(algo.id, algo.name);
                      }}
                      disabled={deletingId === algo.id}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs"
                      title="Delete Algorithm"
                    >
                      {deletingId === algo.id ? "..." : "🗑️"}
                    </button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
