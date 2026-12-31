<template>
  <Button
    text
    rounded
    :aria-label="t('sessions_title')"
    :title="t('sessions_title')"
    @click="visible = true"
  >
    <Avatar v-bind="assistantAvatar" shape="circle" aria-hidden="true" />
    <i class="pi pi-comment" aria-hidden="true" />
  </Button>

  <Teleport to="body">
    <Button
      icon="pi pi-chevron-left"
      class="chat-drawer-edge-btn"
      :aria-label="t('sessions_title')"
      :title="t('sessions_title')"
      @click="visible = true"
    />
  </Teleport>

    <Drawer
      v-model:visible="visible"
      position="right"
      class="file-browser-chat-drawer"
      :baseZIndex="2000"
      :style="{ width: 'min(100vw, 36rem)' }"
    >
    <template #header>
      <div class="chat-drawer-header">
        <Button
          type="button"
          icon="pi pi-ellipsis-v"
          text
          rounded
          aria-haspopup="true"
          aria-controls="chat_session_menu"
          @click="toggleSessionMenu"
        />
        <Menu ref="sessionMenu" id="chat_session_menu" :model="sessionMenuItems" :popup="true">
          <template #item="{ item, props }">
            <a v-bind="props.action" class="chat-session-menu-item">
              <span v-if="item.icon" :class="item.icon" />
              <span class="chat-session-menu-text">
                <span class="chat-session-menu-title">{{ item.label }}</span>
                <span v-if="item.timeLabel" class="chat-session-menu-time">{{ item.timeLabel }}</span>
              </span>
            </a>
          </template>
        </Menu>
        <span class="chat-session-title">{{ currentSessionTitle }}</span>
      </div>
    </template>

    <section class="ai-session-panel" :aria-label="t('sessions_title')">
      <div ref="scrollArea" class="message-list" :class="{ 'message-list-empty': activeChat.messages.length === 0 }">
        <img
          v-if="activeChat.messages.length === 0"
          :src="sessionPlaceholder"
          :alt="t('sessions_title')"
          class="chat-placeholder-image"
        />
        <article v-for="(message, messageIndex) in activeChat.messages" :key="message.id" class="message" :class="`message-${message.role}`">
          <Avatar
            v-if="message.role !== 'user'"
            v-bind="assistantAvatar"
            shape="circle"
            class="message-avatar assistant-avatar"
          />
          <div class="message-stack">
            <template v-for="part in message.parts" :key="part.id">
              <div v-if="part.type === 'text' && hasVisibleText(part.text)" class="message-bubble">
                <ChatMsgRenderer class="message-text" :source="cleanText(part.text)" />
              </div>

              <Panel v-else-if="part.type === 'tool'" class="tool-bubble" toggleable collapsed>
                <template #header>
                  <div class="tool-heading">
                    <i class="pi pi-wrench" aria-hidden="true" />
                    <span>{{ part.name || t('chat_tool_fallback') }}</span>
                    <Tag v-if="part.status !== 'completed'" :value="toolState(part.status)" :severity="toolSeverity(part.status)" rounded />
                  </div>
                </template>

                <Panel v-if="part.input !== undefined" :header="t('chat_tool_input')" class="tool-section">
                  <div class="json-block"><ChatMsgJsonRenderer :value="part.input" /></div>
                </Panel>

                <Panel v-if="part.output !== undefined" :header="t('chat_tool_output')" class="tool-section">
                  <div class="json-block"><ChatMsgJsonRenderer :value="part.output" /></div>
                </Panel>
              </Panel>
            </template>

            <div
              v-if="isActiveChatStreaming
                && messageIndex === activeChat.messages.length - 1
                && !messageHasVisibleText(message)"
              class="message-bubble streaming-placeholder"
              aria-live="polite"
            >
              <span class="dotdotdot" aria-hidden="true"><i></i><i></i><i></i></span>
            </div>
          </div>
          <Avatar
            v-if="message.role === 'user'"
            :image="userAvatar"
            shape="circle"
            class="message-avatar user-avatar"
          />
        </article>

        <Message v-if="activeChat.error" severity="error" icon="pi pi-exclamation-triangle" closable @close="activeChat.error = ''">
          <span class="error-text">{{ activeChat.error }}</span>
        </Message>
      </div>

      <form class="composer" @submit.prevent="sendMessage">
        <Textarea
          ref="composerInput"
          v-model="activeChat.input"
          fluid
          autoResize
          rows="1"
          :disabled="!isActiveChatReady"
          :placeholder="t('chat_placeholder')"
          @keydown.enter.exact.prevent="sendMessage"
        />
        <Button
          :label="isActiveChatStreaming ? t('chat_stop') : t('chat_send')"
          :icon="isActiveChatStreaming ? 'pi pi-stop-circle' : 'pi pi-send'"
          :severity="isActiveChatStreaming ? 'danger' : 'primary'"
          :type="isActiveChatStreaming ? 'button' : 'submit'"
          :disabled="!isActiveChatStreaming && (!isActiveChatReady || !activeChat.input.trim())"
          :loading="!isRendererReady || activeChat.loading"
          @click="activeChat.controller?.abort()"
        />
      </form>
    </section>
  </Drawer>
</template>

<script setup>
import { createParser } from 'eventsource-parser'
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/de'
import 'dayjs/locale/es'
import 'dayjs/locale/ko'
import 'dayjs/locale/pt-br'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/zh-tw'
import 'dayjs/locale/fr'
import 'dayjs/locale/ja'
import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import Menu from 'primevue/menu'
import Message from 'primevue/message'
import Panel from 'primevue/panel'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import { avatarProps } from './agentAvatar.js'
import ChatMsgJsonRenderer from './ChatMsgJsonRenderer.vue'
import sessionPlaceholder from '../assets/session-placeholder.png'

let chatMsgRendererPromise
let chatMsgRendererWarmupPromise
const loadChatMsgRendererOnce = () => {
  chatMsgRendererPromise ||= import('./ChatMsgRenderer.vue')
  return chatMsgRendererPromise
}
const isRendererReady = ref(false)
const isActiveChatStreaming = computed(() => Boolean(activeChat.value.controller))
const isActiveChatReady = computed(() => {
  return isRendererReady.value
    && !isActiveChatStreaming.value
    && !activeChat.value.loading
    && activeChat.value.loaded
})

const warmupChatMsgRendererOnce = () => {
  chatMsgRendererWarmupPromise ||= Promise.all([
    loadChatMsgRendererOnce(),
    import('../utils/markdownRenderer').then(({ getChatMarkdownRenderer }) => {
      return getChatMarkdownRenderer().then((renderer) => {
        return renderer.render('Markdown warmup: **bold**, [link](https://example.com), and $\\mathbf{E}=mc^2 + \\alpha + \\mathbb{R}$.')
      })
    })
  ]).finally(() => {
    isRendererReady.value = true
  })
  return chatMsgRendererWarmupPromise
}
const ChatMsgRenderer = defineAsyncComponent(loadChatMsgRendererOnce)

dayjs.extend(relativeTime)

const props = defineProps({
  apiKey: {
    type: String,
    default: import.meta.env.VITE_HERMES_API_KEY || 'hermes-api-server-key'
  },
  model: {
    type: String,
    default: import.meta.env.VITE_HERMES_MODEL || 'hermes-agent'
  },
  apiBase: {
    type: String,
    default: import.meta.env.VITE_HERMES_API_BASE || '/openai-endpoint'
  }
})

const { t, i18next } = useTranslation()

watch(() => i18next?.language, (lang) => {
  if (lang === 'de-DE') dayjs.locale('de')
  else if (lang === 'fr-FR') dayjs.locale('fr')
  else if (lang === 'zh-CN') dayjs.locale('zh-cn')
  else if (lang === 'zh-TW') dayjs.locale('zh-tw')
  else if (lang === 'ja-JP') dayjs.locale('ja')
  else if (lang === 'ko-KR') dayjs.locale('ko')
  else if (lang === 'es-ES') dayjs.locale('es')
  else if (lang === 'pt-BR') dayjs.locale('pt-br')
  else dayjs.locale('en')
}, { immediate: true })

const visible = ref(false)
const createChat = (sessionId = null) => reactive({
  sessionId,
  conversationId: sessionId,
  messages: [],
  input: '',
  error: '',
  controller: null,
  loading: false,
  loaded: !sessionId
})
// Retain each visited chat's transcript and request for this drawer's lifetime.
const chats = reactive(new Map())
const activeChat = ref(createChat())
const scrollArea = ref(null)
const sessions = ref([])
const sessionMenu = ref(null)
const composerInput = ref(null)
const defaultAgentName = ref('')
const assistantAvatar = computed(() => avatarProps(defaultAgentName.value || t('default_agent')))
const userAvatar = new URL('/auth/avatar', import.meta.env.VITE_CONSOLE_SANDBOX_URL).href
let nextId = 0

watch(visible, (isVisible) => {
  if (isVisible) warmupChatMsgRendererOnce().catch(console.error)
})


const recentSessions = computed(() => sessions.value.slice(0, 5))

const currentSessionTitle = computed(() => {
  const activeSession = sessions.value.find((session) => session.id === activeChat.value.sessionId)
  return activeSession?.preview || activeSession?.title || t('chat_new')
})

const truncateSessionTitle = (session) => {
  const title = session.preview || session.title || session.id
  return title.length > 48 ? `${title.slice(0, 47)}...` : title
}

const sessionMenuItems = computed(() => {
  const items = [
    { label: t('chat_new'), icon: 'pi pi-plus', command: () => { activeChat.value = createChat() } }
  ]

  if (recentSessions.value.length) {
    items.push({ separator: true })
    items.push(...recentSessions.value.map((session) => ({
      label: truncateSessionTitle(session),
      timeLabel: session.last_active ? dayjs.unix(session.last_active).fromNow() : '',
      icon: chats.get(session.id)?.controller
        ? 'pi pi-circle-fill streaming-session-dot'
        : 'pi pi-history',
      command: () => loadSession(session.id)
    })))
  } else {
    items.push({ label: t('chat_no_recent_sessions'), icon: 'pi pi-info-circle', disabled: true })
  }

  return items
})

const uid = (prefix) => {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`
  }

  nextId += 1
  return `${prefix}_${Date.now().toString(36)}_${nextId.toString(36)}`
}

const safeJsonParse = (value) => {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const parseMaybeJson = (value) => {
  if (typeof value !== 'string') return value
  return safeJsonParse(value) ?? value
}

const parseToolOutput = (output) => {
  if (!Array.isArray(output)) return parseMaybeJson(output)

  const text = output
    .map((part) => part?.text || part?.output_text || '')
    .filter(Boolean)
    .join('\n')

  return parseMaybeJson(text || output)
}

const cleanText = (text) => {
  return String(text ?? '').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
}

const hasVisibleText = (text) => {
  return cleanText(text).trim().length > 0
}

const messageHasVisibleText = (message) => {
  return message.parts.some((part) => part.type === 'text' && hasVisibleText(part.text))
}

const toolState = (status) => {
  if (status === 'running') return t('chat_tool_status_running')
  if (status === 'completed') return t('chat_tool_status_completed')
  if (status === 'failed') return t('chat_tool_status_failed')
  return status || t('chat_tool_fallback')
}

const toolSeverity = (status) => {
  if (status === 'running') return 'info'
  if (status === 'completed') return 'success'
  if (status === 'failed') return 'danger'
  return 'secondary'
}

const isNearBottom = () => {
  const el = scrollArea.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 96
}

const snapToBottom = async () => {
  await nextTick()
  const el = scrollArea.value
  if (el) el.scrollTop = el.scrollHeight
}

// Scroll to the newest message only when it belongs to the chat being viewed.
const autoSnap = (chat) => {
  if (chat !== activeChat.value || !isNearBottom()) return
  snapToBottom()
}

const addMessage = (chat, role, parts) => {
  const message = {
    id: uid('message'),
    role,
    parts: parts.map((part) => ({ id: uid(part.type), ...part }))
  }
  chat.messages.push(message)
  autoSnap(chat)
  return chat.messages[chat.messages.length - 1]
}

const upsertToolPart = (message, callId, patch) => {
  const id = callId || uid('tool')
  let part = message.parts.find((entry) => entry.type === 'tool' && entry.callId === id)
  if (!part) {
    part = { id: uid('tool'), type: 'tool', callId: id, status: 'running' }
    message.parts.push(part)
  }
  Object.assign(part, patch)
}

const appendTextDelta = (chat, message, data) => {
  const lastPart = message.parts[message.parts.length - 1]
  if (lastPart?.type === 'text') {
    lastPart.text += data.delta
  } else {
    message.parts.push({
      id: uid('text'),
      type: 'text',
      text: data.delta
    })
  }
  autoSnap(chat)
}

const upsertStreamOutputPart = (chat, message, patch) => {
  const part = message.parts.find((entry) => entry.type === 'tool' && entry.callId === patch.callId)
  if (part) {
    Object.assign(part, patch)
  } else {
    message.parts.push({
      id: uid('tool'),
      type: 'tool',
      ...patch
    })
  }
  autoSnap(chat)
}

const handleOutputItem = (eventType, data, assistantMessage, chat) => {
  const item = data.item
  if (!item || item.type === 'message') return

  if (item.type === 'function_call') {
    upsertStreamOutputPart(chat, assistantMessage, {
      callId: item.call_id || item.id,
      name: item.name,
      status: item.status === 'completed' ? 'completed' : 'running',
      input: parseMaybeJson(item.arguments)
    })
  }

  if (item.type === 'function_call_output') {
    upsertStreamOutputPart(chat, assistantMessage, {
      callId: item.call_id || item.id,
      status: item.status === 'failed' ? 'failed' : 'completed',
      output: parseToolOutput(item.output)
    })
    if (eventType === 'response.output_item.done') {
      document.dispatchEvent(new CustomEvent('file-browser-refresh'))
    }
  }
}

const handleResponsesEvent = (eventType, rawData, assistantMessage, chat) => {
  const data = safeJsonParse(rawData)
  if (!data) return

  if (eventType === 'response.output_text.delta' && data.delta) {
    appendTextDelta(chat, assistantMessage, data)
    return
  }

  if (eventType === 'response.output_item.added' || eventType === 'response.output_item.done') {
    handleOutputItem(eventType, data, assistantMessage, chat)
    return
  }

  if (eventType === 'response.failed') {
    console.error('AI response failed:', data.error || data)
    chat.error = t('chat_response_failed')
  }
}

const readResponsesStream = async (body, assistantMessage, chat) => {
  const decoder = new TextDecoder()
  const parser = createParser({
    onEvent: (event) => handleResponsesEvent(event.event, event.data, assistantMessage, chat)
  })
  const reader = body.getReader()

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      parser.feed(decoder.decode(value, { stream: true }))
    }

    parser.feed(decoder.decode())
  } finally {
    reader.releaseLock()
  }
}

const fetchSessions = async () => {
  try {
    const res = await fetch(`${props.apiBase}/api/sessions?source=api_server&limit=5`, {
      headers: { Authorization: `Bearer ${props.apiKey}` }
    })
    if (!res.ok) return
    const data = await res.json()
    sessions.value = data.data || []
  } catch {
    sessions.value = []
  }
}

const loadSession = async (sessionId) => {
  let chat = chats.get(sessionId)
  if (!chat) {
    chat = createChat(sessionId)
    chats.set(sessionId, chat)
  }
  activeChat.value = chat
  snapToBottom()
  if (chat.loaded || chat.loading) return
  chat.loading = true
  chat.error = ''

  try {
    const res = await fetch(`${props.apiBase}/api/sessions/${sessionId}/messages`, {
      headers: { Authorization: `Bearer ${props.apiKey}` }
    })
    if (!res.ok) throw new Error(`Failed to load session: ${res.status}`)
    const data = await res.json()

    let currentAssistantMessage = null

    for (const msg of data.data || []) {
      if (msg.role === 'user') {
        const text = typeof msg.content === 'string' ? msg.content : ''
        if (text) addMessage(chat, 'user', [{ type: 'text', text }])
        currentAssistantMessage = null
      } else if (msg.role === 'assistant') {
        const parts = []
        const text = typeof msg.content === 'string' ? msg.content : ''
        if (text) parts.push({ type: 'text', text })

        if (msg.tool_calls) {
          for (const tc of msg.tool_calls) {
            parts.push({
              type: 'tool',
              callId: tc.id,
              name: tc.function?.name,
              status: 'running',
              input: parseMaybeJson(tc.function?.arguments)
            })
          }
        }
        currentAssistantMessage = addMessage(chat, 'assistant', parts)
      } else if (msg.role === 'tool' && currentAssistantMessage) {
        upsertToolPart(currentAssistantMessage, msg.tool_call_id, {
          status: 'completed',
          output: parseToolOutput(msg.content)
        })
      }
    }
    chat.loaded = true
  } catch (e) {
    console.error('Failed to load chat session:', e)
    chat.messages = []
    chat.error = t('chat_session_load_failed')
  } finally {
    chat.loading = false
  }
}

const handleExternalSendMessage = async (event) => {
  const message = String(event.detail?.message || '').trim()
  visible.value = true

  if (!message) {
    activeChat.value.error = t('chat_empty_message')
    return
  }

  await warmupChatMsgRendererOnce()

  const chat = createChat()
  chat.input = message
  activeChat.value = chat
  await sendMessage()
}

const sendMessage = async () => {
  const chat = activeChat.value
  const text = chat.input.trim()
  if (!text || !isActiveChatReady.value) return

  addMessage(chat, 'user', [{ type: 'text', text }])
  const assistantMessage = addMessage(chat, 'assistant', [])

  chat.input = ''
  chat.error = ''
  const controller = new AbortController()
  chat.controller = controller

  try {
    if (!chat.conversationId) {
      chat.conversationId = uid('conv')
    }
    chats.set(chat.sessionId || chat.conversationId, chat)

    const body = {
      model: props.model,
      stream: true,
      store: true,
      input: [{ role: 'user', content: text }],
      conversation: chat.conversationId
    }

    const response = await fetch(`${props.apiBase}/v1/responses`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${props.apiKey}`
      },
      body: JSON.stringify(body)
    })

    if (!response.ok || !response.body) {
      throw new Error(await response.text() || `API request failed with ${response.status}`)
    }

    const sessionId = response.headers.get('X-Hermes-Session-Id')
    if (sessionId) {
      chats.delete(chat.sessionId || chat.conversationId)
      chat.sessionId = sessionId
      chats.set(sessionId, chat)
    }

    await readResponsesStream(response.body, assistantMessage, chat)
  } catch (requestError) {
    if (requestError.name !== 'AbortError') {
      console.error('AI request failed:', requestError)
      chat.error = t('chat_response_failed')
    }
  } finally {
    if (assistantMessage.parts.length === 0) {
      chat.messages = chat.messages.filter((message) => message.id !== assistantMessage.id)
    }
    chat.controller = null
    void fetchSessions()
    // The composer textarea is disabled during the turn, which drops focus.
    // Refocus it only if this chat is still shown; when the drawer is closed
    // the textarea is unmounted and composerInput is null.
    if (activeChat.value === chat) {
      await nextTick()
      composerInput.value?.$el.focus()
    }
  }
}

const loadAssistantAvatar = async () => {
  try {
    const res = await fetch('/mgr/api/v1/agents')
    if (!res.ok) throw new Error(`Failed to load agents: ${res.status}`)
    const { agents } = await res.json()
    defaultAgentName.value = agents.find(agent => agent.id === 'default')?.display_name
  } catch (error) {
    console.error('Failed to load assistant avatar:', error)
  }
}

const toggleSessionMenu = (event) => {
  fetchSessions()
  sessionMenu.value.toggle(event)
}

watch(visible, (isVisible) => {
  if (isVisible) {
    fetchSessions()
  }
})

onMounted(() => {
  fetchSessions()
  loadAssistantAvatar()
  document.addEventListener('chat-send-message', handleExternalSendMessage)
})

onUnmounted(() => {
  document.removeEventListener('chat-send-message', handleExternalSendMessage)
  for (const chat of chats.values()) chat.controller?.abort()
})
</script>

<style scoped>
:global(.file-browser-chat-drawer .p-drawer-content) {
  padding: 0;
  overflow: hidden;
  background: transparent;
}

:global(.file-browser-chat-drawer) {
  --chat-bubble-user-bg: var(--p-primary-50);
  --chat-bubble-user-color: var(--p-primary-800);
  --chat-bubble-assistant-bg: var(--p-content-hover-background);
  --chat-bubble-assistant-color: var(--p-text-color);
  background-image: url('../assets/stars.png');
  background-size: cover;
  background-repeat: no-repeat;
  background-position: center;
  background-color: var(--p-sky-300);
}

:global(html.p-dark .file-browser-chat-drawer) {
  --chat-bubble-user-bg: var(--p-primary-900);
  --chat-bubble-user-color: var(--p-primary-100);
  background-color: var(--p-blue-950);
}

:global(.file-browser-chat-drawer .p-drawer-header) {
  border-bottom: 1px solid var(--p-toolbar-border-color);
  background: var(--p-toolbar-background);
}

:global(#chat_session_menu .p-menu-item-label) {
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(#chat_session_menu .chat-session-menu-item) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:global(#chat_session_menu .chat-session-menu-text) {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

:global(#chat_session_menu .chat-session-menu-title) {
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(#chat_session_menu .chat-session-menu-time) {
  color: var(--p-text-muted-color);
  font-size: 0.75rem;
}

:global(#chat_session_menu .streaming-session-dot) {
  color: var(--p-green-500);
  font-size: 0.625rem;
}

.chat-drawer-edge-btn {
  position: fixed;
  top: 50%;
  right: 0;
  z-index: 1200;
  width: 1.25rem;
  height: 3rem;
  border-radius: var(--p-border-radius-md) 0 0 var(--p-border-radius-md);
  transform: translateY(-50%);
}

.chat-drawer-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.chat-session-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.ai-session-panel {
  display: grid;
  grid-template-rows: 1fr auto;
  height: 100%;
  min-height: 0;
  background: transparent;
}

.message-list {
  min-height: 0;
  overflow-y: auto;
  padding: 1rem;
}

.message-list.message-list-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.chat-placeholder-image {
  display: block;
  max-width: 350px;
  width: 100%;
  height: auto;
  object-fit: contain;
  opacity: 0.3;
}

.message {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  margin: 0.625rem 0;
}

.message-user {
  justify-content: flex-end;
}

.message-assistant,
.message-system {
  justify-content: flex-start;
}

.message-stack {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-width: 86%;
}

.message-avatar {
  flex: 0 0 auto;
}

.assistant-avatar {
  background: var(--chat-bubble-assistant-bg);
  color: var(--chat-bubble-assistant-color);
}

.user-avatar {
  background: var(--p-primary-50);
  color: var(--p-primary-800);
}

.p-dark .user-avatar {
  background: var(--p-primary-800);
  color: var(--p-primary-50);
}

.message-bubble {
  align-self: flex-start;
  max-width: 100%;
  border-radius: 0.75rem;
  padding: 0.625rem 0.75rem;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  box-shadow: var(--p-card-shadow);
}

.message-user .message-bubble {
  background: var(--chat-bubble-user-bg);
  color: var(--chat-bubble-user-color);
  border: 1px solid var(--p-primary-200);
}

.message-assistant .message-bubble,
.message-system .message-bubble {
  background: var(--chat-bubble-assistant-bg);
  color: var(--chat-bubble-assistant-color);
  border: 1px solid var(--p-surface-300);
}

.p-dark .message-bubble {
  border-color: var(--p-surface-700);
}

.p-dark .message-user .message-bubble {
  border-color: var(--p-primary-700);
}

.message-text {
  margin: 0;
  white-space: normal;
}

.streaming-placeholder {
  display: inline-flex;
  align-items: center;
  min-height: 1.5rem;
}

.streaming-placeholder .dotdotdot {
  display: inline-flex;
  gap: 0.25rem;
  line-height: 1;
}

.streaming-placeholder .dotdotdot i {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.3;
  animation: streaming-dot-pulse 1.2s infinite ease-in-out;
}

.streaming-placeholder .dotdotdot i:nth-child(2) {
  animation-delay: 0.15s;
}

.streaming-placeholder .dotdotdot i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes streaming-dot-pulse {
  0%, 60%, 100% { opacity: 0.3; transform: scale(0.85); }
  30% { opacity: 1; transform: scale(1); }
}

.tool-bubble {
  overflow: hidden;
  font-size: 0.875rem;
}

.tool-bubble :deep(.p-panel-header) {
  padding: 0.375rem 0.5rem;
}

.tool-bubble :deep(.p-panel-content) {
  padding: 0.375rem 0.5rem;
}

.tool-heading {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  width: 100%;
  color: var(--p-text-color);
  font-weight: 600;
}

.tool-section {
  margin-top: 0.375rem;
  overflow: hidden;
}

.tool-section :deep(.p-panel-header) {
  padding: 0.25rem 0.5rem;
}

.tool-section :deep(.p-panel-content) {
  padding: 0.375rem 0.5rem;
}

.json-block,
.jr :deep(pre) {
  overflow-wrap: break-word;
  word-break: break-word;
  white-space: pre-wrap;
}

.json-block {
  margin: 0.25rem 0 0;
}

.error-text {
  display: block;
  margin-top: 0.25rem;
}

.composer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  border-top: 1px solid var(--p-toolbar-border-color);
  background: var(--p-toolbar-background);
  padding: 0.625rem;
}

.p-dark .composer {
  border-color: var(--p-toolbar-border-color);
}

.composer :deep(textarea) {
  width: 100%;
  max-height: 8rem;
  resize: none;
}

@media (max-width: 640px) {
  .message-list {
    padding: 0.75rem;
  }

  .message-stack {
    max-width: 92%;
  }

  .composer {
    padding: 0.5rem;
  }
}
</style>
