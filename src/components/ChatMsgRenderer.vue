<script setup>
import { ref, watch } from 'vue';
import { getChatMarkdownRenderer } from '../utils/markdownRenderer';

const props = defineProps({
  source: {
    type: String,
    default: ''
  }
});

const html = ref('');
let renderRequest = 0;

const renderSource = async () => {
  const requestId = ++renderRequest;
  const renderer = await getChatMarkdownRenderer();
  const rendered = await renderer.render(props.source);
  if (requestId === renderRequest) html.value = rendered;
};

watch(() => props.source, renderSource, { immediate: true });
</script>

<template>
  <div class="chat-msg-renderer" v-html="html" />
</template>

<style scoped>
.chat-msg-renderer :deep(mjx-container:not([display]) > svg) {
  display: inline;
}
</style>
