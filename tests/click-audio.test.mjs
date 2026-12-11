import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function waveStats(name) {
  const wave = readFileSync(new URL('../assets/practice-audio/' + name + '.wav', import.meta.url));
  const count = wave.readUInt32LE(40) / 2;
  const peak = Math.max(...Array.from({ length: count }, (_, i) => Math.abs(wave.readInt16LE(44 + i * 2)))) / 32767;
  return { milliseconds: count * 1000 / wave.readUInt32LE(24), peak };
}

test('클릭 프리셋은 짧고 두 강박과 세분음의 강도를 구분한다', () => {
  for (const style of ['digital', 'warm', 'bright', 'mechanical']) {
    const standard = waveStats(style);
    const downbeat = waveStats(style + '-accent');
    const secondary = waveStats(style + '-secondary');
    const subdivision = waveStats(style + '-subdivision');
    assert.ok(standard.milliseconds >= 20 && standard.milliseconds < 32);
    assert.ok(subdivision.milliseconds < standard.milliseconds);
    assert.ok(downbeat.peak > secondary.peak && secondary.peak > standard.peak && standard.peak > subdivision.peak);
  }
});
