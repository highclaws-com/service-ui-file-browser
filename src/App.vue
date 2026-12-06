<template>
  <div class="app-container" @click="handleAppClick">
    <Toast />
    <ConfirmDialog />

    <Toolbar class="header-glass">
      <template #start>
        <div class="title-block">
          <i class="pi pi-folder" />
          <span class="reflected-section-title">{{ t('app_title') }}</span>
        </div>
      </template>
      <template #center>
        <SearchBar v-if="!isReadOnlyContext" />
      </template>
      <template #end>
        <div class="actions-group">
          <ChatDrawer v-if="!isReadOnlyContext" />
          <Button
            :icon="isDark ? 'pi pi-sun' : 'pi pi-moon'"
            text
            rounded
            :aria-label="isDark ? t('light_mode') : t('dark_mode')"
            @click="toggleTheme"
          />
          <Button icon="pi pi-language" text rounded :aria-label="t('language')" @click="onLangClick" />
          <Menu ref="langMenu" :model="langItems" :popup="true" />
        </div>
      </template>
    </Toolbar>

    <main class="main-container">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { usePrimeVue } from 'primevue/config'
import { useTranslation } from 'i18next-vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import ConfirmDialog from 'primevue/confirmdialog'
import Menu from 'primevue/menu'
import Toast from 'primevue/toast'
import Toolbar from 'primevue/toolbar'
import ChatDrawer from './components/ChatDrawer.vue'
import SearchBar from './components/SearchBar.vue'

const { i18next, t } = useTranslation()
const primevue = usePrimeVue()
const route = useRoute()
const isDark = ref(false)
const langMenu = ref()
/*
 * Context  | Chat button | Save file contents | File edit toolbar actions | Send to AI button
 * -------- | ----------- | ------------------ | ------------------------- | -----------------
 * default  | show        | allow              | show                      | hide
 * readonly | hide        | disallow           | hide                      | hide
 * tutorial | show        | allow              | hide                      | show
 */
const isReadOnlyContext = computed(() => route.query.context === 'readonly' || route.query.location === 'bkup')

const langItems = [
  { label: 'English', command: () => i18next.changeLanguage('en-US') },
  { label: 'Deutsch', command: () => i18next.changeLanguage('de-DE') },
  { label: 'Français', command: () => i18next.changeLanguage('fr-FR') },
  { label: '简体中文', command: () => i18next.changeLanguage('zh-CN') },
  { label: '繁體中文', command: () => i18next.changeLanguage('zh-TW') },
  { label: '日本語', command: () => i18next.changeLanguage('ja-JP') },
  { label: '한국어', command: () => i18next.changeLanguage('ko-KR') },
  { label: 'Español', command: () => i18next.changeLanguage('es-ES') },
  { label: 'Português', command: () => i18next.changeLanguage('pt-BR') },
]

watch(() => i18next.language, () => {
  if (i18next.exists('primevue', { returnObjects: true })) {
    const pvLocale = t('primevue', { returnObjects: true })
    if (pvLocale && typeof pvLocale === 'object') {
      primevue.config.locale = { ...primevue.config.locale, ...pvLocale, aria: { ...primevue.config.locale?.aria, ...pvLocale.aria } }
    }
  }
}, { immediate: true })

const onLangClick = (event) => langMenu.value.toggle(event)

const handleAppClick = () => {
  // Fire a global custom event that FileBrowser can listen to
  document.dispatchEvent(new CustomEvent('app-background-click'))
}

const applyTheme = (dark) => {
  document.documentElement.classList.toggle('p-dark', dark)
}

const toggleTheme = () => {
  isDark.value = !isDark.value
  applyTheme(isDark.value)
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

onMounted(() => {
  const queryTheme = new URLSearchParams(window.location.search).get('theme')
  if (queryTheme === 'dark' || queryTheme === 'light') {
    localStorage.setItem('theme', queryTheme)
    isDark.value = queryTheme === 'dark'
  } else {
    const savedTheme = localStorage.getItem('theme')
    isDark.value = savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
  }
  applyTheme(isDark.value)
})
</script>

<style scoped>
.header-glass {
  position: sticky;
  top: 0;
  z-index: 1000;
  width: 100%;
  padding: 0.5rem 1rem;
  border-radius: 0;
  background: color-mix(in srgb, var(--p-surface-0) 60%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-surface-200) 20%, transparent);
  backdrop-filter: blur(12px);
}

.p-dark .header-glass {
  background: color-mix(in srgb, var(--p-surface-900) 60%, transparent);
  border-color: color-mix(in srgb, var(--p-surface-700) 30%, transparent);
}


.title-block {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.title-block i {
  font-size: 1.5rem;
  color: var(--p-primary-500);
}

.reflected-section-title {
  font-size: 1.25rem;
  line-height: 1.75rem;
  font-weight: 700;
  color: var(--p-orange-600);
  letter-spacing: 0.01em;
  padding: 0 0.08em;
  background: linear-gradient(
    to top,
    rgb(234 88 12 / 0.16) 0 42%,
    transparent 42% 100%
  );
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}

.actions-group {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.main-container {
  width: 100%;
  max-width: 1220px;
  margin: 0 auto;
  padding: 1.25rem;
}

@media (max-width: 640px) {
  .header-glass {
    padding: 0.5rem;
  }

  .header-glass :deep(.p-toolbar) {
    flex-wrap: nowrap;
  }

  .header-glass :deep(.p-toolbar-center) {
    flex: 1 1 auto;
    min-width: 0;
  }

  .header-glass :deep(.p-toolbar-end) {
    flex: 0 0 auto;
  }

  .title-block {
    display: none;
  }

  .actions-group {
    gap: 0.25rem;
  }

  .main-container {
    padding: 0.75rem;
  }
}
</style>
