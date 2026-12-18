# 🟡 신서하가 만든 장사부의 통단무지 빨리 먹기 (GitHub 앱 배포 + APK 자동빌드 패키지)

**신서하 게임즈** 공식 모바일 게임 배포 패키지입니다.  
이 폴더의 파일들을 GitHub 저장소에 올리면 **1) 모바일 앱(PWA) 웹주소**, **2) 절대 안 빠지는 영구 기록 서버**, **3) 안드로이드 설치용 `.apk` 파일 자동 빌드 & 다운로드 링크**까지 한 번에 완성됩니다.

---

## 📦 포함된 파일 구성

- `index.html` : 게임 본체 (신서하 게임즈 3.5초 순백색 오프닝 → 장사부 외관 입장 컷신 → 두 손으로 통단무지 10개 빨리 먹기 → 명예의 전당)
- `db.js` : **3중 영구 기록 보호 엔진** (IndexedDB + LocalStorage 자동 상호 복구 + Firebase 클라우드 실시간 동기화 + 오프라인 재전송 큐 + JSON 백업/복원)
- `config.js` : 친구/가족과 기록을 합치기 위한 Firebase 주소 설정 파일 (1줄만 입력)
- `manifest.json` & `sw.js` : 핸드폰 홈 화면에 어플리케이션 모양으로 바로 설치되는 PWA 앱 껍데기
- `icons/` & `assets/` : 우석이 앱 아이콘(192/512/maskable/iOS), 투명 배경 우석이 캐릭터, 장사부 외관 사진
- `capacitor.config.json`, `package.json`, `.github/workflows/build-apk.yml` : GitHub에 올리면 자동으로 실제 설치 가능한 **`jangsabu-danmuji.apk`**를 빌드해 Releases에 올려주는 자동화 파이프라인

---

## 🚀 1단계: GitHub에 올려서 모바일 웹 + 홈화면 앱(PWA) 띄우기 (2분)

1. GitHub에서 새 저장소(Repository)를 **Public**으로 생성합니다. (예: `jangsabu-danmuji`)
2. 이 ZIP 파일의 압축을 풀고, 안의 파일들과 `.github` 폴더까지 전부 저장소 최상단에 업로드(Push)합니다.
   - 주의: 웹 업로드 시 `.github/workflows/build-apk.yml` 숨김 폴더가 누락될 수 있으니 `git push` 또는 GitHub Desktop 사용을 권장합니다.
3. 저장소 상단 **[Settings] → [Pages]**로 이동합니다.
4. **Build and deployment → Branch**에서 `main` (폴더 `/ (root)`) 선택 후 **Save**를 누릅니다.
5. 1~2분 뒤 뜨는 주소(`https://내아이디.github.io/jangsabu-danmuji/`)로 핸드폰에서 접속하면 바로 실행됩니다!
   - **안드로이드(크롬)**: 화면 상단의 **`📲 앱 설치`** 버튼(또는 메뉴 → 앱 설치)을 누르면 홈 화면에 우석이 아이콘이 생기고 전체화면 앱처럼 열립니다.
   - **아이폰(사파리)**: 하단 공유 버튼 → **홈 화면에 추가**를 누르면 앱처럼 설치됩니다.

---

## ☁️ 2단계: 친구·가족 기록 절대 안 빠지게 영구 서버 연결하기 (1분, 무료)

내 핸드폰 기록은 기본적으로 `IndexedDB + LocalStorage` 이중 저장되어 절대 사라지지 않지만, **엄마·언니·친구들 핸드폰과 랭킹을 실시간으로 합치려면** 무료 Firebase DB 1줄만 연결하면 됩니다.

1. [Firebase Console](https://console.firebase.google.com) 로그인 → **프로젝트 만들기** (구글 애널리틱스는 꺼도 됩니다).
2. 왼쪽 메뉴 **[빌드] → [Realtime Database] → [데이터베이스 만들기]** 클릭 (위치는 싱가포르 등 아시아 선택).
3. 보안 규칙에서 **테스트 모드에서 시작** 선택 후 생성합니다.
   - ※ 테스트 모드는 30일 뒤 만료되므로, **[규칙(Rules)]** 탭에서 아래처럼 바꿔 두면 **평생 영구 유지**됩니다:
     ```json
     {
       "rules": {
         "records": {
           ".read": true,
           ".write": true
         }
       }
     }
     ```
4. 데이터 탭 상단에 뜨는 주소(예: `https://jangsabu-danmuji-default-rtdb.asia-southeast1.firebasedatabase.app`)를 복사합니다.
5. GitHub 저장소의 `config.js` 파일을 열어 `FIREBASE_DB_URL: ""` 따옴표 안에 붙여넣고 **Commit**합니다.
6. 끝! 이제 웹에서 하든 APK에서 하든 **모든 기록이 고유 ID로 충돌 없이 영구 저장**됩니다.

---

## 📱 3단계: 사람들이 다운로드받는 Android `.apk` 파일 배포하기

이 패키지에는 **APK 자동 빌드 워크플로우(`.github/workflows/build-apk.yml`)**가 이미 들어 있습니다!

### 방법 A. GitHub Actions 자동 빌드 (추천, 100% 자동)
1. 1단계처럼 `.github/workflows/build-apk.yml`까지 함께 GitHub에 Push하면 GitHub 서버가 자동으로 Capacitor 안드로이드 앱을 컴파일합니다. (약 2~3분 소요)
2. 저장소 상단 **[Actions]** 탭에서 초록색 체크가 뜨면 완료!
3. 저장소 오른쪽 **[Releases]** 메뉴에 **`jangsabu-danmuji.apk`** 파일이 자동으로 올라와 있습니다.
4. 친구/가족에게 아래 직링크만 보내면 바로 APK 다운로드가 가능합니다:
   ```text
   https://github.com/<내아이디>/<저장소이름>/releases/latest/download/jangsabu-danmuji.apk
   ```
   - ※ `config.js`에 Firebase 주소를 먼저 넣은 뒤 Push하면, 빌드된 APK 안에도 영구 기록 서버가 자동으로 내장됩니다!

### 방법 B. 초간단 대안 (PWABuilder 30초 변환)
1. 1단계에서 완성된 GitHub Pages 주소(`https://내아이디.github.io/jangsabu-danmuji/`)를 복사합니다.
2. [https://www.pwabuilder.com](https://www.pwabuilder.com)에 주소를 붙여넣고 **Package For Stores → Android**를 누르면 30초 만에 APK/AAB 패키지를 다운로드할 수 있습니다.
