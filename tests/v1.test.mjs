import assert from 'node:assert/strict';
import test from 'node:test';
import { exerciseMidi, harmonySteps, matchingFrets, nextScalePosition, pitchClass, scaleSteps } from '../theory.mjs';
import { DEFAULT_SETTINGS, finishRunStep, makeRun, moveRoutineItem, restoreData, validateRoutine } from '../lab-data.mjs';
import { playHuntClick, startHunt } from '../practice.mjs';

test('7개 모드의 기준음과 온음·반음 배열은 C장조의 상대 모드와 일치한다', () => {
  const cases = {
    Ionian: 'C D E F G A B C', Dorian: 'D E F G A B C D', Phrygian: 'E F G A B C D E',
    Lydian: 'F G A B C D E F', Mixolydian: 'G A B C D E F G',
    Aeolian: 'A B C D E F G A', Locrian: 'B C D E F G A B',
  };
  for (const [mode, notes] of Object.entries(cases)) {
    assert.equal(scaleSteps(notes[0], mode).map(({ note }) => note).join(' '), notes);
  }
  assert.deepEqual(scaleSteps('C', 'Phrygian', true)[2], { note: 'A♭', degree: '♭6' });
  assert.deepEqual(scaleSteps('F♯', 'Ionian')[6], { note: 'E♯', degree: '7' });
  assert.deepEqual(scaleSteps('C', 'Lydian')[3], { note: 'F♯', degree: '♯4' });
});

test('코드 품질과 엔하모닉 음정의 철자를 유지한다', () => {
  const notes = (options) => harmonySteps({ root: 'C', type: 'chord', ...options }).map(({ note }) => note);
  assert.deepEqual(notes({ chord: 'major' }), ['C', 'E', 'G']);
  assert.deepEqual(notes({ chord: 'minor' }), ['C', 'E♭', 'G']);
  assert.deepEqual(notes({ chord: 'dominant7' }), ['C', 'E', 'G', 'B♭']);
  assert.deepEqual(notes({ chord: 'diminished7' }), ['C', 'E♭', 'G♭', 'B♭♭']);
  assert.deepEqual(notes({ chord: 'major7', type: 'arpeggio' }), ['C', 'E', 'G', 'B', 'C']);
  assert.deepEqual(notes({ type: 'interval', interval: 'A4' }), ['C', 'F♯']);
  assert.deepEqual(notes({ type: 'interval', interval: 'd5' }), ['C', 'G♭']);
});

test('목표음의 위·아래 반음으로 접근하고 같은 목표음에 도달한다', () => {
  const input = { root: 'C', chord: 'major', target: 0 };
  assert.deepEqual(harmonySteps({ ...input, type: 'approach', below: true }).map(({ note }) => note), ['B', 'C']);
  assert.deepEqual(harmonySteps({ ...input, type: 'enclosure', below: false }).map(({ note }) => note), ['D♭', 'B', 'C']);
  assert.deepEqual(harmonySteps({ ...input, type: 'enclosure', below: true }).map(({ note }) => note), ['B', 'D♭', 'C']);
  assert.deepEqual(harmonySteps({ ...input, type: 'target', target: 2 })[0], { note: 'G', degree: '목표 · 5' });
});

test('튜닝과 프렛의 음높이, 사용자 지정 현 범위와 반복을 적용한다', () => {
  assert.equal(pitchClass('E♯'), pitchClass('F'));
  assert.deepEqual(matchingFrets('E', 'E'), [0, 12, 24]);
  assert.deepEqual(matchingFrets('B', 'C', 12), [1]);
  assert.deepEqual(matchingFrets('C', 'B', 10), []);
  let progress = startHunt('forward', 'descending', Math.random, { min: 2, max: 3, repeats: 2 });
  const strings = Array.from({ length: 5 }, () => (progress = playHuntClick(progress)).string);
  assert.deepEqual(strings, [3, 3, 2, 2, 3]);
  assert.equal(progress.noteIndex, 1);
});

test('루틴은 입력 검증, 순서 변경, 완료와 중단을 처리한다', () => {
  const items = [{ feature: 'circle', bpm: '80', minutes: '1' }, { feature: 'scale', bpm: '100', minutes: '2' }];
  assert.equal(validateRoutine('저녁 루틴', items), true);
  assert.equal(validateRoutine('', items), false);
  assert.equal(validateRoutine('루틴', [{ ...items[0], minutes: '0' }]), false);
  assert.deepEqual(moveRoutineItem(items, 0, 1), [items[1], items[0]]);
  const starting = makeRun({ feature: 'circle', bpm: 80, routine: { name: '저녁 루틴', items } }, 0, 'start');
  const first = finishRunStep(starting, 'timed', 60_000, 'next');
  assert.equal(first.entry.seconds, 60);
  assert.deepEqual([first.next.feature, first.next.bpm, first.next.startedAt], ['scale', 100, 60_000]);
  const complete = finishRunStep(first.next, 'timed', 180_000, 'end');
  assert.equal(complete.next, null);
  assert.equal(complete.entry.routineResult, 'completed');
  const skipped = finishRunStep(starting, 'next', 20_000, 'next');
  assert.equal(finishRunStep(skipped.next, 'timed', 140_000, 'end').entry.routineResult, 'incomplete');
  assert.equal(finishRunStep(starting, 'stopped', 20_000, 'end').next, null);
});

test('저장본을 복원하며 기존 데이터에 없는 설정만 기본값을 채운다', () => {
  const loaded = restoreData(JSON.stringify({ version: 1, settings: { bpm: 92, scale: { root: 'D' } }, routines: [], history: [] }));
  assert.equal(loaded.settings.bpm, 92);
  assert.equal(loaded.settings.scale.root, 'D');
  assert.equal(loaded.settings.scale.mode, DEFAULT_SETTINGS.scale.mode);
  assert.throws(() => restoreData('{"version":2}'), /Unsupported/);
});

test('스케일 루트는 마지막 음 이후에만 전환되고 5도권은 12회에 닫힌다', () => {
  assert.deepEqual(nextScalePosition({ root: 'C', position: 6 }, 8, 'fifths'), { root: 'C', position: 7 });
  const roots = [];
  let root = 'C';
  for (let i = 0; i < 12; i++) {
    roots.push(root);
    ({ root } = nextScalePosition({ root, position: 7 }, 8, 'fifths'));
  }
  assert.deepEqual(roots, ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F']);
  assert.equal(root, 'C');
  assert.deepEqual(nextScalePosition({ root: 'B', position: 7 }, 8, 'chromatic'), { root: 'C', position: 0 });
  assert.deepEqual(nextScalePosition({ root: 'F', position: 7 }, 8, 'fixed'), { root: 'F', position: 0 });
});

test('베이스 음원 선택은 상하행 옥타브와 반음 접근의 실제 높이를 보존한다', () => {
  const scale = { root: 'C', mode: 'Ionian' };
  const ascending = Array.from({ length: 8 }, (_, index) => exerciseMidi('scale', scale, index));
  assert.deepEqual(ascending, [36, 38, 40, 41, 43, 45, 47, 48]);
  const descending = Array.from({ length: 8 }, (_, index) => exerciseMidi('scale', { ...scale, descending: true }, index));
  assert.deepEqual(descending, [48, 47, 45, 43, 41, 40, 38, 36]);
  const harmony = { root: 'C', type: 'enclosure', chord: 'major', target: 0, below: false };
  assert.deepEqual([0, 1, 2].map((index) => exerciseMidi('harmony', harmony, index)), [37, 35, 36]);
  assert.equal(exerciseMidi('harmony', { root: 'B', type: 'interval', interval: 'P8' }, 1), 59);
});
