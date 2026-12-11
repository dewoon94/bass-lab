// [01] 음높이와 음명 | 도수에 해당하는 문자부터 결정해 이명동음을 구분한다.
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
export const ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const PITCHES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

const mod12 = (value) => ((value % 12) + 12) % 12;

export function pitchClass(note) {
  const match = /^([A-G])([♭♯b#]*)$/.exec(note);
  if (!match) throw new RangeError('Invalid note name');
  return mod12(NATURAL[LETTERS.indexOf(match[1])] +
    [...match[2]].reduce((sum, sign) => sum + ('♯#'.includes(sign) ? 1 : -1), 0));
}

function spell(root, semitones, letterSteps) {
  const letterIndex = (LETTERS.indexOf(root[0]) + letterSteps) % 7;
  const distance = mod12(pitchClass(root) + semitones - NATURAL[letterIndex]);
  const adjustment = distance > 6 ? distance - 12 : distance;
  return LETTERS[letterIndex] + (adjustment < 0 ? '♭' : '♯').repeat(Math.abs(adjustment));
}

export function matchingFrets(openNote, targetNote, lastFret = 24) {
  const first = mod12(pitchClass(targetNote) - pitchClass(openNote));
  const frets = [];
  for (let fret = first; fret <= lastFret; fret += 12) frets.push(fret);
  return frets;
}

// [02] 다이어토닉 모드 | 장음계와 비교한 반음 배열로 도수를 표시한다.
export const MODES = {
  Ionian: [0, 2, 4, 5, 7, 9, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Aeolian: [0, 2, 3, 5, 7, 8, 10],
  Locrian: [0, 1, 3, 5, 6, 8, 10],
};

export function scaleSteps(root, mode, descending = false) {
  const notes = [...MODES[mode], 12].map((semitones, index) => {
    const adjustment = semitones - (MODES.Ionian[index] ?? 12);
    return {
      note: spell(root, semitones, index),
      degree: (adjustment < 0 ? '♭' : '♯').repeat(Math.abs(adjustment)) + (index + 1),
    };
  });
  return descending ? notes.reverse() : notes;
}

// [03] 화성 | 코드 품질과 목표음 앞에 놓이는 연습 패턴
export const CHORDS = {
  major: ['장3화음', [[0, 0, '1'], [4, 2, '3'], [7, 4, '5']]],
  minor: ['단3화음', [[0, 0, '1'], [3, 2, '♭3'], [7, 4, '5']]],
  diminished: ['감3화음', [[0, 0, '1'], [3, 2, '♭3'], [6, 4, '♭5']]],
  augmented: ['증3화음', [[0, 0, '1'], [4, 2, '3'], [8, 4, '♯5']]],
  dominant7: ['딸림7화음', [[0, 0, '1'], [4, 2, '3'], [7, 4, '5'], [10, 6, '♭7']]],
  major7: ['장7화음', [[0, 0, '1'], [4, 2, '3'], [7, 4, '5'], [11, 6, '7']]],
  minor7: ['단7화음', [[0, 0, '1'], [3, 2, '♭3'], [7, 4, '5'], [10, 6, '♭7']]],
  halfDiminished7: ['반감7화음', [[0, 0, '1'], [3, 2, '♭3'], [6, 4, '♭5'], [10, 6, '♭7']]],
  diminished7: ['감7화음', [[0, 0, '1'], [3, 2, '♭3'], [6, 4, '♭5'], [9, 6, '♭♭7']]],
};

export const INTERVALS = {
  m2: [1, 1, '단2도'], M2: [2, 1, '장2도'], m3: [3, 2, '단3도'], M3: [4, 2, '장3도'],
  P4: [5, 3, '완전4도'], A4: [6, 3, '증4도'], d5: [6, 4, '감5도'],
  P5: [7, 4, '완전5도'], m6: [8, 5, '단6도'], M6: [9, 5, '장6도'],
  m7: [10, 6, '단7도'], M7: [11, 6, '장7도'], P8: [12, 7, '완전8도'],
};

export const HARMONY_TYPES = {
  interval: '인터벌', chord: '코드톤', arpeggio: '아르페지오',
  target: '타깃 노트', approach: '어프로치', enclosure: '인클로저',
};

function chromaticNeighbor(target, offset) {
  // 같은 문자로 반음 이동하면 C의 아래음이 C♭이 된다. 아래→위는
  // 샵, 위→아래는 플랫을 우선하는 12음 연습 표기로 구별한다.
  const names = offset < 0 ? PITCHES : ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  return names[mod12(pitchClass(target) + offset)];
}

export function harmonySteps({ root, type, chord, interval, target, below }) {
  if (type === 'interval') {
    const [semitones, letters, label] = INTERVALS[interval];
    return [{ note: root, degree: '기준음' }, { note: spell(root, semitones, letters), degree: label }];
  }

  const tones = CHORDS[chord][1].map(([semitones, letters, degree]) => ({
    note: spell(root, semitones, letters), degree,
  }));
  if (type === 'chord') return tones;
  if (type === 'arpeggio') return [...tones, { note: root, degree: '8' }];

  const goal = tones[Math.min(target, tones.length - 1)];
  const belowStep = { note: chromaticNeighbor(goal.note, -1), degree: '아래 반음' };
  const aboveStep = { note: chromaticNeighbor(goal.note, 1), degree: '위 반음' };
  const targetStep = { ...goal, degree: `목표 · ${goal.degree}` };
  if (type === 'target') return [targetStep];
  if (type === 'approach') return [below ? belowStep : aboveStep, targetStep];
  return below ? [belowStep, aboveStep, targetStep] : [aboveStep, belowStep, targetStep];
}

// [04] 연습 재생 | 루트 이동과 옥타브를 포함하는 MIDI 음높이
export function nextScalePosition({ root, position }, length, cycle) {
  if (position + 1 < length) return { root, position: position + 1 };
  const interval = { fifths: 7, chromatic: 1 }[cycle] ?? 0;
  return { root: interval ? ROOTS[mod12(pitchClass(root) + interval)] : root, position: 0 };
}

export function exerciseMidi(feature, options, position) {
  const rootMidi = 36 + pitchClass(options.root);
  if (feature === 'scale') {
    const index = options.descending ? 7 - position : position;
    return rootMidi + (MODES[options.mode][index] ?? 12);
  }
  if (options.type === 'interval') return rootMidi + (position ? INTERVALS[options.interval][0] : 0);
  const tones = CHORDS[options.chord][1];
  if (options.type === 'chord' || options.type === 'arpeggio') {
    return rootMidi + (tones[position]?.[0] ?? 12);
  }
  const goal = rootMidi + tones[Math.min(options.target, tones.length - 1)][0];
  if (options.type === 'target') return goal;
  const first = options.below ? -1 : 1;
  if (options.type === 'approach') return goal + (position === 0 ? first : 0);
  return goal + ([first, -first, 0][position]);
}
