<script setup>
import { ref, computed, onMounted } from 'vue';
import { useTranslation } from 'i18next-vue';
import VuePdfEmbed from 'vue-pdf-embed';
import SelectButton from 'primevue/selectbutton';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';

const props = defineProps({
  fileUrl: String
});

const { t, i18next } = useTranslation();

const loading = ref(true);
const pageCount = ref(0);
const pagesPerView = ref(1);
const viewModeOptions = computed(() => {
  const _lang = i18next.language;
  return [
    { name: t('pdf_single_page'), value: 1 },
    { name: t('pdf_two_pages'), value: 2 }
  ];
});
// First visible page, retained when switching between one and two pages.
const spreadStart = ref(1);

const visiblePages = computed(() => {
  const start = spreadStart.value;
  if (pagesPerView.value === 2 && start < pageCount.value) {
    return [start, start + 1];
  } else {
    return [start];
  }
});

const pageLabel = computed(() => {
  const pages = visiblePages.value;
  const total = pageCount.value || '?';
  if (pages.length === 1) return `${pages[0]} / ${total}`;
  return `${pages[0]}–${pages[1]} / ${total}`;
});

const handleDocumentRender = () => {
  loading.value = false;
};

onMounted(() => {
  loading.value = true;
});

const prevSpread = () => {
  spreadStart.value = Math.max(1, spreadStart.value - pagesPerView.value);
};
const nextSpread = () => {
  if (spreadStart.value + pagesPerView.value <= pageCount.value) {
    spreadStart.value += pagesPerView.value;
  }
};

</script>

<template>
  <div class="pdf-viewer h-full w-full bg-gray-100 flex flex-col relative overflow-hidden">

    <!-- Controls Toolbar -->
    <div class="pdf-navigation absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-gray-900/80 backdrop-blur-md px-4 py-2 rounded-full flex items-center shadow-lg border border-gray-700/50">
      <button @click="prevSpread" :disabled="spreadStart <= 1" :aria-label="t('previous_page')" class="p-1 hover:bg-gray-700 rounded transition-colors disabled:opacity-30">
        <ChevronLeft class="w-5 h-5" />
      </button>
      <span class="px-4 font-mono text-sm">{{ pageLabel }}</span>
      <button @click="nextSpread" :disabled="spreadStart + pagesPerView > pageCount" :aria-label="t('next_page')" class="p-1 hover:bg-gray-700 rounded transition-colors disabled:opacity-30">
        <ChevronRight class="w-5 h-5" />
      </button>
    </div>

    <div v-if="!loading" class="absolute top-4 right-6 z-20">
      <SelectButton
        v-model="pagesPerView"
        :options="viewModeOptions"
        optionLabel="name"
        optionValue="value"
        :allowEmpty="false"
        class="view-mode-toggle shadow-lg"
      />
    </div>

    <div v-if="loading" class="absolute inset-0 flex flex-col items-center justify-center gap-4 text-gray-500 bg-gray-100 z-10">
      <div class="animate-spin w-8 h-8 border-4 border-gray-300 border-t-gray-500 rounded-full"></div>
      <span>{{ t('pdf_loading') }}</span>
    </div>

    <!-- PDF Spread Container -->
    <div class="flex-1 overflow-auto bg-gray-200 w-full h-full px-4 py-20 custom-scrollbar">
      <VuePdfEmbed
        :source="props.fileUrl"
        :page="visiblePages"
        @rendered="handleDocumentRender"
        @loaded="pageCount = $event.numPages"
        class="pdf-page"
        :class="{ 'single-page': pagesPerView === 1 }"
      />
    </div>
  </div>
</template>

<style scoped>
.pdf-viewer {
  container-type: inline-size;
}

/* Each rendered page lives inside a child div of VuePdfEmbed */
.pdf-page {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 0.5rem;
}

/* Single page: capped at 56rem (the old max-w-4xl) and centered. */
.pdf-page.single-page {
  grid-template-columns: minmax(0, 56rem);
  justify-content: center;
}

.pdf-page :deep(> div) {
  min-width: 0;
  background: white;
  box-shadow: 0 4px 24px rgb(0 0 0 / 0.15);
}

.pdf-page :deep(canvas) {
  width: 100% !important;
  height: auto !important;
}

/* Viewer 760px or narrower: stack pages, move page navigation to the bottom
   so it does not overlap the view toggle. */
@container (max-width: 760px) {
  .pdf-page {
    grid-template-columns: minmax(0, 1fr);
  }

  .pdf-navigation {
    top: auto;
    bottom: 1rem;
  }
}

.custom-scrollbar::-webkit-scrollbar {
  width: 10px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: #f1f1f1;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 5px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
