import { useState, useEffect } from "react";
import { getNews, createNews, updateNews, deleteNews } from "../../services/api";
import RichTextEditor from "../../components/RichTextEditor/RichTextEditor";

export default function AdminNewsManager() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  
  // Pagination & Search
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const limit = 10;
  
  const [formData, setFormData] = useState({
    title: "", source: "", date: "", tag: "", excerpt: "", content: "", isFeatured: false
  });

  useEffect(() => {
    fetchNews();
  }, [page, search]);

  async function fetchNews() {
    try {
      setLoading(true);
      const data = await getNews(page, limit, search);
      if (data.data) {
        setNews(data.data);
        setTotalPages(data.totalPages);
      } else {
        setNews(data);
        setTotalPages(1);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to load news");
    } finally {
      setLoading(false);
    }
  }

  function handleEdit(item) {
    setEditingId(item._id);
    setFormData({
      title: item.title,
      source: item.source,
      date: item.date,
      tag: item.tag,
      excerpt: item.excerpt,
      content: item.content || "",
      isFeatured: item.isFeatured
    });
  }

  function handleCancel() {
    setEditingId(null);
    setFormData({ title: "", source: "", date: "", tag: "", excerpt: "", content: "", isFeatured: false });
  }

  function handleUseTemplate() {
    setFormData(prev => ({
      ...prev,
      content: `<h2>Breaking Quantum Development</h2>
<p>Today, researchers announced a significant breakthrough in the field of quantum computing...</p>
<h3>Key Highlights</h3>
<ul>
  <li>First major highlight</li>
  <li>Second major highlight</li>
</ul>
<p>This development paves the way for future innovations in <strong>quantum error correction</strong>.</p>`
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    // Validation
    const requiredFields = [
      { key: 'title', label: 'Title' },
      { key: 'source', label: 'Source' },
      { key: 'date', label: 'Date' },
      { key: 'tag', label: 'Tag' },
      { key: 'excerpt', label: 'Excerpt' },
      { key: 'content', label: 'Content' }
    ];
    for (let field of requiredFields) {
      if (!formData[field.key] || formData[field.key] === '<p><br></p>') {
        alert(`Please fill the required field: ${field.label}`);
        return;
      }
    }

    try {
      if (editingId && editingId !== 'new') {
        await updateNews(editingId, formData);
        alert("News updated successfully");
      } else {
        await createNews(formData);
        alert("News created successfully");
      }
      handleCancel();
      fetchNews();
    } catch (err) {
      console.error(err);
      alert("Failed to save news");
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this news?")) return;
    try {
      await deleteNews(id);
      fetchNews();
    } catch (err) {
      console.error(err);
      alert("Failed to delete news");
    }
  }

  if (loading) return <div className="p-10 text-[var(--color-app-text-muted)]">Loading...</div>;

  return (
    <div className="p-8 pb-24 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 pb-6 border-b border-[var(--color-app-border)]">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-app-text-main)]">News Management</h1>
        <div className="flex gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search news..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full md:w-64 rounded-lg px-4 py-2 pl-10 text-sm outline-none transition-colors duration-200 focus:border-[var(--color-app-primary)]"
              style={{ border: "1px solid var(--color-app-input-border)", background: "var(--color-app-input-bg)", color: "var(--color-app-text-main)" }}
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-app-text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <button
            onClick={() => { handleCancel(); setEditingId('new'); }}
            className="px-4 py-2 bg-[var(--color-app-cta-bg)] text-[var(--color-app-cta-text)] hover:bg-[var(--color-app-cta-hover)] rounded-lg text-sm font-semibold transition-colors duration-200"
          >
            + Create News
          </button>
        </div>
      </div>

      {editingId && (
        <div className="bg-[var(--color-app-surface)] p-6 rounded-xl border border-[var(--color-app-border)] mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold text-[var(--color-app-text-main)]">{editingId !== 'new' ? "Edit News Article" : "Add New Article"}</h2>
            {editingId === 'new' && (
              <button 
                type="button" 
                onClick={handleUseTemplate}
                className="px-3 py-1.5 border border-[var(--color-app-border)] bg-[var(--color-app-base)] text-[var(--color-app-primary)] text-xs font-semibold rounded-lg hover:border-[var(--color-app-primary)] transition-colors duration-200"
              >
                + Start with Template
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <input 
              type="text" placeholder="Title" required
              value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
              className="p-3 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg text-sm outline-none text-[var(--color-app-text-main)] focus:border-[var(--color-app-primary)] transition-colors duration-200"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input 
                type="text" placeholder="Source (e.g. Nature)" required
                value={formData.source} onChange={e => setFormData({...formData, source: e.target.value})}
                className="p-3 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg text-sm outline-none text-[var(--color-app-text-main)] focus:border-[var(--color-app-primary)] transition-colors duration-200"
              />
              <input 
                type="text" placeholder="Date (e.g. Jun 2026)" required
                value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})}
                className="p-3 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg text-sm outline-none text-[var(--color-app-text-main)] focus:border-[var(--color-app-primary)] transition-colors duration-200"
              />
              <input 
                type="text" placeholder="Tag (e.g. Hardware)" required
                value={formData.tag} onChange={e => setFormData({...formData, tag: e.target.value})}
                className="p-3 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg text-sm outline-none text-[var(--color-app-text-main)] focus:border-[var(--color-app-primary)] transition-colors duration-200"
              />
            </div>
            <textarea 
              placeholder="Excerpt (Short summary)" required rows="2"
              value={formData.excerpt} onChange={e => setFormData({...formData, excerpt: e.target.value})}
              className="p-3 bg-[var(--color-app-input-bg)] border border-[var(--color-app-input-border)] rounded-lg text-sm outline-none text-[var(--color-app-text-main)] focus:border-[var(--color-app-primary)] transition-colors duration-200"
            />
            
            <div className="flex flex-col gap-2">
              <span className="text-xs text-[var(--color-app-text-muted)] font-semibold uppercase tracking-wider ml-1">Content Editor</span>
              <RichTextEditor 
                key={editingId || 'new_news'}
                value={formData.content} 
                onChange={val => setFormData(prev => ({...prev, content: val}))} 
                placeholder="Write your news article here..."
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-[var(--color-app-text-muted)] cursor-pointer mt-2">
              <input 
                type="checkbox" 
                checked={formData.isFeatured} 
                onChange={e => setFormData({...formData, isFeatured: e.target.checked})}
                className="accent-[var(--color-app-primary)]"
              />
              Is Featured? (Shows at top of news page)
            </label>
            <div className="flex gap-3 mt-2 pt-4 border-t border-[var(--color-app-border)]">
              <button type="submit" className="bg-[var(--color-app-cta-bg)] text-[var(--color-app-cta-text)] hover:bg-[var(--color-app-cta-hover)] px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors duration-200">
                {editingId !== 'new' ? "Update News" : "Add News"}
              </button>
              <button type="button" onClick={handleCancel} className="bg-[var(--color-app-base)] hover:bg-[var(--color-app-surface-hover)] border border-[var(--color-app-border)] px-6 py-2.5 rounded-lg font-medium text-sm text-[var(--color-app-text-main)] transition-colors duration-200">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {news.map(item => (
          <div key={item._id} className="bg-[var(--color-app-surface)] border border-[var(--color-app-border)] hover:border-[var(--color-app-card-hover-border)] p-4 rounded-xl flex justify-between items-center transition-colors duration-200">
            <div>
              <h3 className="font-bold text-sm text-[var(--color-app-text-main)]">
                {item.isFeatured && <span className="text-[var(--color-app-primary)] mr-2">★</span>}
                {item.title}
              </h3>
              <p className="text-xs text-[var(--color-app-text-muted)] mt-1">{item.tag} • {item.source} • {item.date}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleEdit(item)} className="text-xs font-semibold border border-[var(--color-app-border)] text-[var(--color-app-text-main)] hover:border-[var(--color-app-primary)] hover:text-[var(--color-app-primary)] px-3 py-1.5 rounded-lg transition-colors duration-200">Edit</button>
              <button onClick={() => handleDelete(item._id)} className="text-xs font-semibold border border-[var(--color-app-border)] text-[var(--color-app-error)] hover:border-[var(--color-app-error)] px-3 py-1.5 rounded-lg transition-colors duration-200">Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && !editingId && (
        <div className="flex justify-center items-center gap-4 mt-8">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-4 py-2 rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-surface)] text-sm text-[var(--color-app-text-main)] disabled:opacity-50 hover:bg-[var(--color-app-surface-hover)] transition-colors duration-200">Previous</button>
          <span className="text-sm font-medium tabular-nums text-[var(--color-app-text-muted)]">Page {page} of {totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-4 py-2 rounded-lg border border-[var(--color-app-border)] bg-[var(--color-app-surface)] text-sm text-[var(--color-app-text-main)] disabled:opacity-50 hover:bg-[var(--color-app-surface-hover)] transition-colors duration-200">Next</button>
        </div>
      )}
    </div>
  );
}
