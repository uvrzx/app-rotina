import { setPref } from '../../core/hooks';

/** Avisos do treino: bipes curtos e, se a pessoa quiser, a voz do próprio Windows. */
let audio: AudioContext | null = null;
const pref = (key: string, initial: boolean): boolean => {
  try { return (JSON.parse(localStorage.getItem(`rotina_pref_${key}`) ?? 'null') as boolean | null) ?? initial; } catch { return initial; }
};

export function beep(frequency: number, seconds = 0.12, wait = 0): void {
  if (!pref('treino_som', true)) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const [tone, volume, start] = [audio.createOscillator(), audio.createGain(), audio.currentTime + wait];
    tone.frequency.value = frequency;
    tone.connect(volume).connect(audio.destination);
    volume.gain.setValueAtTime(0.35, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    tone.start(start);
    tone.stop(start + seconds);
  } catch { /* computador sem saída de som */ }
}
export const chime = (): void => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, i * 0.13));

/** A voz pode não existir no computador: aí ficam os bipes e a tela. */
export const hasVoice = (): boolean => 'speechSynthesis' in window;
export function speak(text: string): void {
  if (!hasVoice() || !pref('treino_voz', true)) return;
  const voices = speechSynthesis.getVoices();
  const portuguese = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
  // Voz de outro idioma lendo português atrapalha mais do que ajuda.
  if (voices.length && !portuguese) return;
  const line = new SpeechSynthesisUtterance(text);
  line.lang = 'pt-BR';
  line.voice = portuguese ?? null;
  line.rate = 1.08;
  speechSynthesis.cancel();
  speechSynthesis.speak(line);
}
export const hush = (): void => { if (hasVoice()) speechSynthesis.cancel(); };
export const setVoice = (on: boolean): void => { setPref('treino_voz', on); if (!on) hush(); };
