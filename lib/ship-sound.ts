// Sintetiza la bocina del buque usando Web Audio API (sin archivos de audio externos) al crear sala o pulsar "Bocina".
export async function playShipHorn(): Promise<boolean> {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return false;

  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    if (context.state === "suspended") await context.resume();

    const now = context.currentTime;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, now);

    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
    master.gain.setValueAtTime(0.11, now + 0.85);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    filter.connect(master);
    master.connect(context.destination);

    const lowTone = context.createOscillator();
    lowTone.type = "sawtooth";
    lowTone.frequency.setValueAtTime(146.83, now);
    lowTone.connect(filter);

    const highTone = context.createOscillator();
    highTone.type = "triangle";
    highTone.frequency.setValueAtTime(220, now);
    highTone.connect(filter);

    lowTone.onended = () => { void context?.close(); };
    lowTone.start(now);
    highTone.start(now);
    lowTone.stop(now + 1.3);
    highTone.stop(now + 1.3);
    return true;
  } catch {
    if (context && context.state !== "closed") void context.close();
    return false;
  }
}

let activeAlarmStop: (() => void) | null = null;

// Detiene cualquier alarma continua activa (inestabilidad o hundimiento).
export function stopShipAlarms(): void {
  if (activeAlarmStop) {
    activeAlarmStop();
    activeAlarmStop = null;
  }
}

function startLoopingAlarm(
  cycleIntervalMs: number,
  scheduleCycle: (context: AudioContext) => void,
): () => void {
  stopShipAlarms();

  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") {
    return () => {};
  }

  let stopped = false;
  let context: AudioContext | undefined;
  let timerId: number | undefined;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timerId !== undefined) {
      window.clearInterval(timerId);
      timerId = undefined;
    }
    if (context && context.state !== "closed") {
      void context.close();
    }
    if (activeAlarmStop === stop) {
      activeAlarmStop = null;
    }
  };

  activeAlarmStop = stop;

  void (async () => {
    try {
      context = new AudioContext();
      if (context.state === "suspended") await context.resume();
      if (stopped) {
        if (context.state !== "closed") void context.close();
        return;
      }

      scheduleCycle(context);
      timerId = window.setInterval(() => {
        if (stopped || !context || context.state === "closed") return;
        if (context.state === "suspended") {
          void context.resume().catch(() => {});
        }
        scheduleCycle(context);
      }, cycleIntervalMs);
    } catch {
      stop();
    }
  })();

  return stop;
}

function scheduleUnstableCycle(context: AudioContext): void {
  const now = context.currentTime;
  const pulseCount = 3;
  const pulseDuration = 0.38;
  const pulseGap = 0.16;
  const step = pulseDuration + pulseGap;
  const totalDuration = pulseCount * step;

  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1600, now);

  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, now);
  filter.connect(master);
  master.connect(context.destination);

  const osc = context.createOscillator();
  osc.type = "sawtooth";
  osc.connect(filter);

  for (let i = 0; i < pulseCount; i += 1) {
    const start = now + i * step;
    const mid = start + pulseDuration * 0.5;
    const end = start + pulseDuration;

    osc.frequency.setValueAtTime(520, start);
    osc.frequency.linearRampToValueAtTime(760, mid);
    osc.frequency.linearRampToValueAtTime(520, end);

    master.gain.setValueAtTime(0.0001, start);
    master.gain.exponentialRampToValueAtTime(0.11, start + 0.04);
    master.gain.setValueAtTime(0.11, end - 0.05);
    master.gain.exponentialRampToValueAtTime(0.0001, end);
  }

  osc.start(now);
  osc.stop(now + totalDuration + 0.05);
}

function scheduleSinkingCycle(context: AudioContext): void {
  const now = context.currentTime;
  const pulseCount = 5;
  const pulseDuration = 0.24;
  const pulseGap = 0.08;
  const step = pulseDuration + pulseGap;
  const totalDuration = pulseCount * step;

  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2100, now);

  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, now);
  filter.connect(master);
  master.connect(context.destination);

  const leadOsc = context.createOscillator();
  leadOsc.type = "square";
  leadOsc.connect(filter);

  const subOsc = context.createOscillator();
  subOsc.type = "sawtooth";
  subOsc.connect(filter);

  for (let i = 0; i < pulseCount; i += 1) {
    const start = now + i * step;
    const end = start + pulseDuration;
    const highFreq = i % 2 === 0 ? 880 : 660;
    const lowFreq = i % 2 === 0 ? 440 : 330;

    leadOsc.frequency.setValueAtTime(highFreq, start);
    subOsc.frequency.setValueAtTime(lowFreq, start);

    master.gain.setValueAtTime(0.0001, start);
    master.gain.exponentialRampToValueAtTime(0.09, start + 0.025);
    master.gain.setValueAtTime(0.09, end - 0.03);
    master.gain.exponentialRampToValueAtTime(0.0001, end);
  }

  leadOsc.start(now);
  subOsc.start(now);
  leadOsc.stop(now + totalDuration + 0.05);
  subOsc.stop(now + totalDuration + 0.05);
}

// Alarma continua de inestabilidad: repite la sirena de tres pulsos hasta que se detenga.
export function startUnstableAlarm(): () => void {
  return startLoopingAlarm(2000, scheduleUnstableCycle);
}

// Alarma crítica continua de hundimiento: repite la sirena bitonal hasta que se detenga.
export function startSinkingAlarm(): () => void {
  return startLoopingAlarm(1600, scheduleSinkingCycle);
}
