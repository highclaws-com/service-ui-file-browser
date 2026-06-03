<script setup>
import { ref, onMounted, computed, watch } from 'vue';
import axios from 'axios';
import MarkdownIt from 'markdown-it';
import { createMathjaxInstance, mathjax } from '@mdit/plugin-mathjax';
import { VueMonacoEditor } from '@guolao/vue-monaco-editor';
import { FileCode2 } from 'lucide-vue-next';
import { useTranslation } from 'i18next-vue';
import Button from 'primevue/button';
import SelectButton from 'primevue/selectbutton';
import { useToast } from 'primevue/usetoast';

const props = defineProps({
  fileUrl: String,
  filePath: String,
  currentDir: String,
  apiBase: String
});

const { t, i18next } = useTranslation();
const toast = useToast();
const code = ref('');
const originalCode = ref('');
const renderedHtml = ref('');
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const viewMode = ref('preview'); // 'preview' or 'source'
const viewModeOptions = computed(() => {
  const _lang = i18next.language;
  return [
    { name: t('preview'), value: 'preview' },
    { name: t('source'), value: 'source' }
  ];
});

const mathjaxSvgDynamicFiles = import.meta.glob('/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/*.js');

// MathJax's default SVG font loader uses package specifiers that browsers cannot
// resolve after Vite builds, so route those requests to Vite-bundled local chunks.
const configureMathjaxFontLoader = (font) => {
  const loadDynamicFile = font.loadDynamicFile.bind(font);

  font.loadDynamicFile = (dynamic) => {
    const fileName = `${dynamic.file.replace(/\.js$/, '')}.js`;
    const loader = mathjaxSvgDynamicFiles[`/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/${fileName}`];
    if (!loader) return loadDynamicFile(dynamic);

    dynamic.failed = false;
    if (!dynamic.promise) {
      dynamic.promise = loader().catch((err) => {
        dynamic.failed = true;
        console.warn(err);
      });
    }

    return dynamic.promise.then(() => dynamic.setup(font));
  };
};

let md;
let mathjaxInstance;

const createMarkdownRenderer = async () => {
  mathjaxInstance = await createMathjaxInstance({
    output: 'svg',
    delimiters: 'all'
  });
  configureMathjaxFontLoader(mathjaxInstance.documentOptions.OutputJax.font);

  md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
  }).use(mathjax, mathjaxInstance);

  // Custom renderer rule for images to handle relative paths
  const defaultImageRender = md.renderer.rules.image || function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
  };

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const srcIndex = token.attrIndex('src');
    if (srcIndex !== -1) {
      let src = token.attrs[srcIndex][1];
      // Check if it's a relative path (doesn't start with http, https, or /)
      if (!src.match(/^(https?:\/\/|\/)/)) {
        // Clean currentDir and join with relative src
        const basePath = props.currentDir.endsWith('/') ? props.currentDir : props.currentDir + '/';
        const fullPath = (basePath + src).replace(/\/\/+/g, '/');
        token.attrs[srcIndex][1] = `${props.apiBase}/file/content?path=${encodeURIComponent(fullPath)}`;
      }
    }
    return defaultImageRender(tokens, idx, options, env, self);
  };
};

const renderMarkdown = async () => {
  if (viewMode.value !== 'preview' || !md || !mathjaxInstance) return;

  mathjaxInstance.reset();
  const html = md.render(code.value);
  const style = await mathjaxInstance.outputStyle();
  renderedHtml.value = style ? `<style>${style}</style>${html}` : html;
};

const hasChanges = computed(() => {
  return code.value !== originalCode.value;
});

const sendPathToNewChat = () => {
  if (!props.filePath) return;
  document.dispatchEvent(new CustomEvent('chat-send-message', {
    detail: { message: props.filePath }
  }));
};

const saveChanges = async () => {
  if (!hasChanges.value || saving.value) return;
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
    alert('Failed to save file');
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  try {
    await createMarkdownRenderer();
    const res = await axios.get(props.fileUrl, { responseType: 'text' });
    const textData = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
    code.value = textData;
    originalCode.value = textData;
    await renderMarkdown();
  } catch (err) {
    console.error(err);
    error.value = 'Failed to load markdown content.';
  } finally {
    loading.value = false;
  }
});

watch([code, viewMode], renderMarkdown);

const handleKeyDown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    saveChanges();
  }
};
</script>

<template>
  <div class="h-full w-full relative bg-gray-900 flex flex-col" @keydown="handleKeyDown">
    <!-- Toolbar -->
    <div class="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700 shrink-0">
      <div class="flex items-center space-x-1">
        <SelectButton
          v-model="viewMode"
          :options="viewModeOptions"
          optionLabel="name"
          optionValue="value"
          :allowEmpty="false"
        />
      </div>

      <div class="flex items-center space-x-2">
        <Button
          v-if="!hasChanges && !saving"
          :label="t('send_to_ai')"
          icon="pi pi-send"
          @click="sendPathToNewChat"
        />
        <Button
          v-if="hasChanges || saving"
          type="button"
          @click="saveChanges"
          :disabled="saving"
          :loading="saving"
          icon="pi pi-save"
          :label="saving ? t('saving') : t('save')"
        />
      </div>
    </div>

    <!-- Content Area -->
    <div class="flex-1 overflow-hidden relative">
      <div v-if="loading" class="absolute inset-0 flex flex-col items-center justify-center text-gray-400 bg-gray-900 z-10">
        <div class="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
        Loading content...
      </div>
      <div v-if="error" class="absolute inset-0 flex items-center justify-center text-red-400 bg-gray-900 z-10 flex-col">
        <FileCode2 class="w-16 h-16 mb-4 opacity-50" />
        {{ error }}
      </div>

      <!-- Preview Mode -->
      <div
        v-if="viewMode === 'preview' && !loading && !error"
        class="h-full w-full overflow-auto bg-white text-gray-900 p-8 md:p-12"
      >
        <div class="max-w-4xl mx-auto markdown-body" v-html="renderedHtml"></div>
      </div>

      <!-- Source Mode -->
      <vue-monaco-editor
        v-if="viewMode === 'source' && !loading && !error"
        v-model:value="code"
        theme="vs-dark"
        language="markdown"
        :options="{
          readOnly: false,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 14,
          fontFamily: 'Consolas, monospace'
        }"
        class="h-full w-full"
      />
    </div>
  </div>
</template>

<style scoped>
.markdown-body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  line-height: 1.6;
}

.markdown-body :deep(h1), .markdown-body :deep(h2) {
  border-bottom: 1px solid #eaecef;
  padding-bottom: .3em;
  margin-top: 24px;
  margin-bottom: 16px;
  font-weight: 600;
  line-height: 1.25;
}

.markdown-body :deep(h1) { font-size: 2em; }
.markdown-body :deep(h2) { font-size: 1.5em; }
.markdown-body :deep(h3) { font-size: 1.25em; margin-top: 24px; margin-bottom: 16px; font-weight: 600; }

.markdown-body :deep(p), .markdown-body :deep(ul), .markdown-body :deep(ol), .markdown-body :deep(blockquote) {
  margin-top: 0;
  margin-bottom: 16px;
}

.markdown-body :deep(ul), .markdown-body :deep(ol) {
  padding-left: 2em;
}

.markdown-body :deep(blockquote) {
  padding: 0 1em;
  color: #6a737d;
  border-left: .25em solid #dfe2e5;
}

.markdown-body :deep(code) {
  padding: .2em .4em;
  margin: 0;
  font-size: 85%;
  background-color: rgba(27,31,35,.05);
  border-radius: 3px;
  font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
}

.markdown-body :deep(pre) {
  padding: 16px;
  overflow: auto;
  font-size: 85%;
  line-height: 1.45;
  background-color: #f6f8fa;
  border-radius: 3px;
  margin-bottom: 16px;
}

.markdown-body :deep(pre code) {
  background-color: transparent;
  padding: 0;
}

.markdown-body :deep(img) {
  max-width: 100%;
}

.markdown-body :deep(mjx-container:not([display]) > svg) {
  display: inline;
}

.markdown-body :deep(a) {
  color: #0366d6;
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
  border: 1px solid #dfe2e5;
}

.markdown-body :deep(table tr) {
  background-color: #fff;
  border-top: 1px solid #c6cbd1;
}

.markdown-body :deep(table tr:nth-child(2n)) {
  background-color: #f6f8fa;
}
</style>
