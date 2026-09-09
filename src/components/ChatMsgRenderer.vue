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
.chat-msg-renderer {
  overflow-wrap: anywhere;
}

.chat-msg-renderer :deep(p) {
  margin: 0 0 0.5rem;
}

.chat-msg-renderer :deep(p:last-child) {
  margin-bottom: 0;
}

.chat-msg-renderer :deep(hr) {
  margin: 0.5rem 0;
}

.chat-msg-renderer :deep(ul),
.chat-msg-renderer :deep(ol) {
  padding-left: 1.25rem;
}

.chat-msg-renderer :deep(ul) {
  list-style: disc;
}

.chat-msg-renderer :deep(ol) {
  list-style: decimal;
}

.chat-msg-renderer :deep(table) {
  display: block;
  width: max-content;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}

.chat-msg-renderer :deep(th),
.chat-msg-renderer :deep(td) {
  border: 1px solid currentColor;
  padding: 0.25rem 0.5rem;
  white-space: nowrap;
}

.chat-msg-renderer :deep(a) {
  color: var(--p-primary-color);
  text-decoration: underline;
  text-underline-offset: 0.15em;
}

.chat-msg-renderer :deep(h1),
.chat-msg-renderer :deep(h2),
.chat-msg-renderer :deep(h3),
.chat-msg-renderer :deep(h4),
.chat-msg-renderer :deep(h5),
.chat-msg-renderer :deep(h6) {
  margin: 0.75rem 0 0.35rem;
  font-weight: 700;
  line-height: 1.25;
}

.chat-msg-renderer :deep(h1) { font-size: 1.35em; }
.chat-msg-renderer :deep(h2) { font-size: 1.2em; }
.chat-msg-renderer :deep(h3) { font-size: 1.1em; }

.chat-msg-renderer :deep(blockquote) {
  margin: 0.5rem 0;
  padding-left: 0.75rem;
  border-left: 3px solid var(--p-surface-400);
  color: var(--p-text-muted-color);
}

.chat-msg-renderer :deep(code) {
  font-family: SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 0.875em;
}

.chat-msg-renderer :deep(:not(pre) > code) {
  padding: 0.125rem 0.25rem;
  border-radius: 0.25rem;
  background: color-mix(in srgb, currentColor 10%, transparent);
}

.chat-msg-renderer :deep(pre) {
  overflow: auto;
  margin: 0.5rem 0;
  padding: 0.625rem;
  border-radius: 0.5rem;
  background: color-mix(in srgb, currentColor 8%, transparent);
}

.chat-msg-renderer :deep(pre code) {
  padding: 0;
  background: transparent;
}

.chat-msg-renderer :deep(img) {
  display: inline;
  max-width: 100%;
  height: auto;
}

.chat-msg-renderer :deep(mjx-container[display]) {
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
}

.chat-msg-renderer :deep(mjx-container:not([display]) > svg) {
  display: inline;
}
</style>
