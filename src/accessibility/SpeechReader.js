const OFF = "off";
const STARTING = "starting";
const SPEAKING = "speaking";
const PAUSED = "paused";
const ENDING = "ending";
const ERROR = "error";

class SpeechReader {
  constructor() {
    this.state = OFF;
    this.message = "";
    this.currentUtterance = null;
    this.queue = [];
    this.queueIndex = 0;
    this.generation = 0;
    this.listeners = new Set();
    this.supported =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      "SpeechSynthesisUtterance" in window;

    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", () => this.stop());
      window.addEventListener("beforeunload", () => this.stop());
      window.addEventListener("popstate", () => this.stop());
      window.addEventListener("callmed:unauthorized", () => this.stop());
      window.addEventListener("hashchange", () => this.stop());
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  snapshot() {
    return {
      supported: this.supported,
      state: this.state,
      message: this.message,
      isPaused: this.state === PAUSED,
      isSpeaking: this.state === SPEAKING,
      isStarting: this.state === STARTING,
      isEnding: this.state === ENDING,
    };
  }

  emit() {
    const snapshot = this.snapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  setState(state, message = "") {
    this.state = state;
    this.message = message;
    this.emit();
  }

  splitText(text) {
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    if (!normalized) return [];
    const chunks = [];
    let remaining = normalized;
    while (remaining.length > 700) {
      let cut = remaining.lastIndexOf(". ", 700);
      if (cut < 300) cut = remaining.lastIndexOf(" ", 700);
      if (cut < 300) cut = 700;
      chunks.push(remaining.slice(0, cut + 1).trim());
      remaining = remaining.slice(cut + 1).trim();
    }
    if (remaining) chunks.push(remaining);
    return chunks;
  }

  start(text) {
    if (!this.supported) {
      this.setState(
        ERROR,
        "A leitura em voz alta não está disponível neste navegador.",
      );
      return false;
    }
    const chunks = this.splitText(text);
    if (!chunks.length) {
      this.setState(ERROR, "Não há conteúdo disponível para leitura nesta tela.");
      return false;
    }

    this.stop(false);
    const generation = ++this.generation;
    this.queue = chunks;
    this.queueIndex = 0;
    this.setState(STARTING, "Iniciando leitura em português...");
    this.speakNext(generation);
    return true;
  }

  stop(update = true) {
    this.generation += 1;
    this.queue = [];
    this.queueIndex = 0;
    this.currentUtterance = null;
    if (this.supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (update) {
      this.setState(OFF, "Leitura interrompida.");
    }
  }

  pause() {
    if (!this.supported) return false;
    if (this.state === SPEAKING) {
      try {
        window.speechSynthesis.pause();
        this.setState(PAUSED, "Leitura pausada.");
        return true;
      } catch {
        this.setState(ERROR, "Não foi possível pausar a leitura.");
      }
    }
    return false;
  }

  resume() {
    if (!this.supported) return false;
    if (this.state === PAUSED) {
      try {
        window.speechSynthesis.resume();
        this.setState(SPEAKING, "Leitura retomada.");
        return true;
      } catch {
        this.setState(ERROR, "Não foi possível retomar a leitura.");
      }
    }
    return false;
  }

  speakNext(generation) {
    if (
      generation !== this.generation ||
      this.queueIndex >= this.queue.length
    ) {
      if (generation === this.generation) {
        this.queue = [];
        this.queueIndex = 0;
        this.currentUtterance = null;
        this.setState(OFF, "Leitura concluída.");
      }
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(
      this.queue[this.queueIndex],
    );
    utterance.lang = "pt-BR";
    const portugueseVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang?.toLowerCase().startsWith("pt-br"));
    if (portugueseVoice) utterance.voice = portugueseVoice;
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      if (generation === this.generation) {
        this.setState(SPEAKING, "Leitura em português em reprodução.");
      }
    };
    utterance.onend = () => {
      if (generation !== this.generation) return;
      this.queueIndex += 1;
      this.currentUtterance = null;
      this.speakNext(generation);
    };
    utterance.onerror = (event) => {
      if (generation !== this.generation) return;
      if (event?.error === "canceled" || event?.error === "interrupted") {
        return;
      }
      this.queue = [];
      this.queueIndex = 0;
      this.currentUtterance = null;
      this.setState(
        ERROR,
        "Não foi possível reproduzir a leitura neste navegador.",
      );
    };

    this.currentUtterance = utterance;
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.setState(
        ERROR,
        "Não foi possível iniciar a leitura em voz alta.",
      );
    }
  }
}

export const speechReader = new SpeechReader();
