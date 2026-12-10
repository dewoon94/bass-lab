// ============================================================================
// [01] NOTE HUNT | 현 범위와 12음 사이클
// ============================================================================

export const CIRCLE_NOTES = [
  'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F',
];

export const REPEATS_PER_STRING = 4;

function firstString(direction, { min = 1, max = 6 } = {}) {
  return direction === 'descending' ? max : min;
}

function drawDirections(random) {
  return {
    noteDirection: random() < 0.5 ? 'forward' : 'reverse',
    stringDirection: random() < 0.5 ? 'descending' : 'ascending',
  };
}

export function startHunt(mode, stringDirection, random = Math.random, strings) {
  const directions = mode === 'random'
    ? drawDirections(random)
    : { noteDirection: mode, stringDirection };

  return { mode, ...directions, noteIndex: 0, string: firstString(directions.stringDirection, strings), count: 0, cycle: 0, strings };
}

export function changeStringDirection(progress, direction) {
  if (progress.mode === 'random' || progress.stringDirection === direction) return progress;
  return { ...progress, stringDirection: direction, string: firstString(direction, progress.strings), count: 0 };
}

export function nextHuntNote(progress, random = Math.random) {
  const step = progress.noteDirection === 'forward' ? 1 : -1;
  const noteIndex = (progress.noteIndex + step + CIRCLE_NOTES.length) % CIRCLE_NOTES.length;
  const cycle = progress.cycle + Number(noteIndex === 0);
  const directions = noteIndex === 0 && progress.mode === 'random'
    ? drawDirections(random)
    : { noteDirection: progress.noteDirection, stringDirection: progress.stringDirection };

  return { ...progress, ...directions, noteIndex, cycle, string: firstString(directions.stringDirection, progress.strings), count: 0 };
}

export function playHuntClick(progress, random = Math.random) {
  const { min = 1, max = 6, repeats = REPEATS_PER_STRING } = progress.strings ?? {};
  if (progress.count < repeats) {
    return { ...progress, count: progress.count + 1 };
  }

  // 설정한 횟수만큼 현재 현을 표시하고 다음 클릭에서 이동한다.
  const step = progress.stringDirection === 'descending' ? -1 : 1;
  const string = progress.string + step;
  if (string >= min && string <= max) return { ...progress, string, count: 1 };
  return { ...nextHuntNote(progress, random), count: 1 };
}

// ============================================================================
// [02] 메트로놈 | 박자표별 BPM 단위, 세분 클릭, 악센트
// ============================================================================

const METERS = {
  '2/4': { clicks: 2, subdivisions: 1, unit: '4분음표', accents: [0] },
  '3/4': { clicks: 3, subdivisions: 1, unit: '4분음표', accents: [0] },
  '4/4': { clicks: 4, subdivisions: 1, unit: '4분음표', accents: [0] },
  '6/8': { clicks: 6, subdivisions: 3, unit: '점4분음표', accents: [0, 3] },
};

export const TIME_SIGNATURES = Object.keys(METERS);

export function metronomeTiming(signature, bpm) {
  const meter = METERS[signature];
  return { ...meter, intervalMs: 60_000 / (bpm * meter.subdivisions) };
}

// 지연된 클릭을 연속 재생하지 않고 원래 시간표의 다음 위치로 이동한다.
export function nextClickPlan(now, dueAt, clickIndex, intervalMs) {
  const missed = Math.max(0, Math.floor((now - dueAt) / intervalMs));
  return {
    clickIndex: clickIndex + missed,
    nextDueAt: dueAt + (missed + 1) * intervalMs,
  };
}

// ============================================================================
// [03] 메트로놈 설정 | 직접 입력·랜덤에 적용하는 BPM 한계
// ============================================================================

export const MIN_BPM = 60;
export const MAX_BPM = 170;

export function readRandomRange(minInput, maxInput) {
  if (!/^\d+$/.test(minInput) || !/^\d+$/.test(maxInput)) return null;
  const min = Number(minInput);
  const max = Number(maxInput);
  return min >= MIN_BPM && max <= MAX_BPM && min <= max ? { min, max } : null;
}

export function randomBpm(min = MIN_BPM, max = MAX_BPM, random = Math.random) {
  return min + Math.floor(random() * (max - min + 1));
}
