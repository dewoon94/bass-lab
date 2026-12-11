import { MAX_BPM, MIN_BPM } from './practice.mjs';

export const FEATURES = {
  home: '메트로놈',
  circle: 'Note Hunt',
  scale: '스케일',
  harmony: '화성',
  technique: '리듬·테크닉',
};

// [01] 사용자 설정 | 튜닝은 1번 현부터 저장한다.
export const TUNINGS = {
  4: ['G', 'D', 'A', 'E'],
  5: ['G', 'D', 'A', 'E', 'B'],
  6: ['C', 'G', 'D', 'A', 'E', 'B'],
};

export const DEFAULT_SETTINGS = {
  bpm: 100, timeSignature: '4/4', volume: 100, randomMin: '60', randomMax: '170',
  tuning: TUNINGS[6], huntMin: 1, huntMax: 6, huntRepeats: 4, huntAuto: true,
  huntMode: 'forward', huntStringDirection: 'descending',
  keepAwake: true, theme: 'dark', bassSound: true, clickSound: 'digital',
  scale: { root: 'C', mode: 'Ionian', descending: false, auto: true, rootCycle: 'fifths', bpm: null },
  harmony: { root: 'C', type: 'interval', chord: 'major', interval: 'P5', target: 0, below: false, auto: true },
};

export function restoreData(serialized) {
  if (serialized == null) return { settings: DEFAULT_SETTINGS, routines: [], history: [] };
  const data = JSON.parse(serialized);
  if (data.version !== 1 || !Array.isArray(data.routines) || !Array.isArray(data.history)) {
    throw new Error('Unsupported Bass Lab data');
  }
  return {
    routines: data.routines,
    history: data.history,
    settings: {
      ...DEFAULT_SETTINGS, ...data.settings,
      scale: { ...DEFAULT_SETTINGS.scale, ...data.settings?.scale },
      harmony: { ...DEFAULT_SETTINGS.harmony, ...data.settings?.harmony },
    },
  };
}

// [02] 루틴 | 실행할 때 항목과 연습 설정을 고정해 편집의 영향을 받지 않는다.
export function validateRoutine(name, items) {
  return name.trim().length > 0 && items.length > 0 && items.every((item) =>
    Object.hasOwn(FEATURES, item.feature) &&
    /^\d+$/.test(item.minutes) && Number(item.minutes) >= 1 && Number(item.minutes) <= 120 &&
    /^\d+$/.test(item.bpm) && Number(item.bpm) >= MIN_BPM && Number(item.bpm) <= MAX_BPM
  );
}

export function moveRoutineItem(items, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function makeRun({ feature, bpm, routine }, now, date) {
  return { feature, bpm, routine, index: 0, startedAt: now, date, allTimed: true };
}

export function finishRunStep(run, reason, now, date) {
  const nextItem = reason !== 'stopped' && run.routine?.items[run.index + 1];
  const allTimed = run.allTimed && reason === 'timed';
  const finishedRoutine = Boolean(run.routine && !nextItem && allTimed);
  const routineResult = run.routine && !nextItem ? (finishedRoutine ? 'completed' : 'incomplete') : null;
  const entry = {
    date: run.date, feature: run.feature, bpm: run.bpm,
    seconds: Math.max(0, Math.floor((now - run.startedAt) / 1000)),
    routine: run.routine?.name, routineResult, reason,
  };
  return {
    entry,
    next: nextItem ? {
      ...run, index: run.index + 1, feature: nextItem.feature,
      bpm: Number(nextItem.bpm), startedAt: now, date, allTimed,
    } : null,
  };
}
