<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick, watch } from 'vue';
import axios from 'axios';
import { createMarkdownRenderer as createMarkdownMathRenderer } from '../../utils/markdownRenderer';
import { VueMonacoEditor } from '@guolao/vue-monaco-editor';
import { FileCode2 } from 'lucide-vue-next';
import { useTranslation } from 'i18next-vue';
import Button from 'primevue/button';
import SelectButton from 'primevue/selectbutton';
import Splitter from 'primevue/splitter';
import SplitterPanel from 'primevue/splitterpanel';
import { useToast } from 'primevue/usetoast';

const layoutDebugContent = `# Project Notes

This preview follows the active application theme. Inline code like \`hc expose tcp:22\`
and \`notes.md\` should remain readable in both light and dark modes.

## Tasks

- Review the file browser
- Test light and dark modes
- Verify headings, links, and tables
- Confirm inline and block code remain readable

## Details

- **Owner:** HighClaws team
- **Priority:** High
- **Status:** Ready for review

> Keep the preview readable in both themes.

\`\`\`js
const status = 'ready-for-an-intentionally-extreme-horizontal-overflow-preview-that-keeps-going-across-the-markdown-pane-without-any-natural-break-points-so-the-code-block-scrolling-behavior-is-obvious';
\`\`\`

| Item | Status |
| --- | --- |
| Markdown preview | Complete |
| Theme support | Complete |

\`\`\`mermaid
flowchart LR
  Upload[Upload files] --> Validate{Valid input?}
  Validate -->|No| Reject[Show validation error]
  Validate -->|Yes| Index[Extract and index content]
  Index --> Search[Search service]
  Index --> Preview[File preview]
  Search --> Results[Ranked search results]
  Results --> Open[Open selected file]
  Open --> Preview
  Preview --> Markdown[Markdown renderer]
  Preview --> Office[WOPI editor]
  Preview --> Media[Audio and video players]
  Markdown --> Math[MathJax formulas]
  Markdown --> Diagram[Mermaid diagrams]
  Markdown --> Edit[Monaco editor]
  Edit --> Save[Save updated content]
  Save --> Index
\`\`\`

[Open HighClaws](https://highclaws.com)

Inline math: $E = mc^2$
`;

const props = defineProps({
  fileUrl: String,
  filePath: String,
  currentDir: String,
  apiBase: String,
  isReadOnlyContext: Boolean,
  isTutorialContext: Boolean
});

const emit = defineEmits(['has-change']);

const { t, i18next } = useTranslation();
const toast = useToast();
const code = ref('');
const originalCode = ref('');
const renderedHtml = ref('');
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const viewMode = ref('preview'); // 'preview', 'source', or 'split'
const editorOptions = computed(() => ({
  readOnly: props.isReadOnlyContext,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontSize: 14,
  fontFamily: 'Consolas, monospace'
}));
const viewModeOptions = computed(() => {
  const _lang = i18next.language;
  const options = [{ name: t('preview'), value: 'preview' }];
  if (!props.isReadOnlyContext) {
    options.push(
      { name: t('source'), value: 'source' },
      { name: t('split'), value: 'split' }
    );
  }
  return options;
});

let markdownRenderer;
let mermaidPromise;

const renderMermaid = async () => {
  await nextTick();
  const nodes = document.querySelectorAll('.markdown-preview .mermaid:not([data-processed])');
  if (!nodes.length) return;

  mermaidPromise ||= import('mermaid').then(({ default: mermaid }) => mermaid);
  const mermaid = await mermaidPromise;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: document.documentElement.classList.contains('p-dark') ? 'dark' : 'default',
    flowchart: { useMaxWidth: false }
  });
  await mermaid.run({ nodes });
};

const initMarkdownRenderer = async () => {
  markdownRenderer = await createMarkdownMathRenderer({
    mermaid: true,
    imageSrcResolver: (src) => {
      if (src.match(/^(https?:\/\/|\/)/)) return src;

      const basePath = props.currentDir.endsWith('/') ? props.currentDir : props.currentDir + '/';
      const fullPath = (basePath + src).replace(/\/\/+/g, '/');
      return `${props.apiBase}/file/content?path=${encodeURIComponent(fullPath)}`;
    }
  });
};

const renderMarkdown = async () => {
  if (viewMode.value === 'source' || !markdownRenderer) return;
  renderedHtml.value = await markdownRenderer.render(code.value);
  await renderMermaid();
};

const hasChanges = computed(() => {
  return code.value !== originalCode.value;
});

watch(hasChanges, (hasChange) => emit('has-change', hasChange));

const warnBeforeUnload = (e) => {
  // Shows the browser's "Leave site?" dialog.
  if (hasChanges.value) e.preventDefault();
};

const sendPathToNewChat = () => {
  if (!props.filePath) return;
  document.dispatchEvent(new CustomEvent('chat-send-message', {
    detail: { message: props.filePath }
  }));
};

const saveChanges = async () => {
  if (props.isReadOnlyContext || !hasChanges.value || saving.value) return;
  saving.value = true;
  try {
    await axios.put(props.fileUrl, code.value, {
      headers: {
        'Content-Type': 'text/plain'
      }
    });
    originalCode.value = code.value;
    toast.add({ severity: 'success', summary: t('success'), detail: t('saved'), life: 2200 });
  } catch (err) {
    console.error('Failed to save file:', err);
    if (err.response?.data?.code === 'STORAGE_FULL') {
      alert(t('errors.STORAGE_FULL'));
    } else {
      alert(t('file_save_failed'));
    }
  } finally {
    saving.value = false;
  }
};

onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload));

watch(() => props.fileUrl, async () => {
  error.value = '';
  try {
    await initMarkdownRenderer();
    let textData;
    if (import.meta.env.VITE_UI_LAYOUT_DEBUG === 'true') {
      textData = layoutDebugContent;
    } else {
      const res = await axios.get(props.fileUrl, { responseType: 'text' });
      textData = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
    }
    code.value = textData;
    originalCode.value = textData;
    await renderMarkdown();
  } catch (err) {
    console.error(err);
    error.value = t('markdown_load_failed');
  } finally {
    loading.value = false;
  }
}, { immediate: true });

onUnmounted(() => window.removeEventListener('beforeunload', warnBeforeUnload));

watch([code, viewMode], renderMarkdown);

const handleKeyDown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (!props.isReadOnlyContext) saveChanges();
  }
};
</script>

<template>
  <div class="h-full w-full relative bg-gray-900" @keydown="handleKeyDown">
    <div v-if="loading" class="absolute inset-0 flex flex-col items-center justify-center text-gray-400 bg-gray-900 z-10">
      <div class="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
      {{ t('content_loading') }}
    </div>
    <div v-if="error" class="absolute inset-0 flex items-center justify-center text-red-400 bg-gray-900 z-10 flex-col">
      <FileCode2 class="w-16 h-16 mb-4 opacity-50" />
      {{ error }}
    </div>

    <!-- Floating controls -->
    <div v-if="!loading && !error" class="absolute top-4 right-6 z-20 flex items-center space-x-2">
      <Button
        v-if="props.isTutorialContext && !hasChanges && !saving"
        :label="t('send_to_ai')"
        icon="pi pi-send"
        @click="sendPathToNewChat"
        class="shadow-lg"
      />
      <Button
        v-if="!props.isReadOnlyContext && (hasChanges || saving)"
        type="button"
        @click="saveChanges"
        :disabled="saving"
        :loading="saving"
        icon="pi pi-save"
        :label="saving ? t('saving') : t('save')"
        class="shadow-lg"
      />
      <SelectButton
        v-model="viewMode"
        :options="viewModeOptions"
        optionLabel="name"
        optionValue="value"
        :allowEmpty="false"
        class="view-mode-toggle shadow-lg"
      />
    </div>

    <Splitter v-if="viewMode === 'split' && !loading && !error" class="h-full">
      <SplitterPanel class="overflow-hidden">
        <vue-monaco-editor
          v-model:value="code"
          theme="vs-dark"
          language="markdown"
          :options="editorOptions"
          class="h-full w-full"
        />
      </SplitterPanel>
      <SplitterPanel class="overflow-hidden">
        <div class="markdown-preview h-full overflow-auto p-8 md:p-12">
          <div class="max-w-4xl mx-auto markdown-body" v-html="renderedHtml"></div>
        </div>
      </SplitterPanel>
    </Splitter>

    <!-- Preview Mode -->
    <div
      v-if="viewMode === 'preview' && !loading && !error"
      class="markdown-preview h-full w-full overflow-auto p-8 md:p-12"
    >
      <div class="max-w-4xl mx-auto markdown-body" v-html="renderedHtml"></div>
    </div>

    <!-- Source Mode -->
    <vue-monaco-editor
      v-if="viewMode === 'source' && !loading && !error"
      v-model:value="code"
      theme="vs-dark"
      language="markdown"
      :options="editorOptions"
      class="h-full w-full"
    />
  </div>
</template>

<style scoped>
.markdown-body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  line-height: 1.6;
}

.markdown-preview {
  color: var(--p-text-color);
  background: var(--p-content-background);
}

.markdown-body :deep(h1), .markdown-body :deep(h2) {
  border-bottom: 1px solid var(--p-content-border-color);
  padding-bottom: .3em;
  margin-top: 24px;
  margin-bottom: 16px;
  font-weight: 600;
  line-height: 1.25;
}

.markdown-body :deep(h1) { font-size: 2em; }
.markdown-body :deep(h2) { font-size: 1.5em; }
.markdown-body :deep(h3) { font-size: 1.25em; margin-top: 24px; margin-bottom: 16px; font-weight: 600; }

.markdown-body :deep(h4),
.markdown-body :deep(h5),
.markdown-body :deep(h6) {
  margin-top: 24px;
  margin-bottom: 16px;
  font-weight: 600;
}

.markdown-body :deep(hr) {
  margin: 16px 0;
}

.markdown-body :deep(p), .markdown-body :deep(ul), .markdown-body :deep(ol), .markdown-body :deep(blockquote) {
  margin-top: 0;
  margin-bottom: 16px;
}

.markdown-body :deep(ul), .markdown-body :deep(ol) {
  padding-left: 2em;
}

.markdown-body :deep(ul) {
  list-style: disc;
}

.markdown-body :deep(ol) {
  list-style: decimal;
}

.markdown-body :deep(blockquote) {
  padding: 0 1em;
  color: var(--p-text-color);
  background-color: var(--p-surface-100);
  border-left: .25em solid var(--p-content-border-color);
}

.p-dark .markdown-body :deep(blockquote) {
  background-color: var(--p-surface-800);
}

.markdown-body :deep(code) {
  padding: .2em .4em;
  margin: 0;
  font-size: 85%;
  background-color: var(--p-content-hover-background);
  border-radius: 3px;
  font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
}

.markdown-body :deep(pre) {
  padding: 16px;
  overflow: auto;
  font-size: 85%;
  line-height: 1.45;
  background-color: var(--p-content-hover-background);
  border-radius: 3px;
  margin-bottom: 16px;
}

.markdown-body :deep(pre code) {
  color: var(--p-text-color);
  background-color: transparent;
  padding: 0;
}

.markdown-body :deep(.mermaid) {
  overflow-x: auto;
}

.markdown-body :deep(img) {
  display: inline;
  max-width: 100%;
}

.markdown-body :deep(mjx-container:not([display]) > svg) {
  display: inline;
}

.markdown-body :deep(a) {
  color: var(--p-primary-color);
  text-decoration: none;
}

.markdown-body :deep(a:hover) {
  text-decoration: underline;
}

.markdown-body :deep(table) {
  border-spacing: 0;
  border-collapse: collapse;
  margin-top: 0;
  margin-bottom: 16px;
}

.markdown-body :deep(table th), .markdown-body :deep(table td) {
  padding: 6px 13px;
  border: 1px solid var(--p-content-border-color);
}

.markdown-body :deep(table tr) {
  background-color: var(--p-content-background);
  border-top: 1px solid var(--p-content-border-color);
}

@media (max-width: 767px) {
  .view-mode-toggle :deep(.p-togglebutton:nth-child(3)) {
    display: none;
  }
}
</style>
