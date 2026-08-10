<template>
  <div class="p-4 text-sm search-help">
    <p class="font-semibold mt-3 mb-2 help-title">{{ t('search_special_modes') }}</p>
    <div class="flex flex-col gap-2 mb-4">
      <div v-for="command in commandHints" :key="command.value" class="flex items-center gap-2">
        <button
          class="cmd-btn px-2 py-1 rounded text-xs font-mono shrink-0 transition-colors"
          @mousedown.prevent
          @click="$emit('insert', command.value)"
        >
          {{ command.label }}
        </button>
        <span class="text-xs">{{ t(command.descKey) }}</span>
      </div>
    </div>

    <p class="font-semibold mb-2 help-title">{{ t('search_tag_filters') }}</p>
    <div class="flex flex-col gap-2">
      <div v-for="item in tagHints" :key="item.tag" class="flex items-center gap-2">
        <button
          class="px-2 py-0.5 text-xs rounded font-bold hover:opacity-80 transition-opacity shrink-0"
          :class="formatTagDisplay(item.tag).colorClass"
          @mousedown.prevent
          @click="$emit('insert', `${item.tag} `)"
        >
          {{ formatTagDisplay(item.tag).text }}
        </button>
        <span class="text-xs">{{ t(item.descKey) }}</span>
      </div>
    </div>

    <div class="footer-info mt-4 pt-3">
      <div v-if="indexingFiles.length" class="indexing-status">
        {{ t('currently_indexing') }}: {{ indexingFiles.join(', ') }}...
      </div>

      <div
        v-if="indexStats && typeof indexStats.scanned_files === 'number'"
        class="index-stats"
      >
        <i class="pi pi-database" />
        <span class="stat-item">
          <span class="stat-label">{{ t('search_scanned_files') }}</span>
          <b>{{ indexStats.scanned_files.toLocaleString() }}</b>
        </span>
        <span class="stat-sep">·</span>
        <span class="stat-item">
          <span class="stat-label">{{ t('search_indexed_files') }}</span>
          <b>{{ indexStats.indexed_files.toLocaleString() }}</b>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useTranslation } from 'i18next-vue'
import { formatTagDisplay } from './searchTagDisplay'

defineProps({
  tagHints: { type: Array, required: true },
  indexingFiles: { type: Array, default: () => [] },
  indexStats: { type: Object, default: null },
})

defineEmits(['insert'])

const { t } = useTranslation()

const commandHints = [
  { value: '/semantic ', label: '/semantic', descKey: 'search_semantic_desc' },
  { value: '/keywords ', label: '/keywords', descKey: 'search_keywords_desc' },
]
</script>

<style scoped>
.search-help {
  color: var(--p-text-muted-color);
}

.help-title {
  color: var(--p-text-color);
}

.cmd-btn {
  border: none;
  background: var(--p-surface-100);
  color: var(--p-text-color);
}

.cmd-btn:hover {
  background: var(--p-surface-200);
}

.indexing-status {
  color: var(--p-text-muted-color);
  font-size: 0.75rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.footer-info {
  border-top: 1px solid var(--p-surface-200);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  color: var(--p-text-muted-color);
  font-size: 0.75rem;
}

.index-stats {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.index-stats .pi-database {
  font-size: 0.7rem;
}

.index-stats .stat-item {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.index-stats .stat-label {
  color: var(--p-text-muted-color);
}

.index-stats b {
  color: var(--p-text-color);
  font-weight: 600;
}

.index-stats .stat-sep {
  color: var(--p-surface-400);
}

.p-dark .cmd-btn {
  background: var(--p-surface-800);
}

.p-dark .cmd-btn:hover {
  background: var(--p-surface-700);
}
</style>
