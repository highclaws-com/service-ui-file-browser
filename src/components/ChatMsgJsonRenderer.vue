<template>
  <div class="jr">
    <template v-if="isObject">
      <div class="jr-field" v-for="key in Object.keys(value)" :key="key">
        <span class="jr-key">{{ key }}</span>
        <pre>{{ value[key] }}</pre>
      </div>
    </template>
    <template v-else>
      <pre>{{ value }}</pre>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { default: null },
  depth: { type: Number, default: 0 },
  collapsed: { type: Boolean, default: false }
})

const isObject = computed(() => {
  return props.value !== null
    && typeof props.value === 'object'
    && !Array.isArray(props.value)
})
</script>

<style scoped>
.jr {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.jr-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.jr-key {
  color: var(--p-text-muted-color);
  font-size: 0.8125rem;
  font-weight: 700;
}

pre {
  max-width: 100%;
  margin: 0;
  overflow-wrap: break-word;
  word-break: break-word;
  white-space: pre-wrap;
  border-radius: 0.5rem;
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  color: var(--p-text-color);
  padding: 0.5rem;
  font-size: 0.8125rem;
  line-height: 1.5;
}
</style>
