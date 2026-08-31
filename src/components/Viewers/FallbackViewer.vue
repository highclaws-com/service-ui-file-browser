<script setup>
import { FileQuestion, Download } from 'lucide-vue-next';
import { useTranslation } from 'i18next-vue';

const props = defineProps({
  fileUrl: String,
  file: Object
});

const { t } = useTranslation();
</script>

<template>
  <div class="h-full w-full bg-gray-900 flex flex-col items-center justify-center text-gray-400">
    <FileQuestion class="w-24 h-24 mb-6 opacity-50" />
    <h3 class="text-xl font-medium text-white mb-2">{{ t('preview_unavailable') }}</h3>
    <p class="text-gray-500 mb-8 max-w-sm text-center">
      {{ t('preview_format_unsupported', { extension: file.name.split('.').pop() }) }}
    </p>
    
    <a :href="fileUrl" target="_blank" download class="flex items-center px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-colors shadow-lg shadow-blue-900/20">
      <Download class="w-5 h-5 mr-2" />
      {{ t('download_file') }}
    </a>
  </div>
</template>
