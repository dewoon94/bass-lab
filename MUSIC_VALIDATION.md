# 음악 이론과 연습 규칙 검증

2026-12-10 · 원문 검토 및 이전 스냅샷의 일부 계산 검증

| 항목 | 검증 수준과 확인 내용 | 구현 검증과 한계 |
| --- | --- | --- |
| 6/8 | 확립된 이론. 한 마디는 점4분음표 두 박이며 각 박을 8분음표 셋으로 나눈다. [Open Music Theory](https://pressbooks.nebraska.edu/openmusictheory/chapter/compound-meters-and-time-signatures/) · [The Open University](https://www.open.edu/openlearn/history-the-arts/music/an-introduction-music-theory/content-section-9.1/?printable=1) | 점4분음표 BPM을 제안한다. 60 BPM에서 8분 클릭은 약 333.3ms 간격, 한 마디는 2초, 악센트는 1·4번째로 테스트한다. 스냅샷은 클릭마다 1000ms다. 8분음표 BPM으로 읽으면 일관되지만 현재 UI에 단위가 없다. |
| 5도권과 Note Hunt | 음높이 종류를 12개로 표현할 때 완전5도 간격은 7반음이다. F# 이후의 기존 샵 음명 표시는 음높이 탐색에 유지할 수 있다. C#에서 G#으로 가는 것과 A#에서 F로 가는 것은 모두 7반음 이동이지만 A#의 표기상 완전5도는 E#이다. 조성 표기와 연습용 음명 정책을 각각 정한다. | 스냅샷은 모든 정방향 쌍이 +7, 역방향 쌍이 +5(옥타브 내 나머지)임을 확인했다. 현당 기본 4회, 방향 추첨 및 재추첨 주기는 제품 규칙이다. 과거 채팅에 마디당 두 음을 검토한 기록과 틱당 1회 구현이 함께 있어 실제 진행 단위를 확인한다. |
| 7개 다이어토닉 모드 | 확립된 이론. 같은 음 집합에서도 기준음이 모드에 따라 달라진다. [Open Music Theory](https://viva.pressbooks.pub/openmusictheorycopy/chapter/diatonic-modes/) · [LearnMusicTheory.net](https://learnmusictheory.net/PDFs/pdffiles/06-02-DiatonicModes.pdf) | 독립 기대값 예시는 D Dorian의 D–E–F–G–A–B–C, F Lydian의 F–G–A–B–C–D–E, B Locrian의 B–C–D–E–F–G–A다. 도수는 1, ♭3, ♯4처럼 표기하고 로마 숫자는 화음에 사용한다. 모든 루트·모드와 하행 시 도수 유지 여부 확인 예정. |
| 인터벌·코드톤·아르페지오 | 확립된 이론. 장3화음 C–E–G, 단3화음 C–E♭–G를 검증 예로 사용한다. 인터벌 이름에 음이름 간격과 반음 수가 필요하다. [The Open University 이론 교재](https://www.open.edu/openlearn/mod/oucontent/view.php?id=1791&printable=1) | 3·7화음 종류, 전조, 옥타브 경계 및 이명동음 기대값을 구현과 독립적으로 작성한다. 원본 생성기는 확보되지 않았다. |
| 어프로치·인클로저 | 일반적인 재즈 연주 접근법. 목표음을 반음 위·아래 또는 온음계 음으로 접근할 수 있고, 양쪽에서 감싸는 패턴도 문맥에 따라 달라진다. [Anton Schwartz](https://antonjazz.com/2019/07/approaches-enclosures/) · [University of Nottingham 연구 원문](https://eprints.nottingham.ac.uk/51736/1/Jazz%20Improvisation%20as%20Situated%20Cognition.pdf#page=115) | 예를 들어 C에 D♭–B–C로 도달하는 반음 패턴을 연습 후보로 둔다. 표기, 목표 화음, 도달 박과 베이스에서의 연주 가능성을 검토한다. 다른 문맥의 성립 여부를 하나의 패턴으로 판정하지 않는다. |
| 튜닝·지판 | 일반 프렛 악기의 반음 이동을 모델로 삼는다. 6현 프리셋은 실제 사용자 튜닝 확인 뒤 정한다. | 각 현의 개방음, 1·12프렛, 음역, 현 번호와 방향을 독립 예제로 확인한다. 4·5현 및 커스텀 튜닝도 같은 계산 모델을 사용하도록 제안한다. |

4회 반복과 루틴은 사용성 검증 대상이다. Bass Lab의 학습 효과를 뒷받침하는 실험은 아직 없다. 구현마다 목적, 근거, 테스트, 한계와 추가 검증 필요 사항을 이 문서에 누적한다.

## 로컬 구현 갱신

6/8의 BPM 단위를 점4분음표로 표시하고 8분음표 클릭을 세 번 배치했다. 클릭 1·4의 오디오와 화면 강조는 같은 박자표 정의를 참조한다. 2/4·3/4·4/4는 4분음표 BPM을 사용한다. Note Hunt 자동 진행은 세분 클릭을 포함하여 클릭마다 한 번 센다. 현재 현은 네 번째 클릭까지 표시하고 다음 클릭에 진행한다. 이론과 상태 전이 단언을 통과했으며 오디오 시작 시각과 실제 연습 편의성은 실기기 검증 대상이다.

## V1 스케일·화성 구현

Scale은 각 도수에 맞는 문자 위에 필요한 변화표를 붙인다. 예를 들어 F♯ Ionian의 7도는 E♯이고 C Lydian의 ♯4는 F♯이다. 화성의 인터벌은 장·단·완전 및 증4도·감5도를 구별한다. 코드톤은 3화음 4종과 7화음 5종, 아르페지오는 옥타브 근음을 포함한다. 일반 화음의 도수 표기와 화음 품질을 독립 기대값으로 확인했다. [Open Music Theory](https://elliotthauser.com/openmusictheory/triads.html) · [University of Minnesota](https://open.lib.umn.edu/musiccomposition/chapter/common-practice-era-chord-qualities/)

타깃·어프로치·인클로저는 선택한 코드톤에 도달하는 짧은 고정 패턴을 제공한다. 시작 방향을 선택할 수 있다. 반음 접근은 연습용 음높이 이름을 사용하며 실제 코드 진행의 이명동음 표기나 프레이징을 자동으로 판정하지 않는다. [Anton Schwartz](https://antonjazz.com/2019/07/approaches-enclosures/) · [University of Nottingham](https://eprints.nottingham.ac.uk/51736/1/Jazz%20Improvisation%20as%20Situated%20Cognition.pdf#page=115)

튜닝은 음높이 종류로 저장한다. 현 수별 프리셋과 현별 직접 선택을 지원한다. 현재 음의 실제 옥타브와 연주 정확도를 추적하려면 별도의 검증이나 인식 기능이 필요하다.

## V1.1.0 · 루트 전환과 연습 음원

스케일 상행과 하행은 각각 한 옥타브를 재생한다. 마지막 음 다음에 고정, 반음 또는 완전5도 방식으로 루트를 이동한다. 5도권과 반음 순환은 12개의 음높이 종류를 기준으로 한다. 스케일의 루트는 C2–B2의 해당 음을 사용한다. 코드·음정 및 접근음은 목표 높이와 옥타브를 유지한다. Note Hunt의 음원은 음이름을 듣는 용도이며 프렛 위치나 사용자가 연주한 음정을 판정하지 않는다.

베이스 소리는 Andrea Biasior가 Yamaha RBX에서 녹음한 FreePats Finger Bass YR 샘플을 사용한다. CC0 원본에서 B1–D♯2를 선택하고, 목표 음높이에 맞춰 리샘플링한 뒤 모노 WAV로 편집했다. 25개 파일의 파형 주기를 목표 음높이와 대조했다. 가공한 샘플과 앱의 클릭음은 모두 로컬 번들에 들어간다. [FreePats 원본 및 CC0 안내](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-bass.html)

Browser Metronome 페이지에서 확인한 선명·따뜻함·밝음·기계식 분류를 바탕으로 클릭음을 별도로 제작했다. 원본 녹음이나 사이트 오디오 자산을 포함하지 않는다. [Browser Metronome 클릭 소리](https://browsermetronome.com/ko/metronome/click-sounds)

## V1.1.1 클릭음 조정

Browser Metronome의 공개 웹 합성에서 일반 박, 첫 강박, 보조 강박, 세분음의 기본 주파수(600/1200/900/350Hz)와 음 길이를 확인했다. 네 프리셋을 독립 합성한 WAV로 다시 만들었다. 6/8은 1번째와 4번째 클릭에 서로 다른 강박을 넣고 나머지 클릭에 세분음 음색을 사용한다. [비교 기준 페이지](https://browsermetronome.com/ko/metronome/click-sounds)
