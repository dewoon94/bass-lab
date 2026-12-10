import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { restoreData } from './lab-data.mjs';

const STORAGE_KEY = 'bass-lab-v1';

// [01] 로컬 저장 | 한 번의 갱신을 한 키에 기록하고 저장 순서를 유지한다.
export function useLabStorage() {
  const [data, setData] = useState(() => restoreData(null));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const dataRef = useRef(data);
  const pending = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (!active) return;
      dataRef.current = restoreData(value);
      setData(dataRef.current);
      setReady(true);
    }).catch(() => {
      if (active) setError('연습 데이터를 열지 못했습니다. 앱을 다시 열어 주세요.');
    });
    return () => { active = false; };
  }, []);

  function update(change) {
    const next = change(dataRef.current);
    dataRef.current = next;
    setData(next);
    pending.current = pending.current.catch(() => {}).then(() =>
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, version: 1 }))
    ).then(() => setError('')).catch(() => {
      setError('기기에 저장하지 못했습니다. 변경을 한 번 더 적용해 저장을 다시 시도하세요.');
    });
  }

  return { data, ready, error, update };
}
