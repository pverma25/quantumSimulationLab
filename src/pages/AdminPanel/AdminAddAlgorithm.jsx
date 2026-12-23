import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createAlgorithm } from "../../services/api";
import { useAlgorithmContext } from "../../context/AlgorithmContext";

export default function AdminAddAlgorithm() {
  const navigate = useNavigate();
  const { refreshAlgorithms } = useAlgorithmContext();

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    category: "Simulation",
    shortDescription: "",
    description: "",
    formula: "",
    timeComplexity: "O(1)",
    spaceComplexity: "O(1)",
    reference: "",
  });

  const [parameters, setParameters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleParamAdd = () => {
    setParameters([
      ...parameters,
      { name: "", type: "number", default: "", min: "", max: "", step: "" },
    ]);
  };

  const handleParamChange = (index, field, value) => {
    const newParams = [...parameters];
    newParams[index][field] = value;
    setParameters(newParams);
  };

  const handleParamRemove = (index) => {
    const newParams = [...parameters];
    newParams.splice(index, 1);
    setParameters(newParams);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check for empty fields
    const requiredFields = [
      { key: 'id', label: 'ID' },
      { key: 'name', label: 'Name' },
      { key: 'category', label: 'Category' },
      { key: 'shortDescription', label: 'Short Description' },
      { key: 'description', label: 'Description' },
      { key: 'formula', label: 'Formula' },
      { key: 'timeComplexity', label: 'Time Complexity' },
      { key: 'spaceComplexity', label: 'Space Complexity' },
    ];
    
    for (let field of requiredFields) {
      if (!formData[field.key]) {
        setError(`Please fill the required field: ${field.label}`);
        return;
      }
    }

    setLoading(true);
    setError("");

    try {
      const cleanParams = parameters.map((p) => {
        const cp = { ...p };
        if (cp.type === "number") {
          if (cp.default) cp.default = Number(cp.default);
          if (cp.min) cp.min = Number(cp.min);
          if (cp.max) cp.max = Number(cp.max);
          if (cp.step) cp.step = Number(cp.step);
        } else if (cp.type === "select") {
          cp.options = cp.default.split(",").map((s) => s.trim());
          cp.default = cp.options[0];
        }
        return cp;
      });

      await createAlgorithm({ ...formData, parameters: cleanParams });
      await refreshAlgorithms();
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create algorithm.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--color-app-base)]" data-lenis-prevent="true">
      <div className="mx-auto max-w-4xl py-10 px-6">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-app-text-main)] mb-6">➕ Add New Algorithm</h1>

      {error && (
        <div className="p-4 rounded-lg mb-6 border text-sm" style={{ background: "rgba(220, 38, 38, 0.08)", borderColor: "var(--color-app-error)", color: "var(--color-app-error)" }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 bg-[var(--color-app-surface)] border border-[var(--color-app-border)] rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">ID (Slug, e.g. "my-algo")</label>
            <input
              required
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm font-mono outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.id}
              onChange={(e) => setFormData({ ...formData, id: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Name</label>
            <input
              required
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Category</label>
            <select
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              <option value="Search">Search</option>
              <option value="Factoring">Factoring</option>
              <option value="Simulation">Simulation</option>
              <option value="Cryptography">Cryptography</option>
              <option value="Transform">Transform</option>
              <option value="Error Correction">Error Correction</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Reference URL</label>
            <input
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Short Description (1 liner)</label>
          <input
            required
            className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
            value={formData.shortDescription}
            onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Full Description</label>
          <textarea
            required
            rows={3}
            className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Formula (LaTeX)</label>
            <input
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm font-mono outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.formula}
              onChange={(e) => setFormData({ ...formData, formula: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Time Complexity</label>
            <input
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm font-mono outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.timeComplexity}
              onChange={(e) => setFormData({ ...formData, timeComplexity: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-app-text-muted)] mb-1.5">Space Complexity</label>
            <input
              className="w-full bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg p-2.5 text-[var(--color-app-text-main)] text-sm font-mono outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
              value={formData.spaceComplexity}
              onChange={(e) => setFormData({ ...formData, spaceComplexity: e.target.value })}
            />
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--color-app-border)]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-sm uppercase tracking-wider text-[var(--color-app-text-main)]">Algorithm Parameters</h3>
            <button
              type="button"
              onClick={handleParamAdd}
              className="border border-[var(--color-app-border)] bg-[var(--color-app-base)] text-[var(--color-app-primary)] hover:border-[var(--color-app-primary)] text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors duration-200"
            >
              + Add Parameter
            </button>
          </div>

          {parameters.map((param, index) => (
            <div key={index} className="flex flex-wrap sm:flex-nowrap gap-2 items-start mb-2.5 bg-[var(--color-app-base)] p-3 rounded-lg border border-[var(--color-app-border)]">
              <input
                placeholder="Name"
                className="w-full sm:w-1/4 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-md p-2 text-xs text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
                value={param.name}
                onChange={(e) => handleParamChange(index, "name", e.target.value)}
              />
              <select
                className="bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-md p-2 text-xs text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
                value={param.type}
                onChange={(e) => handleParamChange(index, "type", e.target.value)}
              >
                <option value="number">Number</option>
                <option value="text">Text</option>
                <option value="select">Select</option>
              </select>
              <input
                placeholder={param.type === "select" ? "Comma sep options" : "Default"}
                className="flex-1 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-md p-2 text-xs text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200"
                value={param.default}
                onChange={(e) => handleParamChange(index, "default", e.target.value)}
              />
              {param.type === "number" && (
                <>
                  <input placeholder="Min" type="number" className="w-16 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-md p-2 text-xs font-mono tabular-nums text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200" value={param.min} onChange={(e) => handleParamChange(index, "min", e.target.value)} />
                  <input placeholder="Max" type="number" className="w-16 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-md p-2 text-xs font-mono tabular-nums text-[var(--color-app-text-main)] outline-none focus:border-[var(--color-app-primary)] transition-colors duration-200" value={param.max} onChange={(e) => handleParamChange(index, "max", e.target.value)} />
                </>
              )}
              <button
                type="button"
                onClick={() => handleParamRemove(index)}
                className="text-xs font-semibold px-2.5 py-2 rounded-md border border-[var(--color-app-border)] text-[var(--color-app-error)] hover:border-[var(--color-app-error)] transition-colors duration-200"
              >
                X
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-3 pt-4 border-t border-[var(--color-app-border)]">
          <button
            type="submit"
            disabled={loading}
            className="bg-[var(--color-app-cta-bg)] text-[var(--color-app-cta-text)] hover:bg-[var(--color-app-cta-hover)] font-semibold py-2.5 px-6 rounded-lg text-sm transition-colors duration-200 disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create Algorithm"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="border border-[var(--color-app-border)] bg-[var(--color-app-base)] hover:bg-[var(--color-app-surface-hover)] text-[var(--color-app-text-main)] py-2.5 px-6 rounded-lg text-sm font-medium transition-colors duration-200"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
    </div>
  );
}
