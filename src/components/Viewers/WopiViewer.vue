<script setup>
import { onMounted, ref } from 'vue';
import i18next from 'i18next';
import { useTranslation } from 'i18next-vue';

const props = defineProps({
  file: Object,
  backendBase: String
});

const { t } = useTranslation();

const formRef = ref(null);

const BACKEND_URL = props.backendBase || import.meta.env.VITE_BACKEND_URL || 'http://localhost:8971';
const absoluteBackendUrl = BACKEND_URL.startsWith('http') ? BACKEND_URL : window.location.origin + BACKEND_URL;
const encodeBase64UTF8 = (str) => {
  return btoa(String.fromCharCode.apply(null, new TextEncoder().encode(str)))
    .replace(/\+/g, '-')  /* RFC 4648, i.e., Base64URL */
    .replace(/\//g, '_')  /* RFC 4648, i.e., Base64URL */
    .replace(/=/g, '');   /* in base64 = sign is purely used for padding */
};

const backendWopiUrl = `${absoluteBackendUrl}/wopi/files/${encodeBase64UTF8(props.file.path)}`;

// Our locale -> Collabora `lang` key, from its browser/dist/l10n/localizations.json.
// Collabora has no region variants for these languages: 'de-DE' -> 'de'.
// Chinese and Portuguese keep their region: 'zh-TW' (Traditional), 'pt-BR'.
const COLLABORA_LANGS = {
  'en-US': 'en-US',
  'de-DE': 'de',
  'fr-FR': 'fr',
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-TW',
  'ja-JP': 'ja',
  'ko-KR': 'ko',
  'es-ES': 'es',
  'pt-BR': 'pt-BR',
};
// resolvedLanguage is the locale the UI is shown in, always one of the keys
// above: 'de-DE' -> 'de-DE', but unsupported 'de-AT' or 'it-IT' -> 'en-US'.
const collaboraLang = COLLABORA_LANGS[i18next.resolvedLanguage];

const wopiServerURL = ref('');
const wopiToken = ref('');
const isConfigured = ref(false);

onMounted(async () => {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}/wopi-token`, { cache: 'no-store' });
    const data = await response.json();
    wopiToken.value = data.token || '';
    wopiServerURL.value = `${data.serverUrl}/browser/dist/cool.html?lang=${collaboraLang}&WOPISrc=`;
  } catch (err) {
    console.error('Failed to load WOPI token', err);
  }

  setTimeout(() => {
    isConfigured.value = true;
    formRef.value?.submit();
  }, 100);
});
</script>

<template>
  <div class="h-full w-full bg-gray-100 relative">
    <form
      ref="formRef"
      id="office_form"
      name="office_form"
      target="office_frame"
      :action="wopiServerURL + encodeURIComponent(backendWopiUrl)"
      method="post"
      class="hidden"
    >
      <input name="access_token" :value="wopiToken" type="hidden" />
      <input name="access_token_ttl" value="0" type="hidden" />
    </form>

    <div v-if="!isConfigured" class="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
      <div class="text-center text-gray-600">
        <div class="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
        <p>{{ t('wopi_connecting') }}</p>
      </div>
    </div>

    <iframe
      v-show="isConfigured"
      name="office_frame"
      class="w-full h-full border-none bg-white"
      allowfullscreen
    ></iframe>
  </div>
</template>
