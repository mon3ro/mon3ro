<script setup>
import { useI18n } from 'vue-i18n';
import {
  onBeforeUnmount,
  ref,
  watch,
} from 'vue';

import BottomSheet from './BottomSheet.vue';
import NoticeCard from './NoticeCard.vue';

const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['scan']);

const { t } = useI18n();
const video = ref(/** @type {HTMLVideoElement | null} */ (null));
const overlay = ref(/** @type {HTMLCanvasElement | null} */ (null));
const error = ref('');
const opening = ref(false);
let unmounted = false;
/** @type {import('qr/dom.js').QRCanvas | undefined} */
let canvas;
/** @type {import('qr/dom.js').QRCamera | null} */
let camera = null;
/** @type {(() => void) | null} */
let cancel = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;

async function start() {
  error.value = '';
  if (opening.value) {
    return;
  }
  opening.value = true;
  try {
    const {
      QRCanvas,
      frameLoop,
      rearCamera,
    } = await import('qr/dom.js');
    if (!open.value || unmounted) {
      return;
    }
    camera = await rearCamera(video.value);
    if (!open.value || unmounted) {
      stop();
      return;
    }
    // --mint from tokens.css.
    canvas = new QRCanvas({ overlay: overlay.value }, {
      overlaySideColor: 'transparent',
      overlayMainColor: '#55db9c80',
      overlayAlignerColor: '#55db9c80',
      overlayFinderColor: 'transparent',
    });
    cancel = frameLoop(read, video.value);
  } catch (err) {
    stop();
    error.value = t(err.name === 'NotAllowedError' ? 'scan.errors.denied' : 'scan.errors.camera');
  } finally {
    opening.value = false;
  }
}

function stop() {
  clearTimeout(timer);
  cancel?.();
  camera?.stop();
  canvas?.clear();
  cancel = null;
  camera = null;
  canvas = undefined;
}

async function read() {
  const text = await camera.readFrame(canvas, true);
  if (typeof text === 'string') {
    cancel();
    video.value.pause();
    emit('scan', text);
    timer = setTimeout(() => { open.value = false; }, 400);
  }
}

watch(open, (value) => (value ? start() : stop()));
onBeforeUnmount(() => {
  unmounted = true;
  stop();
});
</script>

<template>
  <BottomSheet v-model:open="open">
    <h2>{{ t('scan.title') }}</h2>
    <div
      v-show="!error"
      class="viewfinder"
    >
      <video
        v-show="!opening"
        ref="video"
        class="camera"
      />
      <canvas
        ref="overlay"
        class="overlay"
      />
      <progress
        v-if="opening"
        class="loading"
      />
    </div>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <button
      type="button"
      @click="open = false"
    >
      {{ t('action.close') }}
    </button>
  </BottomSheet>
</template>

<style scoped>
.viewfinder {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-card);
  background: var(--carbon);
}

.camera,
.overlay {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.overlay {
  pointer-events: none;
}

.loading {
  inline-size: 50%;
}
</style>
