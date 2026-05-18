import axios from 'axios'

const SEARCH_API_BASE = import.meta.env.VITE_SEARCH_API_URL

export const triggerReindex = async (path = '/') => {
  if (!SEARCH_API_BASE) return
  try {
    const [worktree] = (path || '/').split('/').filter(Boolean)
    const indexUrl = worktree
      ? `${SEARCH_API_BASE}/index/${encodeURIComponent(worktree)}`
      : `${SEARCH_API_BASE}/index`
    await axios.post(indexUrl)
  } catch {
    // Indexing is best-effort; UI actions should not fail because indexing did.
  }
}
