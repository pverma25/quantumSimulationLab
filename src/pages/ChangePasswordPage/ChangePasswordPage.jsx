import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { changePassword as changePasswordAPI } from "../../services/api";
import { motion } from "framer-motion";

export default function ChangePasswordPage() {
  const { user } = useAuth();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!oldPassword || !newPassword || !confirmPassword) {
      setError("Please fill all fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await changePasswordAPI(oldPassword, newPassword, confirmPassword);
      setSuccess("Password updated successfully.");
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.response?.data?.error || "Unable to update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-10" style={{ background: "var(--color-app-base)" }}>
      <div className="mx-auto max-w-3xl">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-2xl border border-[var(--color-app-card-border)] bg-[var(--color-app-card-bg)] p-8"
        >
          <div className="mb-6">
            <h1 className="font-editorial text-3xl font-bold" style={{ color: "var(--color-app-text-main)" }}>
              Change Password
            </h1>
            <p className="mt-2 text-sm" style={{ color: "var(--color-app-text-muted)" }}>
              Update your account password securely. Enter your current password and choose a new one.
            </p>
            <p className="mt-2 text-xs text-[var(--color-app-text-light)]">
              Logged in as: {user?.name || user?.username}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--color-app-text-main)" }}>
                Current Password
              </label>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition-colors"
                style={{
                  borderColor: "var(--color-app-border)",
                  background: "var(--color-app-base)",
                  color: "var(--color-app-text-main)",
                }}
                placeholder="Enter current password"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--color-app-text-main)" }}>
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition-colors"
                style={{
                  borderColor: "var(--color-app-border)",
                  background: "var(--color-app-base)",
                  color: "var(--color-app-text-main)",
                }}
                placeholder="Enter new password"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--color-app-text-main)" }}>
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition-colors"
                style={{
                  borderColor: "var(--color-app-border)",
                  background: "var(--color-app-base)",
                  color: "var(--color-app-text-main)",
                }}
                placeholder="Confirm new password"
                required
              />
            </div>

            {error && (
              <div
                className="rounded-lg px-4 py-3 text-sm"
                style={{
                  color: "var(--color-app-error)",
                  background: "rgba(220, 38, 38, 0.08)",
                  border: "1px solid rgba(220, 38, 38, 0.25)",
                }}
              >
                {error}
              </div>
            )}

            {success && (
              <div
                className="rounded-lg px-4 py-3 text-sm"
                style={{
                  color: "var(--color-app-success)",
                  background: "rgba(22, 163, 74, 0.08)",
                  border: "1px solid rgba(22, 163, 74, 0.25)",
                }}
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg px-5 py-3 text-sm font-bold transition-all disabled:opacity-60 cursor-pointer hover:opacity-90"
              style={{
                background: "var(--color-app-cta-bg)",
                color: "var(--color-app-cta-text)",
              }}
            >
              {loading ? "Updating password..." : "Update Password"}
            </button>
          </form>
        </motion.section>
      </div>
    </div>
  );
}
