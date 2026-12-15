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
