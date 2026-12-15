// GREENY Firebase 프로젝트 설정
// Firebase 콘솔(console.firebase.google.com) > 프로젝트 설정 > 일반 탭 > "내 앱" 섹션에서
// 복사한 값을 아래에 그대로 채워넣으세요. (요금제는 Spark/무료로 유지, 카드 등록 불필요)
//
// 체크리스트:
// 1. Firebase 콘솔에서 프로젝트 생성 (Spark/무료 플랜)
// 2. Authentication → 로그인 방법 → "이메일/비밀번호" 사용 설정
// 3. Firestore Database 생성 (프로덕션 모드) 후 firestore.rules 내용을 "규칙" 탭에 붙여넣기
// 4. 아래 firebaseConfig 값을 실제 값으로 교체
// 5. Cloudinary(cloudinary.com) 가입(카드 등록 불필요) 후 Dashboard에서 Cloud name 확인,
//    Settings → Upload → Upload presets → "Add upload preset" → Signing Mode를 "Unsigned"로 설정
//    → 아래 CLOUDINARY_CLOUD_NAME / CLOUDINARY_UPLOAD_PRESET 값을 교체
//
// 보안 참고:
// - firebaseConfig의 apiKey 등은 "비밀키"가 아니라 클라이언트 식별용 값이라 공개 저장소에 있어도
//   그 자체로는 안전합니다(Google 공식 문서 기준). 실제 접근 제어는 firestore.rules + Firebase
//   Authentication이 담당합니다. 다만 악용을 더 줄이려면 Google Cloud Console에서 이 API 키에
//   HTTP 리퍼러 제한(허용 도메인: greeny-773d0.web.app, localhost)을 걸어두는 걸 권장합니다.
// - CLOUDINARY_UPLOAD_PRESET은 unsigned(서명 없이 업로드 가능) 방식이라, 이 값을 아는 사람은
//   누구나 해당 Cloudinary 계정으로 파일을 업로드할 수 있습니다. Cloudinary 대시보드의 해당
//   업로드 프리셋 설정에서 "Allowed formats"를 이미지로 제한하고, 파일 크기 제한과 Moderation을
//   켜두는 걸 권장합니다 (코드로는 제한할 수 없고 Cloudinary 콘솔에서 설정).

const firebaseConfig = {
  apiKey: 'AIzaSyCGBGsVej0wPJmkUIlQ7JV4IbBnDBp4d2o',
  authDomain: 'greeny-773d0.firebaseapp.com',
  projectId: 'greeny-773d0',
  storageBucket: 'greeny-773d0.firebasestorage.app',
  messagingSenderId: '21790330926',
  appId: '1:21790330926:web:afa2a9979cdbfc34f50fbf',
};

const CLOUDINARY_CLOUD_NAME = 'qheb3gld';
const CLOUDINARY_UPLOAD_PRESET = 'greeny_diary_unsigned';

firebase.initializeApp(firebaseConfig);
