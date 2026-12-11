import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CHORDS, HARMONY_TYPES, INTERVALS, MODES, PITCHES, ROOTS, matchingFrets } from '../theory.mjs';
import { FEATURES, TUNINGS, moveRoutineItem, validateRoutine } from '../lab-data.mjs';
import { MIN_BPM, MAX_BPM } from '../practice.mjs';

export const themeColors = { dark: '#0B0D10', graphite: '#191E27' };

export function Action({ label, onPress, primary = false, disabled = false, selected, compact = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, ...(selected == null ? {} : { selected }) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, compact && styles.compact,
        (primary || selected) && styles.primary,
        (pressed || disabled) && styles.dim,
      ]}>
      <Text style={[styles.buttonText, (primary || selected) && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

function Choices({ label, values, value, onChange }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {values.map(([key, text]) => (
          <Action key={String(key)} label={text} selected={value === key} onPress={() => onChange(key)} compact />
        ))}
      </View>
    </View>
  );
}

export function Page({ title, onBack, children }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
      <View style={styles.row}>
        <Action label="← 홈" onPress={onBack} compact />
        <Text style={styles.title}>{title}</Text>
      </View>
      {children}
    </ScrollView>
  );
}

const roots = ROOTS.map((note) => [note, note]);
const autoOptions = [[true, '자동'], [false, '수동']];

// [01] 스케일·화성 | 표시할 음과 박자 진행 상태는 공통 연습 세션에서 전달한다.
export function TheoryScreen({ feature, options, activeRoot, steps, index, onChange, onNext, onListen, bassSound, playing, onToggle, tuning, tempoControls, routine, onBack }) {
  const scale = feature === 'scale';
  const [showFrets, setShowFrets] = useState(false);
  return (
    <Page title={FEATURES[feature]} onBack={onBack}>
      {routine}
      <View style={styles.prompt}>
        {scale && <Text style={styles.label}>현재 루트 · {activeRoot}</Text>}
        <Text style={styles.label}>{steps[index].degree}</Text>
        <Text style={styles.note}>{steps[index].note}</Text>

      </View>
      <View style={styles.row}>
        <Action label={playing ? '■ STOP' : '▶ START'} onPress={onToggle} primary />
        <Action label="NEXT →" onPress={onNext} />
        {bassSound && <Action label="현재 음 듣기" onPress={onListen} />}
      </View>
      <View style={styles.row}>
        {steps.map(({ note, degree }, position) => (
          <Text key={position} style={[styles.step, position === index && styles.currentStep]}>
            {note} · {degree}
          </Text>
        ))}
      </View>
      <Action label={showFrets ? '지판 위치 숨기기' : '지판 위치 보기'} onPress={() => setShowFrets((shown) => !shown)} />
      {showFrets && (
        <View style={styles.card}>
          <Text style={styles.label}>현재 음 · 0–12프렛</Text>
          {tuning.map((openNote, string) => (
            <Text key={string} style={styles.label}>
              {string + 1}현 · {matchingFrets(openNote, steps[index].note, 12).join(', ')}프렛
            </Text>
          ))}
        </View>
      )}
      {tempoControls}
      <Choices label="진행" values={autoOptions} value={options.auto} onChange={(auto) => onChange({ auto })} />
      <Choices label={scale ? "시작 루트" : "루트"} values={roots} value={options.root} onChange={(root) => onChange({ root })} />
      {scale ? (
        <>
          <Choices label="루트 전환 · 스케일 한 바퀴마다"
            values={ [['fixed', '고정'], ['fifths', '5도권'], ['chromatic', '반음씩']] }
            value={options.rootCycle ?? 'fifths'} onChange={(rootCycle) => onChange({ rootCycle })} />
          <Choices label="모드" values={Object.keys(MODES).map((mode) => [mode, mode])} value={options.mode} onChange={(mode) => onChange({ mode })} />
          <Choices label="방향" values={[[false, '상행'], [true, '하행']]} value={options.descending} onChange={(descending) => onChange({ descending })} />
        </>
      ) : (
        <>
          <Choices label="연습 유형" values={Object.entries(HARMONY_TYPES)} value={options.type} onChange={(type) => onChange({ type })} />
          {options.type === 'interval' ? (
            <Choices label="음정" values={Object.entries(INTERVALS).map(([key, interval]) => [key, interval[2]])} value={options.interval} onChange={(interval) => onChange({ interval })} />
          ) : (
            <Choices label="코드" values={Object.entries(CHORDS).map(([key, chord]) => [key, chord[0]])} value={options.chord} onChange={(chord) => onChange({ chord, target: 0 })} />
          )}
          {['target', 'approach', 'enclosure'].includes(options.type) && (
            <Choices label="목표 도수" values={CHORDS[options.chord][1].map((tone, i) => [i, tone[2]])} value={options.target} onChange={(target) => onChange({ target })} />
          )}
          {['approach', 'enclosure'].includes(options.type) && (
            <Choices label="접근 순서" values={[[true, '아래부터'], [false, '위부터']]} value={options.below} onChange={(below) => onChange({ below })} />
          )}
        </>
      )}
    </Page>
  );
}

export function TempoControls({ tempo, bpm, onAdjust, onSetBpm }) {
  const [draft, setDraft] = useState(null);
  const enteredBpm = Number(draft);
  const valid = /^\d+$/.test(draft ?? '') && enteredBpm >= MIN_BPM && enteredBpm <= MAX_BPM;
  function applyTempo() {
    if (!valid) return;
    onSetBpm(enteredBpm);
    setDraft(null);
  }
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{tempo}</Text>
      <View style={styles.row}>
        <TextInput accessibilityLabel="템포 직접 입력" keyboardType="number-pad" maxLength={3}
          value={draft ?? String(bpm)} onChangeText={setDraft} onSubmitEditing={applyTempo}
          style={styles.input} />
        <Action label="BPM 적용" disabled={!valid} onPress={applyTempo} compact />
      </View>
      <View style={styles.row}>
        {[-5, -1, 1, 5].map((step) => (
          <Action key={step} label={(step > 0 ? '+' : '') + step + ' BPM'} onPress={() => onAdjust(step)} compact />
        ))}
      </View>
    </View>
  );
}

export function SettingsScreen({ settings, onChange, onBack }) {
  const count = settings.tuning.length;
  const strings = Array.from({ length: count }, (_, i) => [i + 1, `${i + 1}현`]);
  return (
    <Page title="설정" onBack={onBack}>
      <Choices label="베이스 현 수" values={[4, 5, 6].map((n) => [n, `${n}현`])} value={count}
        onChange={(n) => onChange({ tuning: TUNINGS[n], huntMin: 1, huntMax: n })} />
      {settings.tuning.map((note, i) => (
        <Choices key={i} label={`${i + 1}번 현 개방음`} values={PITCHES.map((pitch) => [pitch, pitch])}
          value={note} onChange={(pitch) => onChange({ tuning: settings.tuning.map((old, string) => string === i ? pitch : old) })} />
      ))}
      <Choices label="Note Hunt · 낮은 현 번호" values={strings.filter(([n]) => n <= settings.huntMax)} value={settings.huntMin} onChange={(huntMin) => onChange({ huntMin })} />
      <Choices label="Note Hunt · 높은 현 번호" values={strings.filter(([n]) => n >= settings.huntMin)} value={settings.huntMax} onChange={(huntMax) => onChange({ huntMax })} />
      <Choices label="현당 반복 횟수" values={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, String(n)])} value={settings.huntRepeats} onChange={(huntRepeats) => onChange({ huntRepeats })} />
      <Choices label="Note Hunt 진행" values={autoOptions} value={settings.huntAuto} onChange={(huntAuto) => onChange({ huntAuto })} />
      <Choices label="베이스 음표 소리" values={[[true, '켜기'], [false, '끄기']]}
        value={settings.bassSound} onChange={(bassSound) => onChange({ bassSound })} />
      <Choices label="메트로놈 클릭음"
        values={ [['digital', '선명'], ['warm', '따뜻함'], ['bright', '밝음'], ['mechanical', '기계식'], ['original', '기존']] }
        value={settings.clickSound} onChange={(clickSound) => onChange({ clickSound })} />
      <Choices label="연습 중 화면 켜두기" values={[[true, '켜기'], [false, '끄기']]} value={settings.keepAwake} onChange={(keepAwake) => onChange({ keepAwake })} />
      <Choices label="테마" values={[[ 'dark', '다크'], ['graphite', '그래파이트']]} value={settings.theme} onChange={(theme) => onChange({ theme })} />
      <Text style={styles.label}>BPM, 박자표와 클릭 음량은 홈의 메트로놈에서 조절합니다.</Text>
    </Page>
  );
}

// [02] 개인 루틴 | 항목에 연습 설정 사본을 저장한다.
export function RoutineScreen({ routines, settings, onBack, onSave, onDelete, onStart }) {
  const [draft, setDraft] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [changed, setChanged] = useState(false);
  const saved = draft && validateRoutine(draft.name, draft.items);
  function changeItem(index, patch) {
    setDraft((current) => ({ ...current, items: current.items.map((item, i) => i === index ? { ...item, ...patch } : item) }));
    setChanged(true);
  }
  return (
    <Page title="개인 루틴" onBack={onBack}>
      {draft ? (
        <>
          <TextInput accessibilityLabel="루틴 이름" placeholder="루틴 이름" placeholderTextColor="#A1AAB9" maxLength={60}
            value={draft.name} onChangeText={(name) => { setDraft({ ...draft, name }); setChanged(true); }} style={styles.input} />
          {draft.items.map((item, index) => (
            <View key={item.id} style={styles.card}>
              <Choices label={`${index + 1}번째 연습`} values={Object.entries(FEATURES)} value={item.feature}
                onChange={(feature) => changeItem(index, { feature })} />
              <View style={styles.row}>
                <NumberField label="분" value={String(item.minutes)} onChange={(minutes) => changeItem(index, { minutes })} />
                <NumberField label="BPM" value={String(item.bpm)} onChange={(bpm) => changeItem(index, { bpm })} />
              </View>
              <View style={styles.row}>
                <Action label="↑ 위로" disabled={index === 0} onPress={() => { setDraft({ ...draft, items: moveRoutineItem(draft.items, index, -1) }); setChanged(true); }} compact />
                <Action label="↓ 아래로" disabled={index === draft.items.length - 1} onPress={() => { setDraft({ ...draft, items: moveRoutineItem(draft.items, index, 1) }); setChanged(true); }} compact />
                <Action label="항목 삭제" onPress={() => { setDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) }); setChanged(true); }} compact />
                <Action label="현재 설정 적용" onPress={() => changeItem(index, { settings })} compact />
              </View>
            </View>
          ))}
          <View style={styles.row}>
            <Action label="+ 항목" onPress={() => {
              setDraft({ ...draft, items: [...draft.items, { id: newId(), feature: 'circle', minutes: '10', bpm: String(settings.bpm), settings }] });
              setChanged(true);
            }} />
            <Action label="저장" primary disabled={!saved} onPress={() => {
              onSave({ ...draft, name: draft.name.trim() });
              setDraft(null);
              setChanged(false);
            }} />
            <Action label={changed ? '변경 취소' : '닫기'} onPress={() => { setDraft(null); setChanged(false); }} />
          </View>
          {!saved && <Text style={styles.label}>이름과 연습 항목을 입력하세요. 시간은 1–120분, BPM은 60–170입니다.</Text>}
        </>
      ) : (
        <>
          <Action label="+ 새 루틴" onPress={() => setDraft({ id: newId(), name: '', items: [] })} primary />
          {routines.length === 0 && <Text style={styles.label}>같은 연습을 반복하려면 순서와 시간을 저장하세요.</Text>}
          {routines.map((routine) => (
            <View key={routine.id} style={styles.card}>
              <Text style={styles.subhead}>{routine.name}</Text>
              {routine.items.map((item, i) => (
                <Text key={item.id} style={styles.label}>{i + 1}. {FEATURES[item.feature]} · {item.minutes}분 · {item.bpm} BPM</Text>
              ))}
              <View style={styles.row}>
                <Action label="시작" primary onPress={() => onStart(routine)} />
                <Action label="편집" onPress={() => { setDraft(routine); setConfirmDelete(null); }} />
                <Action label={confirmDelete === routine.id ? '삭제 확정' : '삭제'} onPress={() => {
                  if (confirmDelete !== routine.id) { setConfirmDelete(routine.id); return; }
                  onDelete(routine.id);
                  setConfirmDelete(null);
                }} />
              </View>
            </View>
          ))}
        </>
      )}
    </Page>
  );
}

export function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function NumberField({ label, value, onChange }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} keyboardType="number-pad" maxLength={3}
        value={value} onChangeText={onChange} style={styles.input} />
    </View>
  );
}

function dayOf(date) {
  return new Date(date).toLocaleDateString('ko-KR');
}

export function HistoryScreen({ history, onBack }) {
  const totals = new Map();
  for (const entry of history) {
    const date = dayOf(entry.date);
    totals.set(date, (totals.get(date) ?? 0) + entry.seconds);
  }
  return (
    <Page title="연습 기록" onBack={onBack}>
      {history.length === 0 && <Text style={styles.label}>첫 연습을 마치면 여기에 기록됩니다.</Text>}
      {[...totals].map(([day, seconds]) => (
        <View key={day} style={styles.card}>
          <Text style={styles.subhead}>{day} · {duration(seconds)}</Text>
          {history.filter((entry) => dayOf(entry.date) === day).map((entry) => (
            <Text key={entry.id} style={styles.label}>
              {FEATURES[entry.feature]} · {duration(entry.seconds)} · 시작 {entry.bpm} BPM
              {entry.routine ? ` · ${entry.routine}` : ''}
              {entry.routineResult ? ` · ${entry.routineResult === 'completed' ? '루틴 완료' : '루틴 미완료'}` : ''}
            </Text>
          ))}
        </View>
      ))}
    </Page>
  );
}

export function duration(seconds) {
  return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}

export function RoutineBanner({ run, left, onNext, onStop }) {
  return (
    <View style={styles.card}>
      <Text style={styles.subhead}>{run.routine.name} · {run.index + 1}/{run.routine.items.length}</Text>
      <Text style={styles.label}>{FEATURES[run.feature]} · 남은 시간 {duration(left)}</Text>
      <View style={styles.row}>
        <Action label="다음 항목" onPress={onNext} compact />
        <Action label="루틴 종료" onPress={onStop} compact />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' },
  title: { color: '#F5F7FB', fontSize: 26, fontWeight: '800', flexShrink: 1 },
  subhead: { color: '#F5F7FB', fontSize: 18, fontWeight: '700' },
  label: { color: '#B8C1D0', fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  group: { gap: 6 },
  card: { backgroundColor: '#202733', borderRadius: 14, gap: 10, padding: 14 },
  button: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10, backgroundColor: '#262D39' },
  compact: { paddingHorizontal: 12 },
  primary: { backgroundColor: '#77E3CA' },
  dim: { opacity: 0.48 },
  buttonText: { color: '#F5F7FB', fontSize: 14, fontWeight: '700' },
  primaryText: { color: '#101D1B' },
  input: { minHeight: 48, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#262D39', color: '#F5F7FB', fontSize: 16 },
  prompt: { alignItems: 'center', backgroundColor: '#1C232D', borderRadius: 16, padding: 16 },
  note: { fontSize: 66, color: '#77E3CA', fontWeight: '800' },
  step: { borderRadius: 6, backgroundColor: '#202733', padding: 8, color: '#B8C1D0' },
  currentStep: { backgroundColor: '#77E3CA', color: '#101D1B' },
});
