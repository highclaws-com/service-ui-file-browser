<script setup>
import { ref, computed, watch } from 'vue';
import axios from 'axios';
import { useTranslation } from 'i18next-vue';
import { VueMonacoEditor } from '@guolao/vue-monaco-editor';
import { registerLaTeXLanguage } from 'monaco-latex';
import { registerDiffLanguage, DIFF_THEME } from '../../utils/monacoDiff';
import { FileCode2, Save, Check } from 'lucide-vue-next';

const props = defineProps({
  fileUrl: String,
  language: String,
  isReadOnlyContext: Boolean
});

const emit = defineEmits(['has-change']);

const { t } = useTranslation();

const layoutDebugDiffContent = `From 3f9c2a1e7b4d5c6a8e0f1b2c3d4e5f6a7b8c9d0e Mon Sep 17 00:00:00 2001
From: Dev <dev@example.com>
Date: Mon, 28 Sep 2026 14:02:11 +0800
Subject: [PATCH] retry failed chunk uploads once before erroring

---
 src/upload.js | 9 ++++++---
 1 file changed, 6 insertions(+), 3 deletions(-)

diff --git a/src/upload.js b/src/upload.js
index 83db48f..bf269f4 100644
--- a/src/upload.js
+++ b/src/upload.js
@@ -12,9 +12,12 @@ export const uploadChunk = async (file, index) => {
   const start = index * CHUNK_SIZE;
   const blob = file.slice(start, start + CHUNK_SIZE);
-  const res = await fetch(url, { method: 'PUT', body: blob });
-  if (!res.ok) throw new Error('upload failed');
-  return res;
+  for (let attempt = 0; attempt < 2; attempt++) {
+    const res = await fetch(url, { method: 'PUT', body: blob });
+    if (res.ok) return res;
+  }
+  throw new Error(\`upload failed after retry: chunk \${index}\`);
 };
 
 export const CHUNK_SIZE = 4 * 1024 * 1024;
\\ No newline at end of file
`;

const code = ref('');
const originalCode = ref('');
const loading = ref(true);
const saving = ref(false);
const savedSuccess = ref(false);
const error = ref('');

const extMap = {
  'js': 'javascript',
  'ts': 'typescript',
  'vue': 'html',
  'py': 'python',
  'go': 'go',
  'json': 'json',
  'yaml': 'yaml',
  'yml': 'yaml',
  'sh': 'shell',
  'bash': 'shell',
  'diff': 'diff',
  'patch': 'diff',
  'md': 'markdown',
  'txt': 'plaintext',
  'tsv': 'plaintext',
  'csv': 'plaintext',
  'html': 'html',
  'css': 'css',
  'tex': 'latex',
  'ini': 'ini',
  'xml': 'xml',
  'sql': 'sql',
  'dockerfile': 'dockerfile',
  'rs': 'rust',
  'rb': 'ruby',
  'php': 'php',
  'java': 'java',
  'c': 'c',
  'cpp': 'cpp',
  'h': 'c',
  'hpp': 'cpp',
  'swift': 'swift',
  'kt': 'kotlin',
  'r': 'r',
  'lua': 'lua',
  'pl': 'perl'
};

let customLanguagesRegistered = false;
const handleBeforeMount = (monaco) => {
  if (!customLanguagesRegistered) {
    registerLaTeXLanguage(monaco);
    registerDiffLanguage(monaco);
    customLanguagesRegistered = true;
  }
};

const resolvedLang = extMap[props.language] || 'plaintext';
const resolvedTheme = resolvedLang === 'diff' ? DIFF_THEME : 'vs-dark';

const hasChanges = computed(() => {
  return code.value !== originalCode.value;
});

watch(hasChanges, (hasChange) => emit('has-change', hasChange));

const saveChanges = async () => {
  if (props.isReadOnlyContext || !hasChanges.value || saving.value) return;
  saving.value = true;
  savedSuccess.value = false;
  try {
    // Put raw text to the same fileUrl (which contains ?path=...)
    await axios.put(props.fileUrl, code.value, {
      headers: {
        'Content-Type': 'text/plain'
      }
    });
    originalCode.value = code.value; // Reset changes state
    savedSuccess.value = true;
    
    // Auto-hide the success message after 3 seconds
    setTimeout(() => {
      savedSuccess.value = false;
    }, 3000);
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

watch(() => props.fileUrl, async () => {
  error.value = '';
  try {
    let textData;
    if (import.meta.env.VITE_UI_LAYOUT_DEBUG === 'true' && resolvedLang === 'diff') {
      textData = layoutDebugDiffContent;
    } else {
      const res = await axios.get(props.fileUrl, { responseType: 'text' });
      textData = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
    }
    code.value = textData;
    originalCode.value = textData;
  } catch (err) {
    console.error(err);
    error.value = t('code_load_failed');
  } finally {
    loading.value = false;
  }
}, { immediate: true });

const handleKeyDown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (!props.isReadOnlyContext) saveChanges();
  }
};
</script>

<template>
  <div class="h-full w-full relative" @keydown="handleKeyDown">
    <div v-if="loading" class="absolute inset-0 flex flex-col items-center justify-center text-gray-400 bg-gray-900 z-10">
      <div class="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
      {{ t('syntax_highlighting_loading') }}
    </div>
    <div v-if="error" class="absolute inset-0 flex items-center justify-center text-red-400 bg-gray-900 z-10 flex-col">
      <FileCode2 class="w-16 h-16 mb-4 opacity-50" />
      {{ error }}
    </div>
    
    <!-- Save Action Bar -->
    <div v-if="!props.isReadOnlyContext && !loading && !error && (hasChanges || savedSuccess)" class="absolute top-4 right-6 z-20">
      <button 
        v-if="hasChanges || saving"
        @click="saveChanges" 
        :disabled="saving"
        class="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:opacity-70 text-white rounded shadow-lg transition-colors font-medium text-sm"
      >
        <div v-if="saving" class="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
        <Save v-else class="w-4 h-4 mr-2" />
        {{ saving ? t('saving') : t('save_changes_shortcut', { shortcut: 'Ctrl+S' }) }}
      </button>
      
      <!-- Success indicator -->
      <div 
        v-if="savedSuccess && !hasChanges && !saving" 
        class="flex items-center px-4 py-2 bg-green-600 text-white rounded shadow-lg font-medium text-sm transition-opacity duration-300"
      >
        <Check class="w-4 h-4 mr-2" />
        {{ t('saved') }}
      </div>
    </div>
    
    <vue-monaco-editor
      v-if="!loading && !error"
      v-model:value="code"
      :theme="resolvedTheme"
      :language="resolvedLang"
      :options="{
        readOnly: props.isReadOnlyContext,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        fontSize: 14,
        fontFamily: 'Consolas, monospace'
      }"
      class="h-full w-full"
      @beforeMount="handleBeforeMount"
    />
  </div>
</template>
