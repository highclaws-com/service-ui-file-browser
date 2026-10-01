<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import Artplayer from 'artplayer';
import Hls from 'hls.js';

const props = defineProps({
  fileUrl: String,
  type: String,
  subtitle: Object
});

// `pip`: true when the video moves into the floating PiP window, false when it leaves.
const emit = defineEmits(['pip']);

const artRef = ref(null);
let art = null;
let hls = null;
let lastTap = { side: null, time: 0 };
const SEEK_BACKWARD_SECONDS = 15;
const SEEK_FORWARD_SECONDS = 15;
const DOUBLE_TAP_MS = 400;

const seekRelative = (seconds) => {
  const video = art?.video;
  if (!video) return;

  const nextTime = Math.max(video.currentTime + seconds, 0);
  video.currentTime = Number.isFinite(video.duration)
    ? Math.min(nextTime, video.duration)
    : nextTime;
};

const handleTapZone = (side) => {
  const now = Date.now();
  if (lastTap.side === side && now - lastTap.time <= DOUBLE_TAP_MS) {
    seekRelative(side === 'left' ? -SEEK_BACKWARD_SECONDS : SEEK_FORWARD_SECONDS);
    lastTap = { side: null, time: 0 };
    return;
  }

  lastTap = { side, time: now };
};

const handleViewerTap = (event) => {
  if (event.target.closest('.art-bottom, .art-controls, .art-progress')) return;

  const rect = artRef.value?.getBoundingClientRect();
  if (!rect) return;

  const x = event.clientX - rect.left;
  if (x < rect.width / 3) {
    event.preventDefault();
    event.stopPropagation();
    handleTapZone('left');
  } else if (x > rect.width * 2 / 3) {
    event.preventDefault();
    event.stopPropagation();
    handleTapZone('right');
  }
};

onMounted(() => {
  if (artRef.value) {
    art = new Artplayer({
      container: artRef.value,
      url: props.fileUrl,
      type: props.type,
      subtitle: props.subtitle || {},
      volume: 0.5,
      isLive: false,
      muted: false,
      autoplay: true,
      pip: true,
      autoSize: true,
      autoMini: true,
      screenshot: true,
      setting: true,
      loop: true,
      flip: true,
      playbackRate: true,
      aspectRatio: true,
      fullscreen: true,
      fullscreenWeb: true,
      subtitleOffset: true,
      miniProgressBar: true,
      mutex: true,
      backdrop: true,
      playsInline: true,
      airplay: true,
      theme: '#23ade5',
      customType: {
        m3u8: (video, url) => {
          if (Hls.isSupported()) {
            if (hls) hls.destroy();
            hls = new Hls({
              startPosition: 0,
              maxBufferLength: 60,
              maxMaxBufferLength: 120,
            });
            hls.loadSource(url);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              video.currentTime = 0;
            });
          } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = url;
            video.addEventListener('loadedmetadata', () => {
              video.currentTime = 0;
            }, { once: true });
          }
        },
      },
    });
    art.on('pip', (state) => emit('pip', state));
  }
});

onBeforeUnmount(() => {
  // Another file replaces this player while it floats: close its PiP window too.
  if (document.pictureInPictureElement === art.video) {
    document.exitPictureInPicture();
    emit('pip', false);
  }

  if (hls) {
    hls.destroy();
    hls = null;
  }
  if (art) {
    art.destroy(false);
  }
});
</script>

<template>
  <div class="h-full w-full bg-black relative" @click.capture="handleViewerTap">
    <div ref="artRef" class="w-full h-full absolute inset-0 flex items-center"></div>
  </div>
</template>
