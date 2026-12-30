let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
    try {
        if (!audioContext) {
            const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;
            audioContext = new Ctor();
        }
        if (audioContext.state === "suspended") void audioContext.resume();
        return audioContext;
    } catch {
        return null;
    }
}

function tone(freq: number, startOffset: number, duration: number, type: OscillatorType, gain = 0.12) {
    const ctx = getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    const start = ctx.currentTime + startOffset;
    osc.type = type;
    osc.frequency.value = freq;
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(envelope).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
}

export function playCorrectSound() {
    tone(660, 0, 0.14, "sine");
    tone(880, 0.09, 0.2, "sine");
}

export function playWrongSound() {
    tone(180, 0, 0.25, "square", 0.07);
}

export function playFinishSound() {
    tone(523, 0, 0.15, "sine");
    tone(659, 0.12, 0.15, "sine");
    tone(784, 0.24, 0.3, "sine");
}
