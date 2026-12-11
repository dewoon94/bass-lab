// ============================================================================
// [01] IMPORT | React, 화면 구성 요소, 오디오
// ============================================================================
import React, { useState, useEffect, useRef } from 'react';
import {
  AppState,
  BackHandler,
  Platform,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { useLabStorage } from './useLabStorage';
import { DEFAULT_SETTINGS, FEATURES, finishRunStep, makeRun } from './lab-data.mjs';
import { exerciseMidi, harmonySteps, nextScalePosition, pitchClass, scaleSteps } from './theory.mjs';
import { BASS_SAMPLES, CLICK_SAMPLES } from './practice-audio';
import {
  Action, HistoryScreen, Page, RoutineBanner, RoutineScreen, SettingsScreen,
  TheoryScreen, TempoControls, duration, newId, themeColors,
} from './components/V1Screens';

import {
  CIRCLE_NOTES,
  MAX_BPM,
  MIN_BPM,
  TIME_SIGNATURES,
  changeStringDirection,
  metronomeTiming,
  nextClickPlan,
  nextHuntNote,
  playHuntClick,
  randomBpm,
  readRandomRange,
  startHunt,
} from './practice.mjs';

function AwakeDuringPractice() {
  useKeepAwake();
  return null;
}

function routineItemSettings(item, bpm) {
  return { ...DEFAULT_SETTINGS, ...item.settings, bpm, scale: { ...DEFAULT_SETTINGS.scale, ...item.settings?.scale } };
}

function huntStrings(settings) {
  return { min: settings.huntMin, max: settings.huntMax, repeats: settings.huntRepeats };
}

// ============================================================================
// [03] APP | 앱의 상태(state), 기능(function), 화면(UI)을 관리
// ============================================================================
export default function App() {
  // --------------------------------------------------------------------------
  // [03-1] 화면과 사용자 설정 | 루틴 항목 설정은 실행 중에만 적용한다.
  const [screen, setScreen] = useState('home');
  const { data, ready, error, update } = useLabStorage();
  const [routineSettings, setRoutineSettings] = useState(null);
  const settings = routineSettings ?? data.settings;
  const { timeSignature, volume, randomMin, randomMax } = settings;
  const bpm = screen === 'scale' && !routineSettings ? settings.scale.bpm ?? settings.bpm : settings.bpm;
  const randomRange = readRandomRange(randomMin.trim(), randomMax.trim());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [clockVersion, setClockVersion] = useState(0);
  const [isEditingBpm, setIsEditingBpm] = useState(false);
  const [bpmInput, setBpmInput] = useState('');
  const [run, setRun] = useState(null);
  const [left, setLeft] = useState(0);
  const runRef = useRef(null);
  const finishRef = useRef(null);

  function changeSettings(patch) {
    if (runRef.current?.routine) {
      setRoutineSettings((current) => ({ ...current, ...patch }));
    } else {
      update((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
    }
  }

  function setBpm(bpm) {
    if (screen === 'scale' && !runRef.current?.routine) changeSettings({ scale: { ...settings.scale, bpm } });
    else changeSettings({ bpm });
  }
  const setTimeSignature = (timeSignature) => changeSettings({ timeSignature });
  const setVolume = (volume) => changeSettings({ volume });
  const setRandomMin = (randomMin) => changeSettings({ randomMin });
  const setRandomMax = (randomMax) => changeSettings({ randomMax });

  // [03-2] Note Hunt와 스케일·화성의 현재 프롬프트
  const [huntProgress, setHuntProgress] = useState(() => startHunt('forward', 'descending'));
  const huntRef = useRef(huntProgress);
  const { mode: circleMode, stringDirection } = huntProgress;
  const [prompt, setPrompt] = useState({ root: null, position: 0 });
  const theoryRef = useRef({ root: null, position: 0, sounded: false });
  const theoryOptions = screen === 'scale' || screen === 'harmony' ? settings[screen] : null;
  const effectiveRoot = prompt.root ?? theoryOptions?.root;
  const steps = screen === 'scale'
    ? scaleSteps(effectiveRoot, theoryOptions.mode, theoryOptions.descending)
    : screen === 'harmony' ? harmonySteps(theoryOptions) : null;
  const displayedPosition = steps ? prompt.position % steps.length : 0;

  function updateHunt(nextProgress) {
    huntRef.current = nextProgress;
    setHuntProgress(nextProgress);
  }

  function setTheoryPrompt(position, sounded = false, root = null) {
    theoryRef.current = { root, position, sounded };
    setPrompt({ root, position });
  }

  function performTheoryStep(advance) {
    const current = theoryRef.current;
    const cursor = { root: current.root ?? theoryOptions.root, position: current.position };
    const next = !advance ? cursor : screen === 'scale'
      ? nextScalePosition(cursor, steps.length, theoryOptions.rootCycle)
      : { ...cursor, position: (cursor.position + 1) % steps.length };
    setTheoryPrompt(next.position, isPlaying, next.root);
    playBass(exerciseMidi(screen, { ...theoryOptions, root: next.root }, next.position));
  }

  function resetExercise(feature, configuration) {
    if (feature === 'circle') {
      updateHunt(startHunt(configuration.huntMode, configuration.huntStringDirection, Math.random, huntStrings(configuration)));
    }
    setTheoryPrompt(0);
  }

  // [03-3] 세션 시작·전환·종료 | 기록에는 실제 경과 시간과 시작 BPM을 저장한다.
  function configureRun(next, configuration) {
    runRef.current = next;
    setRun(next);
    setScreen(next.feature);
    setLeft(Number(next.routine?.items[next.index].minutes ?? 0) * 60);
    setRoutineSettings(next.routine ? configuration : null);
    resetExercise(next.feature, configuration);
    setClockVersion((version) => version + 1);
    setIsPlaying(true);
  }

  function finish(reason) {
    const active = runRef.current;
    if (!active) return;
    stopBass();
    theoryRef.current.sounded = false;
    const { entry, next } = finishRunStep(active, reason, performance.now(), new Date().toISOString());
    update((current) => ({ ...current, history: [{ ...entry, id: newId() }, ...current.history] }));
    if (next) {
      const item = next.routine.items[next.index];
      configureRun(next, routineItemSettings(item, next.bpm));
      return;
    }
    runRef.current = null;
    setRun(null);
    setIsPlaying(false);
    setRoutineSettings(null);
    if (active.routine) setScreen('routine');
  }
  finishRef.current = finish;

  function navigate(target) {
    finish('stopped');
    stopBass();
    setScreen(target);
    resetExercise(target, data.settings);
  }

  function startRoutine(routine) {
    const item = routine.items[0];
    const tempo = Number(item.bpm);
    const next = makeRun({ feature: item.feature, bpm: tempo, routine }, performance.now(), new Date().toISOString());
    configureRun(next, routineItemSettings(item, tempo));
  }

  function quickStart(feature) {
    finish('stopped');
    const tempo = feature === 'scale' ? data.settings.scale.bpm ?? data.settings.bpm : data.settings.bpm;
    const next = makeRun({ feature, bpm: tempo }, performance.now(), new Date().toISOString());
    configureRun(next, data.settings);
  }

  function togglePractice() {
    if (runRef.current) {
      finish('stopped');
      return;
    }
    const next = makeRun({ feature: screen, bpm }, performance.now(), new Date().toISOString());
    runRef.current = next;
    setRun(next);
    setIsPlaying(true);
  }

  useEffect(() => {
    if (!run?.routine) return;
    const durationMs = Number(run.routine.items[run.index].minutes) * 60_000;
    function refresh() {
      if (runRef.current !== run) return;
      const remaining = durationMs - (performance.now() - run.startedAt);
      setLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0) finishRef.current('timed');
    }
    refresh();
    const timer = setInterval(refresh, 250);
    return () => clearInterval(timer);
  }, [run]);

  // --------------------------------------------------------------------------
  // [03-7] METRONOME AUDIO | 일반 클릭음과 강박 클릭음
  // --------------------------------------------------------------------------
  const [click, accent, secondary = accent, subdivision = click] = CLICK_SAMPLES[settings.clickSound] ?? CLICK_SAMPLES.digital;
  const player = useAudioPlayer(click);
  const accentPlayer = useAudioPlayer(accent);
  const secondaryPlayer = useAudioPlayer(secondary);
  const subdivisionPlayer = useAudioPlayer(subdivision);
  const bassPlayer = useAudioPlayer(null);
  const bassRequest = useRef(0);
  const bassMidi = useRef(null);
  const leaveScreen = useRef(null);
  leaveScreen.current = () => navigate('home');

  function stopBass() {
    bassRequest.current += 1;
    bassPlayer.pause();
  }

  async function playBass(midi) {
    const source = BASS_SAMPLES[midi];
    if (!settings.bassSound || !source) return;
    const request = ++bassRequest.current;
    try {
      if (bassMidi.current !== midi) {
        bassPlayer.pause();
        bassPlayer.replace(source);
        bassMidi.current = midi;
      } else {
        await bassPlayer.seekTo(0);
      }
      if (request === bassRequest.current) {
        bassPlayer.volume = 0.62;
        bassPlayer.play();
      }
    } catch (error) {
      console.log('Bass note playback error:', error);
    }
  }

  function nextHuntWithSound() {
    const next = nextHuntNote(huntRef.current);
    updateHunt(next);
    playBass(36 + pitchClass(CIRCLE_NOTES[next.noteIndex]));
  }

  // --------------------------------------------------------------------------
  useEffect(() => {
    player.volume = volume / 100;
    accentPlayer.volume = volume / 100;
    secondaryPlayer.volume = volume / 100;
    subdivisionPlayer.volume = volume / 100;
  }, [player, accentPlayer, secondaryPlayer, subdivisionPlayer, volume]);

  const advanceOnClick = useRef(null);
  advanceOnClick.current = () => {
    if (screen === 'circle' && settings.huntAuto) {
      const next = playHuntClick(huntRef.current);
      updateHunt(next);
      playBass(36 + pitchClass(CIRCLE_NOTES[next.noteIndex]));
    }
    if (steps && theoryOptions.auto) performTheoryStep(theoryRef.current.sounded);
  };

  useEffect(() => {
    if (Platform.OS !== 'android' || screen === 'home') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveScreen.current();
      return true;
    });
    return () => subscription.remove();
  }, [screen]);

  // [04] 메트로놈 | 앱이 활성 상태일 때만 클릭을 예약한다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        bassRequest.current += 1;
        bassPlayer.pause();
        finishRef.current('stopped');
      }
    });
    return () => subscription.remove();
  }, [bassPlayer]);

  useEffect(() => {
    if (!isPlaying) {
      setCurrentBeat(-1);
      return;
    }

    const { clicks, intervalMs } = metronomeTiming(timeSignature, bpm);
    let cancelled = false;
    let timer;
    let clickIndex = 0;
    let dueAt = performance.now();

    // [04-1] 6/8의 두 점4분음표와 네 개의 세분음에 각 음색을 배정한다.
    const voices = timeSignature === '6/8'
      ? [accentPlayer, subdivisionPlayer, subdivisionPlayer, secondaryPlayer, subdivisionPlayer, subdivisionPlayer]
      : [accentPlayer];

    async function playClick(beat) {
      const sound = voices[beat] ?? player;
      try {
        await sound.seekTo(0);
        if (!cancelled) sound.play();
      } catch (error) {
        console.log('Metronome error:', error);
      }
    }

    function tick() {
      if (cancelled) return;
      const plan = nextClickPlan(performance.now(), dueAt, clickIndex, intervalMs);
      const beat = plan.clickIndex % clicks;
      clickIndex = plan.clickIndex + 1;
      dueAt = plan.nextDueAt;

      setCurrentBeat(beat);
      advanceOnClick.current();
      void playClick(beat);
      timer = setTimeout(tick, Math.max(0, Math.ceil(dueAt - performance.now())));
    }

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      player.pause();
      accentPlayer.pause();
      secondaryPlayer.pause();
      subdivisionPlayer.pause();
    };
  }, [isPlaying, bpm, timeSignature, player, accentPlayer, secondaryPlayer, subdivisionPlayer, screen, clockVersion]);

  const meter = metronomeTiming(timeSignature, bpm);

  // --------------------------------------------------------------------------
  // [05] METRONOME CONTROLS | BPM 버튼, 랜덤, 직접 입력
  // ==========================================================================
  // [05-1] BPM을 +/-1 또는 +/-5 조절, 설정 범위를 벗어나지 않도록 제한
  function changeBpm(amount) {
    setBpm(Math.min(MAX_BPM, Math.max(MIN_BPM, bpm + amount)));
  }

  // [05-2] 랜덤 BPM
  function shuffleBpm() {
    if (randomRange) setBpm(randomBpm(randomRange.min, randomRange.max));
  }

  // [05-3] BPM 숫자를 누르면 직접 입력 모드 시작
  function startBpmEdit() {
    setBpmInput(String(bpm));
    setIsEditingBpm(true);
  }

  // [05-4] 입력한 BPM 적용 후 키보드 닫기
  function confirmBpm() {
    const value = parseInt(bpmInput, 10);

    if (!Number.isNaN(value)) {
      const adjusted = Math.min(MAX_BPM, Math.max(MIN_BPM, value));
      setBpm(adjusted);
    }
    setIsEditingBpm(false);
    Keyboard.dismiss();
  }

  // ==========================================================================
  // [06] 모든 화면이 같은 세션·저장 상태를 사용한다.
  const rootStyle = [styles.container, { backgroundColor: themeColors[settings.theme] ?? themeColors.dark }];
  const goHome = () => navigate('home');
  const routineBanner = run?.routine
    ? <RoutineBanner run={run} left={left} onNext={() => finish('next')} onStop={() => finish('stopped')} />
    : null;
  const awake = isPlaying && settings.keepAwake ? <AwakeDuringPractice /> : null;
  const saveNotice = error ? <Text style={styles.notice}>{error}</Text> : null;
  const tempo = bpm + ' BPM · ' + meter.unit + ' 기준';

  const tempoControls = <TempoControls tempo={tempo} bpm={bpm} onAdjust={changeBpm} onSetBpm={setBpm} />;

  let page;
  if (!ready) {
    page = <Text style={styles.notice}>{error || 'Bass Lab 불러오는 중…'}</Text>;
  } else if (screen === 'settings') {
    page = <SettingsScreen settings={settings} onChange={changeSettings} onBack={goHome} />;
  } else if (screen === 'history') {
    page = <HistoryScreen history={data.history} onBack={goHome} />;
  } else if (screen === 'routine') {
    page = <RoutineScreen routines={data.routines} settings={settings} onBack={goHome} onStart={startRoutine}
      onSave={(routine) => update((current) => ({
        ...current,
        routines: current.routines.some(({ id }) => id === routine.id)
          ? current.routines.map((old) => old.id === routine.id ? routine : old)
          : [...current.routines, routine],
      }))}
      onDelete={(id) => update((current) => ({ ...current, routines: current.routines.filter((routine) => routine.id !== id) }))} />;
  } else if (steps) {
    page = <TheoryScreen feature={screen} options={theoryOptions} activeRoot={effectiveRoot} steps={steps} index={displayedPosition}
      onChange={(options) => { changeSettings({ [screen]: { ...theoryOptions, ...options } }); setTheoryPrompt(0); }}
      onNext={() => performTheoryStep(true)}
      onListen={() => performTheoryStep(false)}
      bassSound={settings.bassSound}
      playing={isPlaying} onToggle={togglePractice} tuning={settings.tuning} tempoControls={tempoControls} routine={routineBanner} onBack={goHome} />;
  } else if (screen === 'technique') {
    page = <Page title={FEATURES.technique} onBack={goHome}>
      {routineBanner}
      {tempoControls}
      <Text style={styles.subtitle}>클릭에 맞춰 선택한 리듬이나 테크닉을 연습하세요.</Text>
      <Action label={isPlaying ? '■ STOP' : '▶ START'} onPress={togglePractice} primary />
    </Page>;
  }
  if (page) return <SafeAreaView style={rootStyle}><StatusBar barStyle="light-content" />{awake}{ready && saveNotice}{page}</SafeAreaView>;

  // [06-1] CIRCLE LAB SCREEN | 5도권 연습 화면 전체
  // ==========================================================================
  if (screen === 'circle') {
    return (
      <SafeAreaView style={rootStyle}>
        <StatusBar barStyle="light-content" />
        {awake}{saveNotice}
        <ScrollView keyboardShouldPersistTaps="handled">

        {/* [06-1] 뒤로가기: HOME 화면 */}
        <TouchableOpacity
          onPress={() => navigate('home')}
          style={{ padding: 24 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 18 }}>← BACK</Text>
        </TouchableOpacity>

        <View style={{ padding: 24 }}>
          {/* [06-2] CIRCLE LAB 제목 / 설명 */}
          <Text style={styles.logo}>CIRCLE LAB</Text>
          <Text style={styles.subtitle}>Circle of Fifths · Note Hunt</Text>
          <Text style={styles.settingLabel}>{settings.huntAuto ? '자동 진행' : '수동 진행'}</Text>
          {tempoControls}
          {routineBanner}

          {/* [06-3] 5도권 모드 버튼: 정방향 / 역방향 / 랜덤 */}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 32,
            }}>
            {[
              { label: '정방향', value: 'forward' },
              { label: '역방향', value: 'reverse' },
              { label: '랜덤', value: 'random' },
            ].map((mode) => (
              <TouchableOpacity
                key={mode.value}
                onPress={() => {
                  changeSettings({ huntMode: mode.value });
                  updateHunt(startHunt(mode.value, settings.huntStringDirection, Math.random, huntStrings(settings)));
                }}
                style={{
                  backgroundColor:
                    circleMode === mode.value ? '#77E3CA' : '#252830',
                  paddingVertical: 14,
                  paddingHorizontal: 18,
                  borderRadius: 12,
                }}>
                <Text
                  style={{
                    color: circleMode === mode.value ? '#101D1B' : '#FFFFFF',
                    fontSize: 14,
                    fontWeight: 'bold',
                  }}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* [06-4] 현 이동 방향 버튼: 6→1현 / 1→6현 */}
          <View style={{ marginTop: 24 }}>
            <Text
              style={{
                color: '#AAAAAA',
                fontSize: 14,
                marginBottom: 12,
              }}>
              {circleMode === 'random' ? '현 방향 · 사이클마다 추첨' : '현 방향'}
            </Text>

            <View
              style={{
                flexDirection: 'row',
                gap: 12,
              }}>
              {[
                { label: settings.huntMax + ' → ' + settings.huntMin + '현', value: 'descending' },
                { label: settings.huntMin + ' → ' + settings.huntMax + '현', value: 'ascending' },
              ].map((direction) => (
                <TouchableOpacity
                  key={direction.value}
                  disabled={circleMode === 'random'}
                  accessibilityState={{ disabled: circleMode === 'random', selected: stringDirection === direction.value }}
                  onPress={() => {
                    changeSettings({ huntStringDirection: direction.value });
                    updateHunt(changeStringDirection(huntRef.current, direction.value));
                  }}
                  style={{
                    flex: 1,
                    backgroundColor:
                      stringDirection === direction.value
                        ? '#77E3CA'
                        : '#252830',
                    paddingVertical: 14,
                    borderRadius: 12,
                    alignItems: 'center',
                  }}>
                  <Text
                    style={{
                      color: stringDirection === direction.value ? '#101D1B' : '#FFFFFF',
                      fontSize: 15,
                      fontWeight: 'bold',
                    }}>
                    {direction.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* [06-5] 연습할 음 표시: C, G, D ... */}
          <Text
            style={{
              color: '#77E3CA',
              fontSize: 72,
              fontWeight: 'bold',
              textAlign: 'center',
              marginTop: 32,
            }}>
            {CIRCLE_NOTES[huntProgress.noteIndex]}
          </Text>

          {/* [06-6] 현재 현과 반복 횟수 표시 카드 */}
          <View
            style={{
              backgroundColor: '#1C1F26',
              padding: 24,
              borderRadius: 16,
              marginTop: 24,
              alignItems: 'center',
            }}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 26,
                fontWeight: 'bold',
              }}>
              {huntProgress.string}현 · 개방음 {settings.tuning[huntProgress.string - 1]}
            </Text>
            <Text
              style={{
                color: '#AAAAAA',
                fontSize: 16,
                marginTop: 12,
              }}>
              반복 {huntProgress.count} / {settings.huntRepeats}
            </Text>
            <Text
              style={{
                color: '#77E3CA',
                fontSize: 13,
                marginTop: 12,
              }}>
              FIND THE NOTE
            </Text>
          </View>

          {/* [06-7] NEXT 버튼: 다음 음으로 수동 이동 + 사이클 계산 */}
          <TouchableOpacity
            onPress={nextHuntWithSound}
            style={{
              backgroundColor: '#77E3CA',
              paddingVertical: 16,
              borderRadius: 14,
              marginTop: 40,
              alignItems: 'center',
            }}>
            <Text
              style={{
                color: '#101D1B',
                fontSize: 18,
                fontWeight: 'bold',
              }}>
              NEXT →
            </Text>
          </TouchableOpacity>

          {/* [06-8] CIRCLE LAB 메트로놈 시작/중지 버튼 */}
          <TouchableOpacity
            onPress={togglePractice}
            style={{
              backgroundColor: '#252830',
              paddingVertical: 18,
              borderRadius: 14,
              marginTop: 16,
              alignItems: 'center',
            }}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: 'bold',
              }}>
              {isPlaying ? '■ STOP' : '▶ START'}
            </Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      </SafeAreaView>
    );
  }
  // ========================= [06] CIRCLE LAB SCREEN 끝 =========================

  // ==========================================================================
  // [07] HOME SCREEN | 메인 화면 전체
  // ==========================================================================
  return (
    <SafeAreaView style={rootStyle}>
      <StatusBar barStyle="light-content" />
      {awake}{saveNotice}

      {/* [07-1] HOME HEADER | BASS LAB 제목 */}
      <View style={styles.header}>
        <Text style={styles.logo}>BASS LAB</Text>
        {data.history.length > 0 && (
          <Text style={styles.subtitle}>최근 연습 · {FEATURES[data.history[0].feature]} · {duration(data.history[0].seconds)}</Text>
        )}
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled">
        {/* [07-2] TODAY'S LAB | 연습 메뉴 영역 */}
        <Text style={styles.sectionTitle}>연습 도구</Text>
        {routineBanner}
        {!run && data.history.length > 0 && (
          <Action label={FEATURES[data.history[0].feature] + ' 다시 시작'}
            onPress={() => quickStart(data.history[0].feature)} primary />
        )}

        {/* [07-2-A] CIRCLE LAB 카드: 누르면 circle 화면으로 이동 */}
        <TouchableOpacity
          style={styles.card}
          accessibilityRole="button"
          onPress={() => navigate('circle')}>
          <Text style={styles.icon}>⭕</Text>
          <View>
            <Text style={styles.cardTitle}>CIRCLE LAB</Text>
            <Text style={styles.cardDescription}>
              Circle of Fifths · Note Hunt
            </Text>
          </View>
        </TouchableOpacity>

        {/* [07-2-B] 스케일 연습 */}
        <TouchableOpacity style={styles.card} accessibilityRole="button" onPress={() => navigate('scale')}>
          <Text style={styles.icon}>🎼</Text>
          <View>
            <Text style={styles.cardTitle}>SCALE LAB</Text>
            <Text style={styles.cardDescription}>
              7개 모드 · 음명과 도수
            </Text>
          </View>
        </TouchableOpacity>

        {/* [07-2-C] 화성 연습 */}
        <TouchableOpacity style={styles.card} accessibilityRole="button" onPress={() => navigate('harmony')}>
          <Text style={styles.icon}>🎸</Text>
          <View>
            <Text style={styles.cardTitle}>HARMONY LAB</Text>
            <Text style={styles.cardDescription}>
              Approach · Enclosure · Chord Tone
            </Text>
          </View>
        </TouchableOpacity>
        {/* ================================================================ */}
        {/* [07-3] HOME METRONOME UI | 메트로놈 설정 패널 전체 */}
        {/* ================================================================ */}
        <View style={styles.metronome}>
          {/* [07-3-A] 제목과 RANDOM BPM 버튼 */}
          <View style={styles.metroTop}>
            <Text style={styles.metroLabel}>METRONOME</Text>
            <TouchableOpacity
              accessibilityState={{ disabled: !randomRange }}
              disabled={!randomRange}
              style={[styles.randomButton, !randomRange && { opacity: 0.45 }]}
              onPress={shuffleBpm}>
              <Text style={styles.randomText}>🎲 RANDOM</Text>
            </TouchableOpacity>
          </View>

          {/* [07-3-B] BPM 숫자 표시/입력 및 -1/+1 버튼 */}
          <View style={styles.bpmRow}>
            <TouchableOpacity
              style={styles.adjustButton}
              onPress={() => changeBpm(-1)}>
              <Text style={styles.adjustText}>−</Text>
            </TouchableOpacity>

            <View style={styles.bpmCenter}>
              {isEditingBpm ? (
                <TextInput
                  style={styles.bpmInput}
                  value={bpmInput}
                  onChangeText={setBpmInput}
                  keyboardType="number-pad"
                  maxLength={3}
                  autoFocus
                  selectTextOnFocus
                  onSubmitEditing={confirmBpm}
                  onBlur={confirmBpm}
                />
              ) : (
                <TouchableOpacity onPress={startBpmEdit}>
                  <Text style={styles.bpm}>{bpm}</Text>
                </TouchableOpacity>
              )}
              <Text style={styles.bpmText}>BPM · TAP TO EDIT</Text>
            </View>

            <TouchableOpacity
              style={styles.adjustButton}
              onPress={() => changeBpm(1)}>
              <Text style={styles.adjustText}>＋</Text>
            </TouchableOpacity>
          </View>

          {/* [07-3-C] BPM 직접 입력 중 표시되는 확인 버튼 */}
          {isEditingBpm && (
            <TouchableOpacity style={styles.confirmButton} onPress={confirmBpm}>
              <Text style={styles.confirmText}>✓ CONFIRM BPM</Text>
            </TouchableOpacity>
          )}

          {/* [07-3-D] BPM 빠른 조절: -5 / +5 */}
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => changeBpm(-5)}>
              <Text style={styles.quickText}>−5</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => changeBpm(5)}>
              <Text style={styles.quickText}>+5</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.settingLabel}>랜덤 BPM 범위</Text>
          <View style={styles.rangeRow}>
            <TextInput
              accessibilityLabel="랜덤 최소 BPM"
              keyboardType="number-pad"
              maxLength={3}
              value={randomMin}
              onChangeText={setRandomMin}
              style={styles.rangeInput}
            />
            <Text style={styles.status}>~</Text>
            <TextInput
              accessibilityLabel="랜덤 최대 BPM"
              keyboardType="number-pad"
              maxLength={3}
              value={randomMax}
              onChangeText={setRandomMax}
              style={styles.rangeInput}
            />
          </View>
          {!randomRange && (
            <Text style={styles.status}>60~170 사이에서 최소값과 최대값을 순서대로 입력하세요.</Text>
          )}

          <Text style={styles.settingLabel}>클릭 음량</Text>
          <View style={styles.signatureRow}>
            {[0, 25, 50, 75, 100].map((percent) => (
              <TouchableOpacity
                key={percent}
                accessibilityLabel={`음량 ${percent}%`}
                accessibilityState={{ selected: volume === percent }}
                onPress={() => setVolume(percent)}
                style={[styles.signatureButton, volume === percent && styles.signatureButtonActive]}>
                <Text style={[styles.signatureText, volume === percent && styles.signatureTextActive]}>
                  {percent}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* [07-3-E] 박자표 선택: 2/4, 3/4, 4/4, 6/8 */}
          <Text style={styles.settingLabel}>TIME SIGNATURE · BPM은 {meter.unit} 기준</Text>
          <View style={styles.signatureRow}>
            {TIME_SIGNATURES.map((signature) => (
              <TouchableOpacity
                key={signature}
                style={[
                  styles.signatureButton,
                  timeSignature === signature && styles.signatureButtonActive,
                ]}
                onPress={() => setTimeSignature(signature)}>
                <Text
                  style={[
                    styles.signatureText,
                    timeSignature === signature && styles.signatureTextActive,
                  ]}>
                  {signature}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* [07-3-F] 박자 표시 점: 현재 박자 활성화, 첫 박 테두리 강조 */}
          <View style={styles.beatRow}>
            {Array.from(
              { length: meter.clicks },
              (_, index) => (
                <View
                  key={index}
                  style={[
                    styles.beatDot,
                    currentBeat === index && styles.beatDotActive,
                    meter.accents.includes(index) && styles.firstBeatDot,
                  ]}
                />
              )
            )}
          </View>

          {/* [07-3-G] 메트로놈 재생/정지 버튼 */}
          <TouchableOpacity
            style={[styles.playButton, isPlaying && styles.stopButton]}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? '메트로놈 정지' : '메트로놈 시작'}
            onPress={togglePractice}>
            <Text style={[styles.playText, isPlaying && styles.stopText]}>
              {isPlaying ? '■' : '▶'}
            </Text>
          </TouchableOpacity>

          {/* [07-3-H] 현재 재생 상태와 박자표 표시 */}
          <Text style={styles.status}>
            {isPlaying ? 'PLAYING' : 'READY'}
            {'  ·  '}
            {timeSignature}
          </Text>
        </View>
        {/* ================= [07-3] HOME METRONOME UI 끝 ================= */}
      </ScrollView>

      {/* [07-4] 자주 쓰는 화면으로 이동 */}
      <View style={styles.bottomNav}>
        <Action label="홈" selected compact />
        <Action label="루틴" onPress={() => navigate('routine')} compact />
        <Action label="기록" onPress={() => navigate('history')} compact />
        <Action label="설정" onPress={() => navigate('settings')} compact />
      </View>
    </SafeAreaView>
  );
}
// ============================= [03] APP 끝 =============================

// ============================================================================
// [08] STYLES | 화면 디자인 (기능이 아닌 색상, 크기, 간격, 배치)
// ============================================================================
const styles = StyleSheet.create({
  notice: { color: '#FFC4C4', padding: 16 },
  // [08-1] METRONOME | 박자 점 표시
  beatRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 20,
  },
  beatDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#303640',
  },
  beatDotActive: {
    backgroundColor: '#FFFFFF',
  },
  firstBeatDot: {
    borderWidth: 2,
    borderColor: '#77E3CA',
  },

  // [08-2] GLOBAL | 앱 전체 배경, 헤더, 로고, 공통 텍스트
  container: {
    flex: 1,
    backgroundColor: '#0B0D10',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 18,
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subtitle: {
    color: '#747B86',
    fontSize: 13,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    color: '#747B86',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  // [08-3] HOME CARDS | CIRCLE / SCALE / LINE 카드
  card: {
    backgroundColor: '#15181D',
    borderRadius: 18,
    padding: 18,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    fontSize: 27,
    marginRight: 18,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  cardDescription: {
    color: '#777F8B',
    fontSize: 12,
    marginTop: 5,
  },

  // [08-4] METRONOME PANEL | 메트로놈 패널, 제목, 랜덤 버튼
  metronome: {
    marginTop: 8,
    backgroundColor: '#15181D',
    borderRadius: 22,
    padding: 18,
    alignItems: 'center',
  },
  metroTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metroLabel: {
    color: '#747B86',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  randomButton: {
    backgroundColor: '#20242A',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  randomText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  // [08-5] METRONOME BPM | BPM 숫자, 입력창, +/-1 버튼
  bpmRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 8,
  },
  bpmCenter: {
    width: 150,
    alignItems: 'center',
  },
  bpm: {
    color: '#FFFFFF',
    fontSize: 52,
    fontWeight: '900',
    textAlign: 'center',
  },
  bpmInput: {
    color: '#FFFFFF',
    fontSize: 52,
    fontWeight: '900',
    textAlign: 'center',
    width: 140,
    padding: 0,
    borderBottomWidth: 2,
    borderBottomColor: '#FFFFFF',
  },
  bpmText: {
    color: '#747B86',
    fontSize: 10,
    marginTop: 2,
  },
  adjustButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#20242A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adjustText: {
    color: '#FFFFFF',
    fontSize: 26,
  },

  // [08-6] METRONOME BPM EDIT | 직접 입력 확인, +/-5 빠른 조절
  confirmButton: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  confirmText: {
    color: '#0B0D10',
    fontSize: 12,
    fontWeight: '800',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickButton: {
    backgroundColor: '#20242A',
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickText: {
    color: '#9BA2AD',
    fontSize: 11,
    fontWeight: '700',
  },

  // [08-7] METRONOME SIGNATURE | 박자표 선택 버튼
  settingLabel: {
    color: '#747B86',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    alignSelf: 'flex-start',
    marginTop: 22,
    marginBottom: 10,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rangeInput: {
    color: '#FFFFFF',
    backgroundColor: '#252830',
    borderRadius: 8,
    padding: 12,
    minWidth: 70,
    textAlign: 'center',
  },
  signatureRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 7,
  },
  signatureButton: {
    flex: 1,
    backgroundColor: '#20242A',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  signatureButtonActive: {
    backgroundColor: '#FFFFFF',
  },
  signatureText: {
    color: '#9BA2AD',
    fontSize: 13,
    fontWeight: '800',
  },
  signatureTextActive: {
    color: '#0B0D10',
  },

  // [08-8] METRONOME PLAY | 재생/정지 버튼, 상태 텍스트
  playButton: {
    marginTop: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopButton: {
    backgroundColor: '#FF3B5C',
  },
  playText: {
    color: '#0B0D10',
    fontSize: 19,
    marginLeft: 3,
  },
  stopText: {
    color: '#FFFFFF',
    marginLeft: 0,
  },
  status: {
    color: '#747B86',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 9,
  },

  // [08-9] BOTTOM NAV | 하단 메뉴
  bottomNav: {
    height: 66,
    borderTopWidth: 1,
    borderTopColor: '#20242A',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  nav: {
    color: '#626974',
    fontSize: 10,
    fontWeight: '700',
  },
  activeNav: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
// ============================= [08] STYLES 끝 =============================
