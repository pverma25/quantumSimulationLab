import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import AdminUserAnalytics from "./AdminUserAnalytics";
import AdminUsersManager from "./AdminUsersManager";
import AdminCoursesManager from "./AdminCoursesManager";

export default function AdminDashboard() {
  const navigate = useNavigate();

  const adminCards = [
    {
      title: "Algorithms Manager",
      desc: "Add, edit, or delete quantum algorithms and parameters",
      icon: "⚛️",
      path: "/admin/add-algorithm",
    },
    {
      title: "News Manager",
      desc: "Manage global quantum news articles and featured items",
      icon: "📰",
      path: "/admin/news",
    },
    {
      title: "Blogs Manager",
      desc: "Manage quantum computing blog posts and tutorials",
      icon: "✍️",
      path: "/admin/blogs",
    },
    {
      title: "Docs Manager",
      desc: "Manage W3Schools-style documentation content",
      icon: "📚",
      path: "/admin/docs",
    },
    {
      title: "Quantum Challenges",
      desc: "Manage challenges for the Quantum Circuit builder",
      icon: "🎮",
      path: "/admin/playground",
    },
    {
      title: "User Analytics",
      desc: "View user demographics, OS, and age distributions",
      icon: "📊",
      path: "/admin/user-analytics",
    },
    {
      title: "User Management",
      desc: "View all users, promote to Admin, or demote to User",
      icon: "👥",
      path: "/admin/users",
    },
    {
      title: "Courses Manager",
      desc: "Manage free video lectures and courses",
      icon: "🎓",
      path: "/admin/courses",
    },
    {
      title: "Instructor Dashboard",
      desc: "Track student progress, completion rates, and struggling topics",
      icon: "📈",
      path: "/admin/instructor",
    }
  ];

  return (
    <div className="flex-1 overflow-y-auto px-6 py-10" style={{ background: "var(--color-app-base)" }} data-lenis-prevent="true">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 pb-6 border-b border-[var(--color-app-border)]">
          <div className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 mb-4" style={{ borderColor: "var(--color-app-error)", background: "rgba(220, 38, 38, 0.08)" }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--color-app-error)" }} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-app-error)" }}>
              Admin Access Only
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--color-app-text-main)] mb-2">
            Admin Dashboard
          </h1>
          <p className="text-sm" style={{ color: "var(--color-app-text-muted)" }}>
            Manage platform content, documentation, algorithms, and news.
          </p>
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          {adminCards.map((card, idx) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.2 }}
              onClick={() => navigate(card.path)}
              className="group cursor-pointer rounded-xl border border-[var(--color-app-card-border)] bg-[var(--color-app-card-bg)] p-6 transition-colors duration-200 hover:bg-[var(--color-app-card-hover-bg)] hover:border-[var(--color-app-card-hover-border)]"
            >
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-base)] text-xl">
                {card.icon}
              </div>
              <h3 className="text-base font-bold text-[var(--color-app-text-main)] mb-1.5 group-hover:text-[var(--color-app-primary)] transition-colors duration-200">{card.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-app-text-muted)" }}>
                {card.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
