import axios from 'axios'

const SEARCH_API_BASE = import.meta.env.VITE_SEARCH_API_URL
const isLayoutDebug = import.meta.env.VITE_UI_LAYOUT_DEBUG === 'true'

const mockIndexingFiles = [
  'quarterly-plan.pdf',
  'customer-list.csv',
  'design-review.md',
]

export const triggerReindex = async (path = '/') => {
  if (isLayoutDebug) return mockIndexingFiles
  if (!SEARCH_API_BASE) return
  try {
    const [worktree] = (path || '/').split('/').filter(Boolean)
    const indexUrl = worktree
      ? `${SEARCH_API_BASE}/index/${encodeURIComponent(worktree)}`
      : `${SEARCH_API_BASE}/index`
    const { data } = await axios.post(indexUrl)
    return (data?.progress?.index_buffer || [])
      .map((item) => item.info?.filepath?.split('/').filter(Boolean).at(-1))
      .filter(Boolean)
      .slice(0, 3)
  } catch {
    // Indexing is best-effort; UI actions should not fail because indexing did.
  }
  return []
}
