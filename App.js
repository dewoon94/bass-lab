// ============================================================================
// [01] IMPORT | React, 화면 구성 요소, 오디오
// ============================================================================
import React, { useState, useEffect, useRef } from 'react';
import {
  AppState,
  SafeAreaView,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Keyboard,
} from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import {
  CIRCLE_NOTES,
  MAX_BPM,
  MIN_BPM,
  REPEATS_PER_STRING,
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

// ============================================================================
// [03] APP | 앱의 상태(state), 기능(function), 화면(UI)을 관리
// ============================================================================
export default function App() {
  // --------------------------------------------------------------------------
  // [03-1] NAVIGATION STATE | home / circle 화면 전환
  // --------------------------------------------------------------------------
  const [screen, setScreen] = useState('home');

  // --------------------------------------------------------------------------
  // [03-2] NOTE HUNT | 상태와 클릭·버튼이 공유하는 최신 진행 위치
  const [huntProgress, setHuntProgress] = useState(() => startHunt('forward', 'descending'));
  const huntRef = useRef(huntProgress);
  const { mode: circleMode, stringDirection } = huntProgress;

  function updateHunt(nextProgress) {
    huntRef.current = nextProgress;
    setHuntProgress(nextProgress);
  }

  // --------------------------------------------------------------------------
  // [03-5] METRONOME STATE | BPM, 재생, 박자표, 현재 박자
  // --------------------------------------------------------------------------
  const [bpm, setBpm] = useState(randomBpm);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeSignature, setTimeSignature] = useState('4/4');
  const [currentBeat, setCurrentBeat] = useState(-1);

  // [03-6] METRONOME STATE | BPM 숫자 직접 입력
  const [isEditingBpm, setIsEditingBpm] = useState(false);
  const [bpmInput, setBpmInput] = useState('');
  const [randomMin, setRandomMin] = useState(String(MIN_BPM));
  const [randomMax, setRandomMax] = useState(String(MAX_BPM));
  const [volume, setVolume] = useState(100);
  const randomRange = readRandomRange(randomMin.trim(), randomMax.trim());

  // --------------------------------------------------------------------------
  // [03-7] METRONOME AUDIO | 일반 클릭음과 강박 클릭음
  // --------------------------------------------------------------------------
  const player = useAudioPlayer(require('./bass_lab_click_v2.wav'));
  const accentPlayer = useAudioPlayer(require('./bass_lab_accent.wav'));

  // --------------------------------------------------------------------------
  useEffect(() => {
    player.volume = volume / 100;
    accentPlayer.volume = volume / 100;
  }, [player, accentPlayer, volume]);

  // [04] 메트로놈 | 앱이 활성 상태일 때만 클릭을 예약한다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setIsPlaying(false);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      setCurrentBeat(-1);
      return;
    }

    const { clicks, accents, intervalMs } = metronomeTiming(timeSignature, bpm);
    let cancelled = false;
    let timer;
    let clickIndex = 0;
    let dueAt = performance.now();

    async function playClick(beat) {
      const sound = accents.includes(beat) ? accentPlayer : player;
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
      if (screen === 'circle') updateHunt(playHuntClick(huntRef.current));
      void playClick(beat);
      timer = setTimeout(tick, Math.max(0, Math.ceil(dueAt - performance.now())));
    }

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      player.pause();
      accentPlayer.pause();
    };
  }, [isPlaying, bpm, timeSignature, player, accentPlayer, screen]);

  const meter = metronomeTiming(timeSignature, bpm);

  // --------------------------------------------------------------------------
  // [05] METRONOME CONTROLS | BPM 버튼, 랜덤, 직접 입력
  // ==========================================================================
  // [05-1] BPM을 +/-1 또는 +/-5 조절, 설정 범위를 벗어나지 않도록 제한
  function changeBpm(amount) {
    setBpm((current) => Math.min(MAX_BPM, Math.max(MIN_BPM, current + amount)));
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
  // [06] CIRCLE LAB SCREEN | 5도권 연습 화면 전체
  // ==========================================================================
  if (screen === 'circle') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />

        {/* [06-1] 뒤로가기: HOME 화면 */}
        <TouchableOpacity
          onPress={() => setScreen('home')}
          style={{ padding: 24 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 18 }}>← BACK</Text>
        </TouchableOpacity>

        <View style={{ padding: 24 }}>
          {/* [06-2] CIRCLE LAB 제목 / 설명 */}
          <Text style={styles.logo}>CIRCLE LAB</Text>
          <Text style={styles.subtitle}>Circle of Fifths · Note Hunt</Text>
          <Text style={styles.settingLabel}>{bpm} BPM · {meter.unit} 기준</Text>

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
                onPress={() => updateHunt(startHunt(mode.value, huntRef.current.stringDirection))}
                style={{
                  backgroundColor:
                    circleMode === mode.value ? '#FF5470' : '#252830',
                  paddingVertical: 14,
                  paddingHorizontal: 18,
                  borderRadius: 12,
                }}>
                <Text
                  style={{
                    color: '#FFFFFF',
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
                { label: '6 → 1현', value: 'descending' },
                { label: '1 → 6현', value: 'ascending' },
              ].map((direction) => (
                <TouchableOpacity
                  key={direction.value}
                  disabled={circleMode === 'random'}
                  accessibilityState={{ disabled: circleMode === 'random', selected: stringDirection === direction.value }}
                  onPress={() => updateHunt(changeStringDirection(huntRef.current, direction.value))}
                  style={{
                    flex: 1,
                    backgroundColor:
                      stringDirection === direction.value
                        ? '#FF5470'
                        : '#252830',
                    paddingVertical: 14,
                    borderRadius: 12,
                    alignItems: 'center',
                  }}>
                  <Text
                    style={{
                      color: '#FFFFFF',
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
              color: '#FF5470',
              fontSize: 72,
              fontWeight: 'bold',
              textAlign: 'center',
              marginTop: 80,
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
              {huntProgress.string}현
            </Text>
            <Text
              style={{
                color: '#AAAAAA',
                fontSize: 16,
                marginTop: 12,
              }}>
              반복 {huntProgress.count} / {REPEATS_PER_STRING}
            </Text>
            <Text
              style={{
                color: '#FF5470',
                fontSize: 13,
                marginTop: 12,
              }}>
              FIND THE NOTE
            </Text>
          </View>

          {/* [06-7] NEXT 버튼: 다음 음으로 수동 이동 + 사이클 계산 */}
          <TouchableOpacity
            onPress={() => updateHunt(nextHuntNote(huntRef.current))}
            style={{
              backgroundColor: '#FF5470',
              paddingVertical: 16,
              borderRadius: 14,
              marginTop: 40,
              alignItems: 'center',
            }}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 18,
                fontWeight: 'bold',
              }}>
              NEXT →
            </Text>
          </TouchableOpacity>

          {/* [06-8] CIRCLE LAB 메트로놈 시작/중지 버튼 */}
          <TouchableOpacity
            onPress={() => setIsPlaying((playing) => !playing)}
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
      </SafeAreaView>
    );
  }
  // ========================= [06] CIRCLE LAB SCREEN 끝 =========================

  // ==========================================================================
  // [07] HOME SCREEN | 메인 화면 전체
  // ==========================================================================
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* [07-1] HOME HEADER | BASS LAB 제목 */}
      <View style={styles.header}>
        <Text style={styles.logo}>BASS LAB</Text>
        <Text style={styles.subtitle}>Practice · Understand · Create</Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled">
        {/* [07-2] TODAY'S LAB | 연습 메뉴 영역 */}
        <Text style={styles.sectionTitle}>TODAY'S LAB</Text>

        {/* [07-2-A] CIRCLE LAB 카드: 누르면 circle 화면으로 이동 */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => setScreen('circle')}>
          <Text style={styles.icon}>⭕</Text>
          <View>
            <Text style={styles.cardTitle}>CIRCLE LAB</Text>
            <Text style={styles.cardDescription}>
              Circle of Fifths · Note Hunt
            </Text>
          </View>
        </TouchableOpacity>

        {/* [07-2-B] SCALE LAB 카드: 화면 연결 전 */}
        <TouchableOpacity style={styles.card}>
          <Text style={styles.icon}>🎼</Text>
          <View>
            <Text style={styles.cardTitle}>SCALE LAB</Text>
            <Text style={styles.cardDescription}>
              7 Scales · Interval Training
            </Text>
          </View>
        </TouchableOpacity>

        {/* [07-2-C] LINE LAB 카드: 화면 연결 전 */}
        <TouchableOpacity style={styles.card}>
          <Text style={styles.icon}>🎸</Text>
          <View>
            <Text style={styles.cardTitle}>LINE LAB</Text>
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
            onPress={() => setIsPlaying((playing) => !playing)}>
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

      {/* [07-4] BOTTOM NAV | 하단 메뉴 (현재는 표시 전용) */}
      <View style={styles.bottomNav}>
        <Text style={styles.activeNav}>TODAY</Text>
        <Text style={styles.nav}>TRAIN</Text>
        <Text style={styles.nav}>METRONOME</Text>
        <Text style={styles.nav}>PROGRESS</Text>
      </View>
    </SafeAreaView>
  );
}
// ============================= [03] APP 끝 =============================

// ============================================================================
// [08] STYLES | 화면 디자인 (기능이 아닌 색상, 크기, 간격, 배치)
// ============================================================================
const styles = StyleSheet.create({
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
    borderColor: '#FF3B5C',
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
