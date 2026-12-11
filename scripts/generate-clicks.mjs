import { mkdirSync, writeFileSync } from 'node:fs';

// [01] 클릭 합성 | 가이드에서 관찰한 역할별 음역과 짧은 감쇠를 구현한다.
const rate = 44_100;
const output = new URL('../assets/practice-audio/', import.meta.url);
const roles = {
  '': [600, 24, 0.87],
  '-accent': [1200, 24, 0.96],
  '-secondary': [900, 24, 0.92],
  '-subdivision': [350, 16, 0.70],
};
const profiles = {
  digital: { pitch: 1, length: 1, attack: 1 },
  warm: { pitch: 0.72, length: 1.27, attack: 1.2 },
  bright: { pitch: 1.35, length: 0.86, attack: 0.45 },
  mechanical: { pitch: 0.90, length: 1.16, attack: 0.35 },
};

// [02] 음색 | 홀수 배음의 펄스, 부드러운 배음, 짧은 잡음 성분을 조합한다.
function pulse(phase, maxHarmonic) {
  let value = 0;
  for (let partial = 1; partial <= maxHarmonic; partial += 2) {
    value += Math.sin(phase * partial) / partial;
  }
  return value * 4 / Math.PI;
}

function timbre(name, phase, milliseconds, noise, harmonics) {
  const fundamental = Math.sin(phase);
  if (name === 'digital') return pulse(phase, harmonics);
  if (name === 'warm') return fundamental + 0.20 * Math.sin(2 * phase + 0.14);
  if (name === 'bright') {
    return 0.58 * pulse(phase, harmonics) + 0.26 * Math.sin(phase * 2.68)
      + 0.14 * noise * Math.max(0, 1 - milliseconds / 5.7);
  }
  return 0.52 * fundamental + 0.31 * Math.sin(1.92 * phase + 0.72 * Math.sin(phase / 5.3))
    + 0.18 * noise * Math.max(0, 1 - milliseconds / 8.7);
}

function renderClick(name, profile, [pitch, length, level]) {
  const duration = length * profile.length;
  const hz = pitch * profile.pitch;
  const harmonics = Math.floor(16_000 / hz);
  let seed = Math.round(hz * 100) + 1;
  const samples = Float64Array.from({ length: Math.ceil(rate * duration / 1000) }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const milliseconds = 1000 * i / rate;
    const attack = Math.min(1, milliseconds / profile.attack);
    // 끝나는 시각과 피치는 유지하고 초반 에너지를 높여 짧은 클릭을 잘 들리게 한다.
    const decay = Math.exp(-Math.max(0, milliseconds - profile.attack) * 3.35 / (duration - profile.attack));
    const fade = Math.min(1, (duration - milliseconds) / 2);
    return attack * decay * fade *
      timbre(name, 2 * Math.PI * hz * i / rate, milliseconds, seed / 2147483648 - 1, harmonics);
  });
  const peak = Math.max(...samples.map(Math.abs));
  return samples.map((sample) => sample * level / peak);
}

// [03] 오프라인 자산 | Metro에서 번들링할 16비트 모노 PCM을 쓴다.
function writeWav(name, samples) {
  const wave = Buffer.alloc(44 + samples.length * 2);
  wave.write('RIFF');
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(rate, 24);
  wave.writeUInt32LE(rate * 2, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, index) => wave.writeInt16LE(Math.round(sample * 32767), 44 + index * 2));
  writeFileSync(new URL(name + '.wav', output), wave);
}

mkdirSync(output, { recursive: true });
for (const [name, profile] of Object.entries(profiles)) {
  for (const [suffix, role] of Object.entries(roles)) {
    writeWav(name + suffix, renderClick(name, profile, role));
  }
}
