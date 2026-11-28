<template>
  <div
    class="file-browser-view"
    :class="{ 'drag-over': isDragOver }"
    @click="deselectItem"
    @dragenter.prevent.stop="onBrowserDragEnter"
    @dragover.prevent.stop="onBrowserDragOver"
    @dragleave.prevent.stop="onBrowserDragLeave"
    @drop.prevent.stop="onBrowserDrop"
  >
    <Toolbar class="file-browser-toolbar" @click.stop>
      <template #start>
        <div class="path-toolbar-start">
          <Breadcrumb :model="breadcrumbItems" class="path-breadcrumb" />
          <Button
            icon="pi pi-clipboard"
            text
            rounded
            size="small"
            @click="copyPath(toAgentPath(selectedRealItem?.path || currentDir))"
            v-tooltip="t('copy_path')"
            class="ml-1 text-surface-400 hover:text-primary-600"
          />
        </div>
      </template>

      <template #end>
        <div class="toolbar-actions">
          <div v-if="selectedRealItem || (clipboardItem && !selectedItem)" class="toolbar-action-group selected-actions">
            <Button
              v-if="selectedRealItem && !selectedRealItem.isDir"
              as="a"
              :href="`${API_BASE}/file/content?path=${encodeURIComponent(selectedRealItem.path)}`"
              target="_blank"
              download
              icon="pi pi-download"
              severity="secondary"
              v-tooltip="t('download')"
            />
            <template v-if="!hasRestrictedActions">
              <Button
                v-if="selectedRealItem && !selectedRealItem.isDir"
                icon="pi pi-copy"
                severity="secondary"
                @click="copySelectedItem"
                v-tooltip="t('copy')"
              />
              <Button
                v-if="selectedRealItem"
                icon="pi pi-file-export"
                severity="secondary"
                @click="cutSelectedItem"
                v-tooltip="t('cut')"
              />
              <Button
                v-if="selectedRealItem"
                icon="pi pi-pencil"
                severity="secondary"
                @click="startRename(selectedRealItem)"
                v-tooltip="t('rename')"
              />
              <Button
                v-if="selectedRealItem && !selectedRealItem.isDir"
                icon="pi pi-tags"
                severity="secondary"
                @click="startEditPathTags(selectedRealItem)"
                v-tooltip="t('path_tags')"
              />
              <Button
                v-if="selectedRealItem"
                icon="pi pi-trash"
                severity="danger"
                @click="deleteItem(selectedRealItem)"
                v-tooltip="t('delete')"
              />
              <Button
                v-if="clipboardItem && !selectedItem"
                icon="pi pi-clipboard"
                severity="primary"
                @click="pasteItem"
                v-tooltip="t('paste')"
              />
            </template>
          </div>
          <div class="toolbar-action-group general-actions" :class="{ 'hide-on-mobile-selection': selectedRealItem || clipboardItem }">
            <Button :label="t('refresh')" icon="pi pi-refresh" severity="secondary" @click="handleRefresh" />
            <template v-if="!hasRestrictedActions">
              <SplitButton :label="t('new')" icon="pi pi-plus" severity="secondary" :model="newOptions" @click="newFolderOpen = true" />
              <FileUpload mode="basic" name="file" multiple customUpload auto chooseIcon="pi pi-upload"
                :chooseButtonProps="{ severity: 'primary' }" :chooseLabel="t('upload')" @uploader="uploadFile" />
            </template>
          </div>
        </div>
      </template>
    </Toolbar>

    <div v-if="isEmptyFolder" class="placeholder-container">
      <img :src="emptyFolderPlaceholder" :alt="t('empty')" class="placeholder-image" />
      <Button
        v-if="currentDir !== '/'"
        :label="t('go_up')"
        icon="pi pi-arrow-up"
        severity="secondary"
        @click="openDirectory(parentDir)"
      />
    </div>

    <div v-else class="table-container">
      <DataTable
      :value="tableFiles"
      dataKey="path"
      responsiveLayout="scroll"
      class="file-table"
      :emptyMessage="t('empty')"
      :rowClass="rowClass"
      @click.stop
      @row-click="queueSelectItem($event.data, $event.originalEvent)"
      @row-dblclick="openItemFromDoubleClick($event.data, $event.originalEvent)"
      @sort="onSort"
    >
      <Column field="name" style="width: 45%; min-width: 300px;">
        <template #header>
          <div class="cursor-pointer flex items-center gap-2 w-full font-bold select-none" @click="toggleSort('name')">
            <i :class="sortIcon('name')"></i>
            <span>{{ t('name') }}</span>
          </div>
        </template>
        <template #body="{ data }">
          <button class="name-cell" @click.stop="queueSelectItem(data, $event)" @dblclick.stop="openItemFromDoubleClick(data, $event)">
            <component :is="fileIcon(data)" class="file-icon" :class="fileIconColor(data)" />
            <span>{{ data.name }}</span>
            <div v-if="tagsData[data.path]?.tags?.length" class="file-tags flex gap-1.5 ml-3 shrink-0 items-center">
              <div v-for="tag in tagsData[data.path].tags" :key="tag" class="px-2 py-0.5 text-xs rounded font-bold" :class="formatTagDisplay(tag).colorClass">
                {{ formatTagDisplay(tag).text }}
              </div>
            </div>
            <i
              v-if="tagsData[data.path]?.indexed_time"
              :class="[
                'pi pi-book indexed-icon',
                tagsData[data.path]?.filebody_indexed && 'indexed-icon-body',
              ]"
              v-tooltip.top="tagsData[data.path]?.filebody_indexed ? t('file_indexed') : t('filename_indexed')"
            />
          </button>
        </template>
      </Column>
      <Column field="size" class="size-column" style="width: 15%; min-width: 120px;">
        <template #header>
          <div class="cursor-pointer flex items-center gap-2 w-full font-bold select-none" @click="toggleSort('size')">
            <i :class="sortIcon('size')"></i>
            <span>{{ t('size') }}</span>
          </div>
        </template>
        <template #body="{ data }">{{ data.isDir ? '-' : formatSize(data.size) }}</template>
      </Column>
      <Column field="ext" style="width: 16%; min-width: 120px;">
        <template #header>
          <div class="cursor-pointer flex items-center gap-2 w-full font-bold select-none" @click="toggleSort('ext')">
            <i :class="sortIcon('ext')"></i>
            <span>{{ t('type') }}</span>
          </div>
        </template>
        <template #body="{ data }">
          <span class="muted">{{ data.isDir ? t('folder') : data.ext }}</span>
        </template>
      </Column>
      <Column field="mtime" class="date-column" style="width: 20%; min-width: 180px;">
        <template #header>
          <div class="cursor-pointer flex items-center gap-2 w-full font-bold select-none" @click="toggleSort('mtime')">
            <i :class="sortIcon('mtime')"></i>
            <span>{{ t('modified') }}</span>
            <Button
              type="button"
              :icon="useRelativeTime.mtime ? 'pi pi-calendar' : 'pi pi-clock'"
              @click.stop="toggleTimeFormat('mtime')"
              v-tooltip.top="t('toggle_time_format')"
              severity="secondary"
              text
              rounded
              style="width: 2rem; height: 2rem; padding: 0;"
            />
          </div>
        </template>
        <template #body="{ data }">{{ formatDate(data.mtime, 'mtime') }}</template>
      </Column>
    </DataTable>

    <Paginator
      v-if="pagination.totalPages > 1"
      :rows="pagination.limit"
      :totalRecords="pagination.totalItems"
      :first="(pagination.page - 1) * pagination.limit"
      @click.stop
      @page="onPage"
    />
    </div>

    <Dialog v-model:visible="newFolderOpen" modal :header="t('new_folder')" class="small-dialog">
      <InputText
        v-model="folderName"
        autofocus
        class="full-input"
        :placeholder="t('folder_name')"
        @keyup.enter="createFolder"
      />
      <template #footer>
        <Button :label="t('cancel')" text @click="newFolderOpen = false" />
        <Button :label="t('create')" @click="createFolder" />
      </template>
    </Dialog>

    <Dialog v-model:visible="newFileOpen" modal :header="t('new_file')" class="small-dialog">
      <InputText
        v-model="fileName"
        autofocus
        class="full-input"
        :placeholder="t('file_name')"
        @keyup.enter="createFile"
      />
      <template #footer>
        <Button :label="t('cancel')" text @click="newFileOpen = false" />
        <Button :label="t('create')" @click="createFile" />
      </template>
    </Dialog>

    <Dialog v-model:visible="renameOpen" modal :header="t('rename')" class="small-dialog">
      <InputText v-model="renameName" class="full-input" @keyup.enter="renameItem" />
      <template #footer>
        <Button :label="t('cancel')" text @click="renameOpen = false" />
        <Button :label="t('save')" @click="renameItem" />
      </template>
    </Dialog>

    <Dialog
      v-model:visible="pathTagsOpen"
      modal
      :header="t('path_tags')"
      class="small-dialog path-tags-dialog"
      :style="{ width: 'min(92vw, 24rem)' }"
    >
      <div class="dialog-stack">
        <InputText
          v-model="pathTagsInput"
          class="full-input"
          :placeholder="t('path_tags_placeholder')"
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          @input="pathTagsInvalid = false"
          @keyup.enter="savePathTags"
        />
        <p class="dialog-hint" :class="{ 'dialog-hint-error': pathTagsInvalid }">
          {{ t('path_tags_limit') }}
        </p>
        <Message size="small" icon="pi pi-info-circle">
          {{ t('path_tags_warning') }}
        </Message>
      </div>
      <template #footer>
        <Button :label="t('cancel')" text @click="pathTagsOpen = false" />
        <Button :label="t('save')" @click="savePathTags" />
      </template>
    </Dialog>

    <ViewerModal
      v-if="selectedFile || floatingFile"
      :file="selectedFile || floatingFile"
      :hidden="!selectedFile"
      :apiBase="API_BASE"
      :backend-base="BACKEND_BASE"
      :hasNext="hasNext"
      :hasPrev="hasPrev"
      :currentDir="currentDir"
      :toAgentPath="toAgentPath"
      :is-read-only-context="isReadOnlyContext"
      :is-tutorial-context="isTutorialContext"
      @close="closeViewer"
      @next="previewRelative(1)"
      @prev="previewRelative(-1)"
      @pip="onViewerPip"
    />

    <UploadStatusWindow
      v-if="uploadWindowVisible && uploadQueue.length"
      :uploads="recentUploads"
      @cancel="cancelUploadItem"
      @clear="clearFinishedUploads"
      @close="uploadWindowVisible = false"
      @remove="removeUploadItem"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import axios from 'axios'
import { z } from 'zod'
import {
  Code,
  File,
  FileMusic,
  FileText,
  FileType2,
  Film,
  Folder,
  FolderArchive,
  Image as ImageIcon,
  SquareM,
} from 'lucide-vue-next'
import Breadcrumb from 'primevue/breadcrumb'
import Button from 'primevue/button'
import SplitButton from 'primevue/splitbutton'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import FileUpload from 'primevue/fileupload'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Paginator from 'primevue/paginator'
import Toolbar from 'primevue/toolbar'
import Tooltip from 'primevue/tooltip'
import UploadStatusWindow from '../components/UploadStatusWindow.vue'
import ViewerModal from '../components/Viewers/ViewerModal.vue'
import emptyFolderPlaceholder from '../assets/empty-folder-placeholder.png'
import { triggerReindex } from '../reindex'

import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/de'
import 'dayjs/locale/es'
import 'dayjs/locale/ko'
import 'dayjs/locale/pt-br'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/zh-tw'
import 'dayjs/locale/fr'
import 'dayjs/locale/ja'

dayjs.extend(relativeTime)

const vTooltip = Tooltip

const { t, i18next } = useTranslation()

watch(() => i18next?.language, (lang) => {
  if (lang === 'de-DE') dayjs.locale('de')
  else if (lang === 'fr-FR') dayjs.locale('fr')
  else if (lang === 'zh-CN') dayjs.locale('zh-cn')
  else if (lang === 'zh-TW') dayjs.locale('zh-tw')
  else if (lang === 'ja-JP') dayjs.locale('ja')
  else if (lang === 'ko-KR') dayjs.locale('ko')
  else if (lang === 'es-ES') dayjs.locale('es')
  else if (lang === 'pt-BR') dayjs.locale('pt-br')
  else dayjs.locale('en')
}, { immediate: true })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || '/file-api'
const BACKEND_BKUP_URL = import.meta.env.VITE_BACKEND_BKUP_URL || '/file-api-bkup'
const SEARCH_API_BASE = import.meta.env.VITE_SEARCH_API_URL
const isLayoutDebug = import.meta.env.VITE_UI_LAYOUT_DEBUG === 'true'
const MAX_UPLOAD_BYTES = Number(import.meta.env.VITE_MAX_UPLOAD_MB) * 1024 * 1024
const AGENT_WORKTREES_ROOT = '/worktrees'
const MAX_PATH_TAGS = 3
const MAX_PATH_TAG_CHARS = 12
const MAX_UI_UPLOAD_BATCH = 10

const mockDir = '/worktrees/tree1/project'

const mockFiles = [
  { name: 'Documents', isDir: true, size: null, ext: '', mtime: '2023-10-24T10:30:00Z', tags: [] },
  { name: 'Images', isDir: true, size: null, ext: '', mtime: '2024-02-12T09:20:00Z', tags: [] },
  { name: 'ambient-loop.mp3', isDir: false, size: 5242880, ext: 'mp3', mtime: new Date(Date.now() - 120000).toISOString(), tags: [] },
  { name: 'blabla'.repeat(20) + '.pdf', isDir: false, size: 1048576, ext: 'pdf', mtime: '2023-10-26T09:15:00Z' },
  { name: 'profile.png', isDir: false, size: 524288, ext: 'png', mtime: new Date().toISOString(), tags: [] },
  { name: 'data.csv', isDir: false, size: 2048, ext: 'csv', mtime: '2022-12-05T16:00:00Z', tags: ['[archive]'] },
  { name: 'script.js', isDir: false, size: 4096, ext: 'js', mtime: new Date(Date.now() - 3600000).toISOString() },
  { name: 'notes.md', isDir: false, size: 1024, ext: 'md', mtime: new Date(Date.now() - 86400000).toISOString(), tags: [] },
  { name: 'fix-upload-retry.patch', isDir: false, size: 1536, ext: 'patch', mtime: new Date(Date.now() - 172800000).toISOString(), tags: [] }
].map(f => ({ ...f, path: `${mockDir}/${f.name}` }))

const mockTagsData = {
  [`${mockDir}/${'blabla'.repeat(20)}.pdf`]: {
    tags: ['[secret]'],
    indexed_time: '2024-04-21T10:24:00Z',
    filebody_indexed: true,
  },
  [`${mockDir}/data.csv`]: {
    tags: ['[arch]'],
    indexed_time: new Date(Date.now() - 900000).toISOString(),
    filebody_indexed: false,
  },
  [`${mockDir}/script.js`]: {
    tags: ['[code]'],
    indexed_time: new Date(Date.now() - 1800000).toISOString(),
    filebody_indexed: true,
  },
}

const mockUploadQueue = [
  { id: 'mock-upload-1', name: 'quarterly-report.pdf', progress: 100, status: 'success', error: null },
  { id: 'mock-upload-2', name: 'archive.zip', progress: 64, status: 'uploading', error: null },
  { id: 'mock-upload-3', name: 'raw-footage.mov', progress: 0, status: 'pending', error: null },
  { id: 'mock-upload-4', name: 'oversized-dataset.csv', progress: 100, status: 'error', error: { key: 'upload_file_too_large', params: { name: 'oversized-dataset.csv', limit: '10 MB' } } },
  { id: 'mock-upload-5', name: 'cancelled-notes.txt', progress: 100, status: 'cancelled', error: { key: 'upload_cancelled', params: {} } },
]

const currentDir = ref(isLayoutDebug ? mockDir : '/')
//const files = ref([]) /* DEBUG placeholder container */
const files = ref(isLayoutDebug ? mockFiles.slice(0, 5) : [])
const tagsData = ref(isLayoutDebug ? mockTagsData : {})
const selectedFile = ref(null)
// The video file playing in the PiP window; its viewer stays mounted (hidden) after closing.
const floatingFile = ref(null)
const selectedItem = ref(null)
const clipboardItem = ref(null)
const uploadQueue = ref(isLayoutDebug ? mockUploadQueue : [])
const uploadWindowVisible = ref(isLayoutDebug)
const isUploading = ref(false)
const isDragOver = ref(false)
let browserDragDepth = 0
const pagination = ref(isLayoutDebug ? { page: 1, limit: 5, totalItems: mockFiles.length, totalPages: Math.ceil(mockFiles.length / 5) } : { page: 1, limit: 10, totalItems: 0, totalPages: 1 })
const sortBy = ref('name')
const sortOrder = ref('asc')
const BACKEND_BASE = computed(() => route.query.location === 'bkup' ? BACKEND_BKUP_URL : BACKEND_URL)
const API_BASE = computed(() => `${BACKEND_BASE.value}/api`)
const context = computed(() => route.query.context || '')
const isTutorialContext = computed(() => context.value === 'tutorial')
const isReadOnlyContext = computed(() => context.value === 'readonly' || route.query.location === 'bkup')
const hasRestrictedActions = computed(() => isTutorialContext.value || isReadOnlyContext.value)
const newFolderOpen = ref(false)
const folderName = ref('')
const newFileOpen = ref(false)
const fileName = ref('')
const renameOpen = ref(false)
const renameTarget = ref(null)
const renameName = ref('')
const pathTagsOpen = ref(false)
const pathTagsTarget = ref(null)
const pathTagsInput = ref('')
const pathTagsInvalid = ref(false)
let selectTimer

const toAgentPath = (path) => path === '/' ? AGENT_WORKTREES_ROOT : `${AGENT_WORKTREES_ROOT}${path}`

const encodePathParts = (path) => {
  if (!path || path === '/') return '/'
  return path.split('/').map((part) => encodeURIComponent(part)).join('/')
}

// The trailing slash distinguishes an open directory from a highlighted item:
// `/folder/test` highlights `test` inside `/folder/`.
// `/folder/test/` opens the `test` directory.
//
// Directory route normalization examples:
// `/` -> `/`
// `/folder` -> `/folder/`
// `/folder/` -> `/folder/`
// `/folder/my files` -> `/folder/my%20files/`
const toOpenDirectoryRoutePath = (path) => {
  const encodedPath = encodePathParts(path)
  return encodedPath === '/' ? '/' : `${encodedPath.replace(/\/$/, '')}/`
}

// Preserves the current query and applies the given query changes.
// `navigateBrowser('/folder/item', { mode: undefined })` highlights the item and clears mode.
// `navigateBrowser('/folder/item/', { mode: undefined })` opens the directory and clears mode.
// `navigateBrowser('/folder/item', { mode: 'preview' })` previews the item.
// `navigateBrowser(path, query, true)` replaces history instead of pushing it.
const navigateBrowser = (path, query, replace = false) => {
  const location = { path, query: { ...route.query, ...query } }
  return replace ? router.replace(location) : router.push(location)
}

const breadcrumbItems = computed(() => {
  const parts = currentDir.value.split('/').filter(Boolean)
  return [
    {
      label: AGENT_WORKTREES_ROOT.slice(1),
      command: () => openDirectory('/'),
    },
    ...parts.map((part, index) => ({
      label: part,
      command: () => openDirectory('/' + parts.slice(0, index + 1).join('/')),
    })),
    // Selecting `notes.txt` adds a non-clickable final segment: `/worktrees/folder/notes.txt`.
    ...(selectedRealItem.value
      ? [{ label: selectedRealItem.value.name, disabled: true }]
      : []),
  ]
})

const newOptions = computed(() => [
  { label: t('folder'), icon: 'pi pi-folder', command: () => { newFolderOpen.value = true } },
  { label: t('text_file'), icon: 'pi pi-file', command: () => { newFileOpen.value = true } }
])

const parentDir = computed(() => {
  const parts = currentDir.value.split('/').filter(Boolean)
  parts.pop()
  return parts.length ? `/${parts.join('/')}` : '/'
})

const tableFiles = computed(() => {
  if (currentDir.value === '/') return files.value
  return [
    {
      name: '..',
      path: parentDir.value,
      isDir: true,
      isParentDir: true,
    },
    ...files.value,
  ]
})

const selectedRealItem = computed(() => selectedItem.value?.isParentDir ? null : selectedItem.value)
const selectableFiles = computed(() => files.value.filter((file) => !file.isDir))
const selectedIndex = computed(() => selectableFiles.value.findIndex((file) => file.path === selectedFile.value?.path))
const hasNext = computed(() => selectedIndex.value >= 0 && (selectedIndex.value < selectableFiles.value.length - 1 || pagination.value.page < pagination.value.totalPages))
const hasPrev = computed(() => selectedIndex.value > 0 || pagination.value.page > 1)
const recentUploads = computed(() => uploadQueue.value.slice(-10))
const isEmptyFolder = computed(() => files.value.length === 0)

// `openDirectory('/folder')` clears the selected `item` and navigates `/folder/item` -> `/folder/`.
const openDirectory = (dir) => {
  selectedItem.value = null
  navigateBrowser(toOpenDirectoryRoutePath(dir), { mode: undefined })
}

const baseName = (filePath) => filePath.split('/').filter(Boolean).at(-1) || ''

const dirName = (filePath) => {
  const parts = filePath.split('/').filter(Boolean)
  parts.pop()
  return parts.length ? `/${parts.join('/')}` : '/'
}

const joinPath = (dir, name) => `${dir === '/' ? '' : dir}/${name}`.replace(/\/+/g, '/') || '/'

const cloneFileName = (name) => {
  const dot = name.lastIndexOf('.')
  if (dot > 0) return t('copy_file_name', { name: name.slice(0, dot), extension: name.slice(dot) })
  return t('copy_item_name', { name })
}

const errCode2Msg = (err) => {
  const code = err.response?.data?.code
  if (code) {
    const translated = t(`errors.${code}`)
    if (translated && translated !== `errors.${code}`) return translated
  }
  return err.response?.data?.error || err.message
}

// A real selection has a route, so clearing it changes `/folder/item` -> `/folder/`.
// If the URL is already `/folder/`, clearing selection only resets local state.
const deselectItem = () => {
  if (selectedRealItem.value) {
    openDirectory(currentDir.value)
  } else {
    selectedItem.value = null
  }
}

const selectItem = (item) => {
  // Clicking the selected `/folder/item` again opens the item.
  if (selectedItem.value && selectedItem.value.path === item.path) {
    openItem(item)
  // Clicking `..` highlights the row locally; its `/folder` path refers to the parent itself.
  } else if (item.isParentDir) {
    selectedItem.value = item
  // Clicking `item` in `/folder/` selects it and navigates `/folder/` -> `/folder/item`.
  } else {
    selectedItem.value = item
    navigateBrowser(
      encodePathParts(item.path),
      { mode: undefined }
    )
  }
}

const queueSelectItem = (data, event) => {
  if (event) event.stopPropagation()
  clearTimeout(selectTimer)
  selectTimer = setTimeout(() => selectItem(data), 220)
}

const openItemFromDoubleClick = (data, event) => {
  if (event) event.stopPropagation()
  clearTimeout(selectTimer)
  openItem(data)
}

const rowClass = (item) => ({
  'selected-row': item.path === selectedItem.value?.path,
})

const fetchTags = async (fileList) => {
  if (!fileList.length) {
    tagsData.value = {}
    return
  }

  if (isLayoutDebug) {
    tagsData.value = Object.fromEntries(fileList
      .filter((file) => mockTagsData[file.path])
      .map((file) => [file.path, mockTagsData[file.path]]))
    return
  }

  if (!SEARCH_API_BASE) return

  try {
    const params = new URLSearchParams()
    fileList.forEach((file) => params.append('paths', file.path))
    const { data } = await axios.get(`${SEARCH_API_BASE}/tags`, { params })
    tagsData.value = data.path_tags || {}
  } catch {
    tagsData.value = {}
  }
}

const loadFiles = async (page = pagination.value.page || 1) => {
  if (isLayoutDebug) {
    const limit = 5
    const start = (page - 1) * limit
    files.value = mockFiles.slice(start, start + limit)
    pagination.value = { page, limit, totalItems: mockFiles.length, totalPages: Math.ceil(mockFiles.length / limit) }
    fetchTags(files.value)
    return
  }
  try {
    const { data } = await axios.get(`${API_BASE.value}/files`, { params: { dir: currentDir.value, page, sortBy: sortBy.value, sortOrder: sortOrder.value } })
    files.value = data.items || []
    pagination.value = data.pagination || pagination.value
    fetchTags(files.value)
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: err.response?.data?.error || err.message, life: 3500 })
  }
}

const handleRefresh = () => {
  loadFiles()
}

const openItem = async (item) => {
  if (isLayoutDebug) {
    if (item.isDir) currentDir.value = item.path
    else selectedFile.value = item
    return
  }

  if (item.isParentDir) {
    openDirectory(item.path)
  } else {
    const itemPath = encodePathParts(item.path)
    selectedItem.value = item

    // `/folder/` -> `/folder/item`; `/folder/item` already has the highlight route.
    if (route.path !== itemPath) {
      await navigateBrowser(
        itemPath,
        { mode: undefined }
      )
    }

    // Directories open through a trailing-slash route; files open through preview mode.
    if (item.isDir) {
      await navigateBrowser(
        toOpenDirectoryRoutePath(item.path),
        { mode: undefined }
      )
    } else {
      await navigateBrowser(
        itemPath,
        { mode: 'preview' }
      )
    }
  }
}

const previewRelative = async (offset) => {
  const next = selectableFiles.value[selectedIndex.value + offset]
  if (next) {
    navigateBrowser(encodePathParts(next.path), { mode: 'preview' })
    return
  }

  const targetPage = pagination.value.page + (offset > 0 ? 1 : -1)
  if (targetPage < 1 || targetPage > pagination.value.totalPages) return
  await loadFiles(targetPage)
  const target = offset > 0 ? selectableFiles.value[0] : selectableFiles.value.at(-1)
  if (target) navigateBrowser(encodePathParts(target.path), { mode: 'preview' })
}

const processUploadQueue = async () => {
  if (isUploading.value) return
  isUploading.value = true

  for (const item of uploadQueue.value) {
    if (item.status !== 'pending') continue

    item.status = 'uploading'
    item.abortController = new AbortController()
    const form = new FormData()
    form.append('file', item.file)

    try {
      await axios.post(`${API_BASE.value}/upload`, form, {
        params: { dir: item.dir },
        headers: { 'Content-Type': 'multipart/form-data' },
        signal: item.abortController.signal,
        onUploadProgress: (event) => {
          if (event.total) item.progress = Math.round((event.loaded * 100) / event.total)
        },
      })
      item.status = 'success'
      item.progress = 100
      triggerReindex(currentDir.value)
    } catch (err) {
      item.status = axios.isCancel(err) ? 'cancelled' : 'error'
      if (axios.isCancel(err)) {
        item.error = { key: 'upload_cancelled', params: {} }
      } else if (err.response?.data?.code === 'STORAGE_FULL') {
        item.error = { key: 'errors.STORAGE_FULL', params: {} }
      } else {
        item.error = { key: 'upload_failed', params: {} }
      }
    }
  }

  isUploading.value = false
  loadFiles()
}

const uploadFile = ({ files: selected }) => {
  const filesToUpload = Array.from(selected || [])
  if (!filesToUpload.length) return
  if (filesToUpload.length > MAX_UI_UPLOAD_BATCH) {
    toast.add({
      severity: 'warn',
      summary: t('upload'),
      detail: t('max_upload_files', { limit: MAX_UI_UPLOAD_BATCH }),
      life: 3500,
    })
    filesToUpload.splice(MAX_UI_UPLOAD_BATCH)
  }

  const uploadItems = filesToUpload.map((file) => {
    const tooLarge = file.size > MAX_UPLOAD_BYTES
    return {
      id: `${Date.now()}-${globalThis.crypto?.randomUUID?.() || Math.random()}`,
      file,
      name: file.name,
      dir: currentDir.value,
      progress: tooLarge ? 100 : 0,
      status: tooLarge ? 'error' : 'pending',
      error: tooLarge ? { key: 'upload_file_too_large', params: { name: file.name, limit: formatSize(MAX_UPLOAD_BYTES) } } : null,
      abortController: null,
    }
  })

  uploadQueue.value.push(...uploadItems)
  uploadWindowVisible.value = true
  if (uploadItems.some((item) => item.status === 'pending')) processUploadQueue()
}

const isFileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes('Files')

const onBrowserDragEnter = (event) => {
  if (!isFileDrag(event) || hasRestrictedActions.value) return
  browserDragDepth += 1
  isDragOver.value = true
}

const onBrowserDragOver = (event) => {
  if (!isFileDrag(event)) return
  if (hasRestrictedActions.value) {
    // Tutorial and read-only pages reject file drops: no drop overlay,
    // "not allowed" cursor.
    event.dataTransfer.dropEffect = 'none'
  } else {
    event.dataTransfer.dropEffect = 'copy'
    isDragOver.value = true
  }
}

const onBrowserDragLeave = (event) => {
  if (!isFileDrag(event)) return
  browserDragDepth = Math.max(0, browserDragDepth - 1)
  if (browserDragDepth === 0) isDragOver.value = false
}

const onBrowserDrop = (event) => {
  browserDragDepth = 0
  isDragOver.value = false
  if (!hasRestrictedActions.value) uploadFile({ files: event.dataTransfer?.files })
}

const cancelUploadItem = (id) => {
  const item = uploadQueue.value.find((upload) => upload.id === id)
  if (!item) return
  if (item.status === 'uploading' && item.abortController) item.abortController.abort()
  else if (item.status === 'pending') {
    item.status = 'cancelled'
    item.error = { key: 'upload_cancelled', params: {} }
  }
}

const removeUploadItem = (id) => {
  uploadQueue.value = uploadQueue.value.filter((item) => item.id !== id)
}

const clearFinishedUploads = () => {
  uploadQueue.value = uploadQueue.value.filter((item) => item.status === 'pending' || item.status === 'uploading')
}

const createFolder = async () => {
  if (!folderName.value.trim()) return
  try {
    await axios.post(`${API_BASE.value}/folders`, { dir: currentDir.value, name: folderName.value.trim() })
    folderName.value = ''
    newFolderOpen.value = false
    toast.add({ severity: 'success', summary: t('success'), detail: t('created'), life: 2200 })
    loadFiles()
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: errCode2Msg(err), life: 3500 })
  }
}

const createFile = async () => {
  if (!fileName.value.trim()) return
  try {
    const filePath = joinPath(currentDir.value, fileName.value.trim())
    await axios.put(`${API_BASE.value}/file/content?path=${encodeURIComponent(filePath)}`, '', {
      headers: { 'Content-Type': 'text/plain' }
    })
    fileName.value = ''
    newFileOpen.value = false
    toast.add({ severity: 'success', summary: t('success'), detail: t('created'), life: 2200 })
    triggerReindex(currentDir.value)
    loadFiles()
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: errCode2Msg(err), life: 3500 })
  }
}

const startRename = (item) => {
  renameTarget.value = item
  renameName.value = item.name
  renameOpen.value = true
}

const renameItem = async () => {
  if (!renameTarget.value || !renameName.value.trim()) return
  try {
    await axios.post(`${API_BASE.value}/file/rename`, { path: renameTarget.value.path, name: renameName.value.trim() })
    renameOpen.value = false
    toast.add({ severity: 'success', summary: t('success'), detail: t('renamed'), life: 2200 })
    triggerReindex(currentDir.value)
    loadFiles()
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: errCode2Msg(err), life: 3500 })
  }
}

const pathTagsSchema = z.array(z.string()
  .min(1)
  .refine((tag) => Array.from(tag).length <= MAX_PATH_TAG_CHARS)
  .regex(/^[a-z0-9-]+$/))
  .max(MAX_PATH_TAGS)

const startEditPathTags = (item) => {
  pathTagsTarget.value = item
  pathTagsInput.value = (tagsData.value[item.path]?.tags || [])
    .map((tag) => tag.replace(/^\[|\]$/g, ''))
    .join(', ')
  pathTagsInvalid.value = false
  pathTagsOpen.value = true
}

const savePathTags = async () => {
  if (!pathTagsTarget.value) return

  const path = pathTagsTarget.value.path
  const tagNames = pathTagsInput.value
    .split(',')
    .map((tag) => tag.trim().replace(/^\[|\]$/g, ''))
    .filter(Boolean)

  if (!pathTagsSchema.safeParse(tagNames).success) {
    pathTagsInvalid.value = true
    return
  }

  if (!SEARCH_API_BASE) return

  try {
    await axios.put(`${SEARCH_API_BASE}/tags`, {
      path,
      path_tags: tagNames.map((tag) => `[${tag}]`),
    })
    pathTagsOpen.value = false
    await fetchTags(files.value)
    triggerReindex(currentDir.value)
    toast.add({ severity: 'success', summary: t('success'), detail: t('path_tags_saved'), life: 2200 })
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: err.response?.data?.detail || err.message, life: 3500 })
  }
}

const copySelectedItem = () => {
  if (!selectedItem.value) return
  clipboardItem.value = { operation: 'copy', item: selectedItem.value }
  toast.add({ severity: 'success', summary: t('success'), detail: t('copied'), life: 1500 })
}

const cutSelectedItem = () => {
  if (!selectedItem.value) return
  clipboardItem.value = { operation: 'move', item: selectedItem.value }
  toast.add({ severity: 'success', summary: t('success'), detail: t('cut'), life: 1500 })
}

const pasteItem = async () => {
  if (!clipboardItem.value) return

  const { operation, item } = clipboardItem.value
  const targetDir = selectedItem.value?.isDir ? selectedItem.value.path : currentDir.value
  const from = item.path
  const to = operation === 'copy' && targetDir === dirName(from)
    ? joinPath(targetDir, cloneFileName(item.name))
    : joinPath(targetDir, baseName(from))
  if (from === to) {
    toast.add({ severity: 'warn', summary: t('error'), detail: t('same_destination'), life: 3500 })
    return
  }

  try {
    await axios.post(`${API_BASE.value}/file/${operation}`, { from, to })
    toast.add({ severity: 'success', summary: t('success'), detail: t(operation === 'copy' ? 'copied' : 'moved'), life: 2200 })
    if (operation === 'move') clipboardItem.value = null
    selectedItem.value = null
    triggerReindex(currentDir.value)
    loadFiles()
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: errCode2Msg(err), life: 3500 })
  }
}

const deleteItem = (item) => {
  confirm.require({
    message: t('confirm_delete'),
    header: t('delete'),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'p-button-danger',
    accept: async () => {
      try {
        await axios.delete(`${API_BASE.value}/file`, { params: { path: item.path } })
        toast.add({ severity: 'success', summary: t('success'), detail: t('deleted'), life: 2200 })
        if (selectedItem.value?.path === item.path) selectedItem.value = null
        if (clipboardItem.value?.item.path === item.path) clipboardItem.value = null
        triggerReindex(currentDir.value)
        loadFiles()
      } catch (err) {
        toast.add({ severity: 'error', summary: t('error'), detail: errCode2Msg(err), life: 3500 })
      }
    },
  })
}

const copyPath = async (path) => {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(path)
    } else {
      const ta = document.createElement('textarea')
      ta.value = path
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    toast.add({ severity: 'success', summary: t('success'), detail: t('copied'), life: 1500 })
  } catch (err) {
    toast.add({ severity: 'error', summary: t('error'), detail: err.message || t('copy_failed'), life: 1500 })
  }
}

const downloadFile = (item) => {
  window.open(`${API_BASE.value}/file/content?path=${encodeURIComponent(item.path)}`, '_blank')
}

const locateFile = async (path, mode = 'highlight', sortParams = {}, signal) => {
  if (isLayoutDebug) {
    files.value = mockFiles.slice(0, 5)
    pagination.value = { page: 1, limit: 5, totalItems: mockFiles.length, totalPages: Math.ceil(mockFiles.length / 5) }

    const found = mockFiles.find(f => f.path === path)
    if (found) {
      selectedItem.value = found
      if (mode === 'preview' && !found.isDir) selectedFile.value = found
    }
    fetchTags(files.value)
    return
  }

  const { data } = await axios.get(`${API_BASE.value}/locate`, {
    signal,
    params: {
      path: decodeURIComponent(path),
      sortBy: sortParams.sortBy || sortBy.value,
      sortOrder: sortParams.sortOrder || sortOrder.value,
    },
  })
  if (signal?.aborted) return
  currentDir.value = data.dir || '/'
  files.value = data.items || []
  pagination.value = data.pagination || pagination.value
  fetchTags(files.value)
  selectedItem.value = data.file || null
  if (mode === 'preview' && data.file) selectedFile.value = data.file
  else if (mode === 'download' && data.file) {
    downloadFile(data.file)
    navigateBrowser(
      encodePathParts(data.file.path),
      { mode: undefined },
      true
    )
  } else selectedFile.value = null
}

const onSort = (event) => {
  sortBy.value = event.sortField || 'name'
  sortOrder.value = event.sortOrder === -1 ? 'desc' : 'asc'
  navigateBrowser(route.path, {
    sortBy: sortBy.value,
    sortOrder: sortOrder.value,
  })
}

const toggleSort = (field) => {
  if (sortBy.value === field) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortBy.value = field
    sortOrder.value = 'asc'
  }
  navigateBrowser(route.path, {
    sortBy: sortBy.value,
    sortOrder: sortOrder.value,
  })
}

const sortIcon = (field) => {
  if (sortBy.value !== field) return 'pi pi-sort text-surface-400'
  return sortOrder.value === 'asc' ? 'pi pi-sort-amount-up-alt text-primary-500' : 'pi pi-sort-amount-down text-primary-500'
}

const onPage = (event) => loadFiles(event.page + 1)

const fileIcon = (item) => {
  if (item.isDir) return Folder
  const ext = item.name.split('.').pop()?.toLowerCase()
  if (['js', 'ts', 'py', 'html', 'css', 'json', 'yaml', 'yml', 'ini', 'config', 'cfg', 'toml', 'env', 'sh', 'bash', 'diff', 'patch', 'xml', 'sql', 'dockerfile', 'makefile', 'log', 'csv', 'rs', 'rb', 'php', 'java', 'c', 'cpp', 'h', 'hpp', 'swift', 'kt', 'r', 'lua', 'pl', 'ex', 'exs', 'zig', 'nim', 'conf', 'properties', 'go', 'vue'].includes(ext)) return Code
  if (['jpg', 'png', 'gif', 'jpeg', 'webp', 'svg'].includes(ext)) return ImageIcon
  if (['mp4', 'm4v', 'mov', 'webm', 'ogg', 'ogv', 'mkv', 'avi', 'wmv', 'flv', 'mpeg', 'mpg', '3gp', '3g2', 'ts', 'm2ts', 'mts'].includes(ext)) return Film
  if (['mp3', 'wav', 'flac', 'aac', 'm4a'].includes(ext)) return FileMusic
  if (['zip', 'rar', 'tar', 'gz', 'tgz', 'bz2', 'tbz', 'tbz2', 'xz', 'txz', '7z', 'zst', 'br', 'lz', 'lz4', 'lzma', 'cab', 'iso', 'dmg'].includes(ext)) return FolderArchive
  if (ext === 'md') return SquareM
  if (ext === 'txt') return FileType2
  if (['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt'].includes(ext)) return FileText
  return File
}

const fileIconColor = (item) => {
  const icon = fileIcon(item)
  if (icon === Folder) return 'file-folder'
  if (icon === Code) return 'file-code'
  if (icon === ImageIcon) return 'file-image'
  if (icon === Film) return 'file-video'
  if (icon === FileMusic) return 'file-audio'
  if (icon === FolderArchive) return 'file-archive'
  if (icon === SquareM) return 'file-markdown'
  if (icon === FileType2) return 'file-text'

  if (icon === FileText) {
    const ext = item.name.split('.').pop()?.toLowerCase()
    if (ext === 'pdf') return 'file-pdf'
    if (['docx', 'doc'].includes(ext)) return 'file-word'
    if (['xlsx', 'xls'].includes(ext)) return 'file-sheet'
    if (['pptx', 'ppt'].includes(ext)) return 'file-slide'
  }

  return 'file-generic'
}

const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

const useRelativeTime = ref({
  mtime: false,
})

const toggleTimeFormat = (column) => {
  useRelativeTime.value[column] = !useRelativeTime.value[column]
}

const formatDate = (date, column) => {
  if (!date) return ''
  const _lang = i18next.language // Accessing i18next.language triggers reactivity on language change
  return !useRelativeTime.value[column] ? dayjs(date).fromNow() : new Date(date).toLocaleString(i18next.language)
}

const tagColors = [
  'bg-blue-100 text-blue-700',
  'bg-indigo-100 text-indigo-700',
  'bg-purple-100 text-purple-700',
  'bg-pink-100 text-pink-700',
  'bg-rose-100 text-rose-700',
  'bg-orange-100 text-orange-700',
  'bg-amber-100 text-amber-800',
  'bg-yellow-100 text-yellow-800',
  'bg-lime-100 text-lime-800',
  'bg-green-100 text-green-700',
  'bg-emerald-100 text-emerald-700',
  'bg-teal-100 text-teal-700',
  'bg-cyan-100 text-cyan-700',
  'bg-sky-100 text-sky-700'
]

const formatTagDisplay = (rawTag) => {
  const text = rawTag.replace(/^\[|\]$/g, '')
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colorClass = tagColors[Math.abs(hash) % tagColors.length]
  return { text, colorClass }
}

watch(() => ({ path: route.path, query: { ...route.query } }), (_, __, onCleanup) => {
  if (isLayoutDebug) return // In layout debug, we bypass router interference

  // `/folder/item` -> `/folder/item/`: cancel the old highlight lookup before opening the directory.
  const controller = new AbortController()
  onCleanup(() => controller.abort())

  const path = route.path || '/'
  sortBy.value = route.query.sortBy || 'name'
  sortOrder.value = route.query.sortOrder || 'asc'
  locateFile(
    path,
    route.query.mode,
    { sortBy: sortBy.value, sortOrder: sortOrder.value },
    controller.signal
  ).catch(() => {
    if (!controller.signal.aborted) openDirectory('/')
  })
}, { immediate: true })

const closeViewer = () => {
  const previewPath = selectedFile.value?.path || route.path
  selectedFile.value = null
  if (isLayoutDebug) return

  navigateBrowser(
    encodePathParts(previewPath),
    { mode: undefined }
  )
}

// PiP enter: remember the floating video's file.
// PiP leave after the viewer was closed: reopen that viewer so the same video
// returns to its old position, e.g. `/folder/movie.mkv` -> `/folder/movie.mkv?mode=preview`.
const onViewerPip = (isFloating) => {
  if (isFloating) {
    floatingFile.value = selectedFile.value
  } else {
    if (!selectedFile.value) {
      selectedFile.value = floatingFile.value
      if (!isLayoutDebug) {
        navigateBrowser(encodePathParts(floatingFile.value.path), { mode: 'preview' })
      }
    }
    floatingFile.value = null
  }
}

onMounted(() => {
  if (isLayoutDebug && route.query.mode === 'preview') {
    selectedFile.value = selectableFiles.value[0] || null
  }
  document.addEventListener('app-background-click', deselectItem)
  document.addEventListener('file-browser-refresh', handleRefresh)
})
onUnmounted(() => {
  clearTimeout(selectTimer)
  document.removeEventListener('app-background-click', deselectItem)
  document.removeEventListener('file-browser-refresh', handleRefresh)
})
</script>

<style scoped>
.file-browser-view {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.file-browser-view.drag-over::after {
  content: '';
  position: absolute;
  inset: -0.5rem;
  z-index: 1100;
  pointer-events: none;
  border: 2px dashed var(--p-primary-color);
  border-radius: 0.85rem;
  background: color-mix(in srgb, var(--p-primary-color) 18%, var(--p-content-background, var(--p-surface-0)) 82%);
  opacity: 0.85;
}

.file-browser-toolbar {
  border-radius: 0.5rem;
}

.file-browser-toolbar :deep(.p-toolbar-start) {
  min-width: 0;
}

.table-container {
  width: 100%;
  overflow: hidden;
  border-radius: 0.5rem;
  background: var(--p-content-background, var(--p-surface-0));
  box-shadow: 0 4px 12px color-mix(in srgb, var(--p-surface-900) 10%, transparent);
}

.p-dark .table-container {
  background: var(--p-content-background, var(--p-surface-900));
}

.placeholder-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rem;
  padding: 8rem 2rem;
  background: var(--p-surface-50);
  border: 2px dashed var(--p-surface-300);
  border-radius: var(--p-border-radius);
}

.p-dark .placeholder-container {
  background: var(--p-surface-900);
  border-color: var(--p-surface-600);
}

.placeholder-image {
  max-width: 520px;
  width: 100%;
  height: auto;
  object-fit: contain;
  opacity: 0.3;
}

.path-breadcrumb {
  min-width: 0;
  flex: 1 1 auto;
  max-width: 100%;
  overflow-x: auto;
  border: 0;
  background: transparent;
  white-space: nowrap;
  padding: 0;
}

.path-toolbar-start {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
}

.path-breadcrumb :deep(.p-breadcrumb-list) {
  flex-wrap: nowrap;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

.toolbar-action-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.dialog-stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.dialog-hint {
  margin: 0;
  color: var(--p-text-muted-color);
  font-size: 0.9rem;
  line-height: 1.45;
}

.dialog-hint-error {
  color: var(--p-red-500);
}

.name-cell {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  width: 100%;
  max-width: 100%;
  gap: 0.75rem;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.name-cell span {
  text-align: left;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.indexed-icon {
  margin-left: auto;
  color: var(--p-text-muted-color);
  opacity: 0.25;
  font-size: 0.9rem;
}

.indexed-icon-body {
  opacity: 0.35;
}

:deep(.selected-row) {
  background: color-mix(in srgb, var(--p-primary-color) 12%, transparent) !important;
}

.selected-item {
  max-width: 18rem;
  overflow: hidden;
  color: var(--p-text-muted-color);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-icon {
  flex-shrink: 0;
  width: 1.1rem;
  height: 1.1rem;
  stroke-width: 2.2;
}

.file-folder { color: var(--p-blue-500); }
.file-code { color: var(--p-yellow-500); }
.file-image { color: var(--p-pink-500); }
.file-video { color: var(--p-purple-500); }
.file-audio { color: var(--p-emerald-500); }
.file-archive { color: var(--p-amber-600); }
.file-markdown { color: var(--p-slate-600); }
.file-text { color: var(--p-sky-500); }
.file-pdf { color: var(--p-red-500); }
.file-word { color: var(--p-blue-600); }
.file-sheet { color: var(--p-green-600); }
.file-slide { color: var(--p-orange-500); }
.file-generic { color: var(--p-surface-500); }

.overlay-search {
  display: grid;
  gap: 1rem;
  min-height: 55vh;
}

.result-list {
  display: grid;
  align-content: start;
  gap: 0.75rem;
}

.result-item {
  display: grid;
  gap: 0.35rem;
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--p-surface-200);
  border-radius: 0.85rem;
  background: var(--p-surface-0);
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.p-dark .result-item {
  border-color: var(--p-surface-700);
  background: var(--p-surface-900);
}

.muted {
  color: var(--p-text-muted-color);
}

.small-dialog {
  width: min(92vw, 28rem);
}

.full-input {
  width: 100%;
}

@media (max-width: 760px) {
  .file-browser-view {
    padding-bottom: 4rem;
  }

  .table-container {
    border-radius: 1rem;
  }

  .file-browser-toolbar {
    flex-wrap: wrap;
    gap: 0.75rem;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  }

  .file-browser-toolbar :deep(.p-toolbar-end) {
    flex: 1 1 100%;
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }

  .toolbar-actions {
    width: 100%;
    max-width: 100%;
    justify-content: flex-start;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .toolbar-actions::-webkit-scrollbar {
    display: none;
  }

  .toolbar-action-group {
    flex: 0 0 auto;
  }

  .hide-on-mobile-selection {
    display: none;
  }

  .size-column,
  .date-column {
    display: none;
  }

  .row-actions {
    gap: 0.15rem;
  }

  .placeholder-image {
    max-width: 200px;
  }

  .placeholder-container {
    padding: 6rem 1rem;
  }
}
</style>
