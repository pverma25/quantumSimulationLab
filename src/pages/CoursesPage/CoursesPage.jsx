import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getCourses } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { motion } from "framer-motion";

export default function CoursesPage() {
  const { isLoggedIn } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);


  useEffect(() => {
    async function loadCourses() {
      try {
        const data = await getCourses();
        setCourses(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to load courses:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCourses();


  }, [isLoggedIn]);

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold mb-8 text-[var(--color-app-text-muted)] hover:text-[var(--color-app-primary)] transition-colors"
        >
          <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to Dashboard
        </Link>

        <div className="text-center mb-16">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-editorial text-4xl md:text-5xl font-bold text-[var(--color-app-text-main)] mb-6"
          >
            Free Quantum <span className="text-[var(--color-app-primary)]">Courses & Lectures</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl text-[var(--color-app-text-muted)] max-w-3xl mx-auto"
          >
            Learn quantum computing from experts with our curated video lectures.
          </motion.p>
        </div>

        {loading ? (
          <div className="text-center py-20 text-[var(--color-app-text-muted)] animate-pulse">Loading courses...</div>
        ) : courses.length === 0 ? (
          <div className="text-center py-20 text-[var(--color-app-text-muted)]">No courses available at the moment.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {courses.map((course, i) => (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                key={course._id} 
                className="rounded-2xl border border-[var(--color-app-card-border)] bg-[var(--color-app-card-bg)] hover:border-[var(--color-app-card-hover-border)] app-card-hover transition-all overflow-hidden flex flex-col group"
              >
                <div className="relative">
                  {course.thumbnail ? (
                    <div className="h-48 overflow-hidden">
                      <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    </div>
                  ) : (
                    <div className="h-48 bg-[var(--color-app-surface-alt)] border-b border-[var(--color-app-border)] flex items-center justify-center">
                      <span className="text-4xl">🎓</span>
                    </div>
                  )}

                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="text-xl font-bold text-[var(--color-app-text-main)] mb-2 line-clamp-2">{course.title}</h3>
                  <p className="text-sm text-[var(--color-app-text-muted)] mb-4 line-clamp-3 flex-1">{course.description}</p>
                  <div className="flex justify-between items-center mt-4 pt-4 border-t border-[var(--color-app-border)]">
                    <div className="text-xs font-semibold text-[var(--color-app-text-muted)] tabular-nums">
                      👨‍🏫 {course.instructor || "Admin"} <br />
                      📺 {course.lectures?.length || 0} Lectures
                    </div>
                    <Link 
                      to={`/courses/${course._id}`}
                      className="px-4 py-2 bg-[var(--color-app-cta-bg)] text-[var(--color-app-cta-text)] text-sm font-bold rounded-lg hover:opacity-90 transition-opacity"
                    >
                      Start Learning
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
