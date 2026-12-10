# Bass Lab

6현 베이스를 위한 개인 연습 앱이다. 메트로놈과 5도권 기반 Note Hunt를 Expo SDK 55로 실행한다.

## 실행 및 검사

```powershell
npm ci
npm test
npm start
```

Expo 개발 서버가 표시하는 QR 코드로 호환되는 Expo Go에서 실행한다. 메트로놈의 6/8 BPM 단위는 점4분음표이며 8분음표 클릭은 1·4번째에 강세가 있다. Note Hunt에서는 클릭에 맞춰 같은 음을 한 현에서 네 번 연주한 후 다음 현으로 이동한다.

개발 상태와 실기기 검증 범위는 [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)와 [TEST_REPORT.md](TEST_REPORT.md)에 있다.
