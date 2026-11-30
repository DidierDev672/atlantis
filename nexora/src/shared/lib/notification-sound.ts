import bellNotiSoundUrl from '../../assets/bell_noti.mp3';

let baseAudio: HTMLAudioElement | null = null;
let unlockListenerBound = false;
let pendingUnlockPlay = false;

function getBaseAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!baseAudio) {
    baseAudio = new Audio(bellNotiSoundUrl);
    baseAudio.preload = 'auto';
    baseAudio.volume = 0.85;
  }
  return baseAudio;
}

function attemptPlayAudio(audio: HTMLAudioElement): Promise<void> {
  try {
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      return playPromise;
    }
  } catch (err) {
    return Promise.reject(err);
  }
  return Promise.resolve();
}

function bindUnlockOnUserGesture(): void {
  if (
    unlockListenerBound ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return;
  }

  unlockListenerBound = true;

  const handleUnlock = () => {
    window.removeEventListener('pointerdown', handleUnlock);
    window.removeEventListener('keydown', handleUnlock);
    unlockListenerBound = false;

    if (!pendingUnlockPlay) return;
    pendingUnlockPlay = false;

    const audio = getBaseAudio();
    if (!audio) return;
    void attemptPlayAudio(audio).catch(() => {
      // Silenciar si el entorno bloquea audio sin salida disponible
    });
  };

  window.addEventListener('pointerdown', handleUnlock, {
    once: true,
    passive: true,
  });
  window.addEventListener('keydown', handleUnlock, {
    once: true,
    passive: true,
  });
}

/**
 * Reproduce el sonido de campana (`src/assets/bell_noti.mp3`) al llegar una notificación.
 * Clona el nodo precargado para evitar cortes cuando llegan notificaciones consecutivas
 * y enlaza desbloqueo al primer gesto si el navegador restringe autoplay inicial.
 */
export function playNotificationBell(): void {
  const base = getBaseAudio();
  if (!base) return;

  const instance =
    !base.paused && !base.ended ? new Audio(bellNotiSoundUrl) : base;
  instance.volume = 0.85;

  void attemptPlayAudio(instance).catch(() => {
    pendingUnlockPlay = true;
    bindUnlockOnUserGesture();
  });
}
