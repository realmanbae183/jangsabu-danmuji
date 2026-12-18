/**
 * ============================================================
 * 신서하 게임즈 - 장사부의 통단무지 빨리 먹기 설정 파일
 * ============================================================
 * [친구/가족과 기록을 영구적으로 공유하는 법 (무료, 1분)]
 * 1. https://console.firebase.google.com 접속 -> 프로젝트 만들기
 * 2. 왼쪽 메뉴 [빌드] -> [Realtime Database] -> [데이터베이스 만들기]
 * 3. 테스트 모드(또는 규칙에서 .read/.write true)로 시작
 * 4. 상단에 뜨는 주소(예: https://my-danmuji-default-rtdb.asia-southeast1.firebasedatabase.app)
 *    를 아래 FIREBASE_DB_URL 따옴표 안에 붙여넣고 GitHub에 저장(Commit)!
 *
 * ※ 비워두어도 게임은 완벽히 동작하며, 내 핸드폰(IndexedDB + LocalStorage)에
 *   이중으로 영구 저장됩니다. 단, 다른 사람 핸드폰과 랭킹을 합치려면
 *   반드시 아래 FIREBASE_DB_URL을 입력해 주세요!
 */
window.APP_CONFIG = {
  COMPANY_NAME: "신서하 게임즈",
  APP_TITLE: "신서하가 만든 장사부의 통단무지 빨리 먹기",
  TOTAL_DANMUJI: 10,
  TAPS_PER_DANMUJI: 12,

  // 여기에 Firebase Realtime Database 주소를 입력하세요 (끝에 / 제외)
  // 예시: "https://jangsabu-danmuji-default-rtdb.asia-southeast1.firebasedatabase.app"
  FIREBASE_DB_URL: "https://jangsabu-danmuji-default-rtdb.asia-southeast1.firebasedatabase.app"
};
