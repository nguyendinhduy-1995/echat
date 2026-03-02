// Web Audio API notification sound
let audioCtx: AudioContext | null = null;

export function playNotificationSound() {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        // Pleasant notification: two short beeps
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);      // A5
        osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime + 0.1); // C6
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);

        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.25);
    } catch (e) {
        // Audio not supported
    }
}
