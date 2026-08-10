import axios from 'axios'

const SEARCH_API_BASE = import.meta.env.VITE_SEARCH_API_URL
const isLayoutDebug = import.meta.env.VITE_UI_LAYOUT_DEBUG === 'true'

const mockIndexingFiles = [
  'quarterly-plan.pdf',
  'customer-list.csv',
  'design-review.md',
]

const mockIndexStats = {
  scanned_files: 1842,
  indexed_files: 1671,
}

export const getWorktreeFromPath = (path = '/') => {
  // Array destructuring takes only the first segment.
  const [worktree] = (path || '/').split('/').filter(Boolean)
  return worktree || ''
}

export const triggerReindex = async (path = '/') => {
  // `path` must be an unencoded path.
  if (isLayoutDebug) return { indexingFiles: mockIndexingFiles, stats: mockIndexStats }
  if (!SEARCH_API_BASE) return { indexingFiles: [], stats: null }
  try {
    const worktree = getWorktreeFromPath(path)
    // worktree is a URL path parameter, so it must be encoded.
    const indexUrl = worktree
      ? `${SEARCH_API_BASE}/index/${encodeURIComponent(worktree)}`
      : `${SEARCH_API_BASE}/index`
    const { data } = await axios.post(indexUrl)
    const indexingFiles = (data?.indexer_progress?.index_buffer || [])
      .map((item) => item.info?.filepath?.split('/').filter(Boolean).at(-1))
      .filter(Boolean)
      .slice(0, 3)
    const stats = { scanned_files: data.scanned_files, indexed_files: data.indexed_files }
    return { indexingFiles, stats }
  } catch (error) {
    // Indexing is best-effort; UI actions should not fail because indexing did.
    console.warn('Failed to trigger search indexing', error)
  }
  return { indexingFiles: [], stats: null }
}
