import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function waveStats(name) {
  const wave = readFileSync(new URL('../assets/practice-audio/' + name + '.wav', import.meta.url));
  const count = wave.readUInt32LE(40) / 2;
  const samples = Array.from({ length: count }, (_, i) => wave.readInt16LE(44 + i * 2) / 32767);
  const peak = Math.max(...samples.map(Math.abs));
  const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / count);
  return { milliseconds: count * 1000 / wave.readUInt32LE(24), peak, rms };
}

test('클릭 프리셋은 짧고 두 강박과 세분음의 강도를 구분한다', () => {
  for (const style of ['digital', 'warm', 'bright', 'mechanical']) {
    const standard = waveStats(style);
    const downbeat = waveStats(style + '-accent');
    const secondary = waveStats(style + '-secondary');
    const subdivision = waveStats(style + '-subdivision');
    assert.ok(standard.milliseconds >= 20 && standard.milliseconds < 32);
    assert.ok(subdivision.milliseconds < standard.milliseconds);
    assert.ok(standard.rms >= 0.18, style + ' standard click energy');
    assert.ok(downbeat.peak < 0.98, style + ' peak headroom');
    assert.ok(downbeat.peak > secondary.peak && secondary.peak > standard.peak && standard.peak > subdivision.peak);
  }
});
