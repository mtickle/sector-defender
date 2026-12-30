import drydockUrl from "../assets/audio/Drydock.ogg";
import track1Url from "../assets/audio/Track1.ogg";
import track2Url from "../assets/audio/Track2.ogg";
import bossUrl from "../assets/audio/BossRound.ogg";

const TRACK_URLS = Object.freeze({
  drydock: drydockUrl,
  track1: track1Url,
  track2: track2Url,
  boss: bossUrl,
});

const STORM_DUCK_RATIO = 0.25;

function createLoopChannel() {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  return audio;
}

class MusicController {
  constructor({ volume = 0.45, debug = false } = {}) {
    this.baseAudio = createLoopChannel();
    this.overrideAudio = createLoopChannel();

    this.currentBaseKey = null;
    this.overrideActive = false;
    this.muted = false;
    this.unlocked = false;
    this.debug = debug;
    this.volume = this.#clampVolume(volume);

    this.#applyVolumes();
  }

  #clampVolume(value) {
    return Math.max(0, Math.min(1, Number(value) || 0));
  }

  #setSource(audio, url) {
    if (!url) return;
    const resolved = new URL(url, window.location.href).href;
    if (audio.src !== resolved) {
      audio.src = url;
      audio.currentTime = 0;
    }
  }

  #applyVolumes() {
    this.baseAudio.volume = this.overrideActive
      ? this.volume * STORM_DUCK_RATIO
      : this.volume;
    this.overrideAudio.volume = this.volume;
  }

  unlock() {
    if (this.unlocked) {
      this.syncPlayback();
      return;
    }
    this.unlocked = true;
    this.syncPlayback();
  }

  setMuted(muted) {
    const nextMuted = Boolean(muted);
    if (this.muted === nextMuted) return;
    this.muted = nextMuted;
    this.syncPlayback();
  }

  setVolume(volume) {
    this.volume = this.#clampVolume(volume);
    this.#applyVolumes();
  }

  setMode({ isDrydock, isMeteorStorm, round = 1 }) {
    const drydockActive = Boolean(isDrydock);
    const combatKey = round % 2 === 0 ? "track2" : "track1";
    const nextBaseKey = drydockActive ? "drydock" : combatKey;

    if (this.currentBaseKey !== nextBaseKey) {
      this.currentBaseKey = nextBaseKey;
      this.#setSource(this.baseAudio, TRACK_URLS[nextBaseKey]);
    }

    // Drydock always wins if a round ends right as a storm finishes.
    const nextOverride = Boolean(isMeteorStorm && !drydockActive);
    if (nextOverride !== this.overrideActive) {
      this.overrideActive = nextOverride;
      if (nextOverride) {
        this.#setSource(this.overrideAudio, TRACK_URLS.boss);
        this.baseAudio.pause();
      } else {
        this.overrideAudio.pause();
        this.overrideAudio.currentTime = 0;
      }
    }

    this.#applyVolumes();
    this.syncPlayback();
  }

  pauseAll() {
    this.baseAudio.pause();
    this.overrideAudio.pause();
  }

  syncPlayback() {
    if (this.debug) {
      console.debug("[MusicController]", {
        unlocked: this.unlocked,
        muted: this.muted,
        baseKey: this.currentBaseKey,
        override: this.overrideActive,
        volume: this.volume,
      });
    }

    if (!this.unlocked || this.muted) {
      this.pauseAll();
      return;
    }

    const activeChannel = this.overrideActive
      ? this.overrideAudio
      : this.currentBaseKey
      ? this.baseAudio
      : null;

    if (!activeChannel) return;

    activeChannel.play().catch((err) => {
      if (err?.name === "NotAllowedError") {
        this.unlocked = false;
        return;
      }
      if (err?.name !== "AbortError") {
        console.warn("[MusicController] Playback failed:", err);
      }
    });
  }

  dispose() {
    this.pauseAll();
    this.baseAudio.removeAttribute("src");
    this.overrideAudio.removeAttribute("src");
    this.baseAudio.load();
    this.overrideAudio.load();
    this.currentBaseKey = null;
    this.overrideActive = false;
  }
}

export const musicController = new MusicController();
