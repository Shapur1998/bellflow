import type { AudioMode, TimerPhaseKind } from '@bellflow/core';

class BellFlowAudioEngine {
  private ctx: AudioContext | null = null;
  private cachedGermanVoice: SpeechSynthesisVoice | null = null;
  private voiceListenerBound = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private resolveGermanVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;

    if (!this.voiceListenerBound) {
      this.voiceListenerBound = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.cachedGermanVoice = null;
        this.pickGermanVoice();
      });
    }

    if (this.cachedGermanVoice) return this.cachedGermanVoice;
    return this.pickGermanVoice();
  }

  private pickGermanVoice(): SpeechSynthesisVoice | null {
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return null;
      // Prefer local de-DE voices for lowest latency on Android Pixel & Galaxy Tab
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === 'de-de' && v.localService) ??
        voices.find((v) => v.lang.toLowerCase() === 'de-de') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('de'));
      this.cachedGermanVoice = preferred ?? null;
      return this.cachedGermanVoice;
    } catch {
      return null;
    }
  }

  private vibrateSafe(pattern: number | number[]): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore browser vibration restrictions
    }
  }

  unlock(): void {
    this.ensureContext();
    this.resolveGermanVoice();
  }

  cancelSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    options: {
      delaySec?: number;
      volume?: number;
      type?: OscillatorType;
    } = {},
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (options.delaySec ?? 0);
    const vol = options.volume ?? 0.24;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type ?? 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  playTick(isFinal = false, mode: AudioMode = 'tones'): void {
    if (mode === 'mute') {
      if (isFinal) this.vibrateSafe(45);
      return;
    }
    this.playTone(isFinal ? 784 : 587.33, 0.12, {
      volume: isFinal ? 0.24 : 0.17,
      type: 'sine',
    });
  }

  playPhaseCue(kind: TimerPhaseKind, mode: AudioMode, speechText?: string): void {
    if (mode === 'mute') {
      this.vibrateSafe(kind === 'switch' ? [70, 50, 70] : [90]);
      return;
    }

    switch (kind) {
      case 'work':
        // Bright energetic rising fifth
        this.playTone(440, 0.18, { delaySec: 0, volume: 0.24, type: 'triangle' });
        this.playTone(659.25, 0.24, { delaySec: 0.09, volume: 0.26, type: 'triangle' });
        this.playTone(880, 0.34, { delaySec: 0.18, volume: 0.22, type: 'sine' });
        break;
      case 'stretch':
        // Calm warm singing-bowl harmonic
        this.playTone(392, 0.55, { delaySec: 0, volume: 0.20, type: 'sine' });
        this.playTone(587.33, 0.65, { delaySec: 0.06, volume: 0.14, type: 'sine' });
        break;
      case 'switch':
        // Crisp double chime for left -> right
        this.playTone(659.25, 0.16, { delaySec: 0, volume: 0.24, type: 'triangle' });
        this.playTone(783.99, 0.24, { delaySec: 0.14, volume: 0.25, type: 'triangle' });
        break;
      case 'rest':
      case 'round_rest':
        // Gentle descending rest cadence
        this.playTone(523.25, 0.22, { delaySec: 0, volume: 0.20, type: 'sine' });
        this.playTone(392, 0.34, { delaySec: 0.12, volume: 0.18, type: 'sine' });
        break;
      case 'prep':
        this.playTone(493.88, 0.16, { volume: 0.16, type: 'sine' });
        break;
    }

    if (mode === 'tones_and_voice' && speechText) {
      this.speak(speechText);
    }
  }

  playFinish(mode: AudioMode): void {
    if (mode === 'mute') {
      this.vibrateSafe([120, 80, 120, 80, 220]);
      return;
    }
    this.playTone(523.25, 0.45, { delaySec: 0, volume: 0.22, type: 'sine' });
    this.playTone(659.25, 0.55, { delaySec: 0.12, volume: 0.22, type: 'sine' });
    this.playTone(783.99, 0.75, { delaySec: 0.24, volume: 0.20, type: 'triangle' });
    this.playTone(1046.5, 0.95, { delaySec: 0.36, volume: 0.16, type: 'sine' });

    if (mode === 'tones_and_voice') {
      this.speak('Geschafft! Starkes Training.');
    }
  }

  speak(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
      utterance.rate = 1.03;
      utterance.pitch = 1.0;
      const deVoice = this.resolveGermanVoice();
      if (deVoice) utterance.voice = deVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore browser speech synthesis failures gracefully
    }
  }
}

export const audioEngine = new BellFlowAudioEngine();
