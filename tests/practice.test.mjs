import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CIRCLE_NOTES,
  changeStringDirection,
  metronomeTiming,
  nextClickPlan,
  nextHuntNote,
  playHuntClick,
  randomBpm,
  readRandomRange,
  startHunt,
} from '../practice.mjs';

test('현 방향을 바꾸면 같은 음의 첫 현부터 네 클릭을 센다', () => {
  let progress = playHuntClick(startHunt('forward', 'descending'));
  progress = changeStringDirection(progress, 'ascending');
  assert.equal(progress.string, 1);
  for (let count = 1; count <= 4; count++) {
    progress = playHuntClick(progress);
    assert.deepEqual([CIRCLE_NOTES[progress.noteIndex], progress.string, progress.count], ['C', 1, count]);
  }
  progress = playHuntClick(progress);
  assert.deepEqual([progress.noteIndex, progress.string, progress.count], [0, 2, 1]);
});

test('하행 자동 진행은 C의 여섯 현에서 각각 네 클릭을 유지한다', () => {
  let progress = startHunt('forward', 'descending');
  const strings = [];
  for (let click = 0; click < 24; click++) {
    progress = playHuntClick(progress);
    strings.push(progress.string);
    assert.equal(CIRCLE_NOTES[progress.noteIndex], 'C');
  }
  assert.deepEqual(strings, [6,6,6,6,5,5,5,5,4,4,4,4,3,3,3,3,2,2,2,2,1,1,1,1]);
  progress = playHuntClick(progress);
  assert.deepEqual([CIRCLE_NOTES[progress.noteIndex], progress.string, progress.count], ['G', 6, 1]);
});

test('랜덤 자동과 NEXT가 12음 경계에서 방향 두 개를 한 번씩 다시 뽑는다', () => {
  for (const automatic of [false, true]) {
    const draws = [0.8, 0.8, 0.1, 0.1];
    const random = () => {
      assert.ok(draws.length, '예상 밖의 방향 추첨');
      return draws.shift();
    };
    let progress = startHunt('random', 'descending', random);
    assert.equal(changeStringDirection(progress, 'descending'), progress);
    const notes = ['C'];
    let lastIndex = 0;
    const steps = automatic ? 289 : 12;
    for (let index = 0; index < steps; index++) {
      progress = automatic ? playHuntClick(progress, random) : nextHuntNote(progress, random);
      if (lastIndex !== progress.noteIndex) notes.push(CIRCLE_NOTES[progress.noteIndex]);
      lastIndex = progress.noteIndex;
    }
    assert.deepEqual(notes, ['C', 'F', 'A#', 'D#', 'G#', 'C#', 'F#', 'B', 'E', 'A', 'D', 'G', 'C']);
    assert.deepEqual(
      [progress.cycle, progress.noteDirection, progress.stringDirection, progress.string, progress.count],
      [1, 'forward', 'descending', 6, automatic ? 1 : 0]
    );
    assert.equal(draws.length, 0);
  }
});

test('6/8 60 BPM은 점4분음표 두 박을 2초 동안 재생한다', () => {
  const timing = metronomeTiming('6/8', 60);
  assert.equal(timing.unit, '점4분음표');
  assert.equal(timing.clicks * timing.intervalMs, 2000);
  assert.deepEqual(timing.accents, [0, 3]);
  for (const [signature, clicks] of [['2/4', 2], ['3/4', 3], ['4/4', 4]]) {
    assert.deepEqual(metronomeTiming(signature, 120), {
      clicks, subdivisions: 1, unit: '4분음표', accents: [0], intervalMs: 500,
    });
  }
});

test('타이머가 늦어져도 밀린 클릭을 몰아서 재생하지 않는다', () => {
  assert.deepEqual(nextClickPlan(532, 500, 1, 500), { clickIndex: 1, nextDueAt: 1000 });
  assert.deepEqual(nextClickPlan(2610, 1000, 2, 500), { clickIndex: 5, nextDueAt: 3000 });
});

test('랜덤 BPM 범위는 양끝을 포함하고 잘못된 입력을 거부한다', () => {
  assert.deepEqual(readRandomRange('80', '120'), { min: 80, max: 120 });
  assert.deepEqual(readRandomRange('80', '80'), { min: 80, max: 80 });
  for (const [min, max] of [['', '120'], ['80.5', '120'], ['120', '80'], ['59', '80'], ['90', '171']]) {
    assert.equal(readRandomRange(min, max), null);
  }
  assert.equal(randomBpm(80, 120, () => 0), 80);
  assert.equal(randomBpm(80, 120, () => 0.9999), 120);
});
