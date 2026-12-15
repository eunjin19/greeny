// GREENY 데이터 저장소 — Firebase Authentication + Cloud Firestore 연동
// firebase-config.js가 먼저 로드되어 firebase.initializeApp(...)이 실행된 상태여야 합니다.
//
// 화면 아이디/비밀번호 로그인은 Firebase Authentication의 "이메일/비밀번호" 방식을 그대로 씁니다.
// 사용자가 입력하는 "아이디"는 이메일이 아니므로, 내부적으로 `${아이디}@greeny.local` 형식의
// 가짜 이메일을 Firebase Auth 쪽 계정으로 사용합니다. (화면에는 절대 노출되지 않습니다.)
//
// store.js의 거의 모든 함수는 이제 Promise를 반환합니다(비동기). 페이지 스크립트에서는
// await GreenyStore.xxx(...) 형태로 사용하세요.

const GreenyStore = (() => {
  const auth = firebase.auth();
  const db = firebase.firestore();

  const idToEmail = (id) => `${id}@greeny.local`;
  const favId = (uid, placeId) => `${uid}__${placeId}`;
  const tsToMillis = (ts) => (typeof ts === 'number' ? ts : Date.now());

  let cachedUser = null; // 현재 로그인한 유저의 users/{uid} 문서 캐시 (동기 접근용)
  let readyResolve;
  const readyPromise = new Promise((resolve) => { readyResolve = resolve; });

  async function loadCachedUser(fbUser) {
    if (!fbUser) { cachedUser = null; return; }
    const snap = await db.collection('users').doc(fbUser.uid).get();
    cachedUser = snap.exists ? { uid: fbUser.uid, id: snap.data().loginId, ...snap.data() } : null;
  }

  auth.onAuthStateChanged(async (fbUser) => {
    await loadCachedUser(fbUser);
    readyResolve();
  });

  // 페이지 스크립트는 다른 GreenyStore 함수를 쓰기 전에 반드시 이걸 먼저 await 해야 합니다.
  function ready() {
    return readyPromise;
  }

  function requireAuth() {
    if (!auth.currentUser || !cachedUser) {
      throw new Error('로그인이 필요합니다.');
    }
    return auth.currentUser;
  }

  /* ---------- 유저 ---------- */
  async function findUser(id) {
    const snap = await db.collection('users').where('loginId', '==', id).limit(1).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { uid: doc.id, id: doc.data().loginId, ...doc.data() };
  }

  async function createUser({ id, password, locationConsent }) {
    const cred = await auth.createUserWithEmailAndPassword(idToEmail(id), password);
    const uid = cred.user.uid;
    const data = {
      loginId: id,
      nickname: '',
      age: '',
      locationConsent: !!locationConsent,
      createdAt: Date.now(),
    };
    await db.collection('users').doc(uid).set(data);
    cachedUser = { uid, id, ...data };
    return cachedUser;
  }

  async function updateUser(id, patch) {
    const fbUser = requireAuth();
    await db.collection('users').doc(fbUser.uid).update(patch);
    cachedUser = { ...cachedUser, ...patch };
  }

  async function deleteUser(id) {
    const fbUser = requireAuth();
    const uid = fbUser.uid;
    const [favSnap, diarySnap] = await Promise.all([
      db.collection('favorites').where('userId', '==', uid).get(),
      db.collection('diaries').where('userId', '==', uid).get(),
    ]);
    const batch = db.batch();
    favSnap.forEach((d) => batch.delete(d.ref));
    diarySnap.forEach((d) => batch.delete(d.ref));
    batch.delete(db.collection('users').doc(uid));
    await batch.commit();
    await fbUser.delete();
    cachedUser = null;
  }

  async function login(id, password) {
    await auth.signInWithEmailAndPassword(idToEmail(id), password);
    await loadCachedUser(auth.currentUser);
    if (!cachedUser) throw new Error('계정 정보를 불러오지 못했습니다.');
    return cachedUser;
  }
  async function logout() {
    await auth.signOut();
    cachedUser = null;
  }
  function currentSession() {
    return cachedUser ? cachedUser.id : null;
  }
  function currentUser() {
    return cachedUser;
  }

  /* ---------- 즐겨찾기 ---------- */
  // userId 매개변수는 항상 "현재 로그인한 사용자 자신"이어야 합니다(다른 사람 데이터 접근 불가).
  async function getFavorites() {
    const fbUser = requireAuth();
    const snap = await db.collection('favorites').where('userId', '==', fbUser.uid).get();
    return snap.docs.map((d) => d.data().placeId);
  }
  async function getFavoriteDocs() {
    const fbUser = requireAuth();
    const snap = await db.collection('favorites').where('userId', '==', fbUser.uid).get();
    return snap.docs.map((d) => ({ placeId: d.data().placeId, category: d.data().category }));
  }
  async function isFavorite(userId, placeId) {
    const fbUser = requireAuth();
    const snap = await db.collection('favorites').doc(favId(fbUser.uid, placeId)).get();
    return snap.exists;
  }
  async function setFavorite(userId, placeId, on, category) {
    const fbUser = requireAuth();
    const ref = db.collection('favorites').doc(favId(fbUser.uid, placeId));
    if (on) {
      const data = { userId: fbUser.uid, placeId, createdAt: Date.now() };
      if (category) data.category = category;
      await ref.set(data, { merge: true });
    } else {
      await ref.delete();
    }
  }
  async function toggleFavorite(userId, placeId, category) {
    const next = !(await isFavorite(userId, placeId));
    await setFavorite(userId, placeId, next, category);
    return next;
  }
  async function getFavoriteCategory(userId, placeId, fallback) {
    const fbUser = requireAuth();
    const snap = await db.collection('favorites').doc(favId(fbUser.uid, placeId)).get();
    return (snap.exists && snap.data().category) || fallback;
  }
  async function setFavoriteCategory(userId, placeId, category) {
    const fbUser = requireAuth();
    await db.collection('favorites').doc(favId(fbUser.uid, placeId)).set(
      { userId: fbUser.uid, placeId, category },
      { merge: true }
    );
  }

  /* ---------- 연령대 대시보드 통계 (ageStats/{연령대}: {가게, 카페, 음식점} 방문 수) ---------- */
  const AGE_OPTIONS = ['10대', '20대', '30대', '40대 이상'];
  async function bumpAgeStat(age, category, delta) {
    if (!age || !category) return;
    await db.collection('ageStats').doc(age).set(
      { [category]: firebase.firestore.FieldValue.increment(delta) },
      { merge: true }
    );
  }
  async function getAgeStats(age) {
    try {
      const snap = await db.collection('ageStats').doc(age).get();
      const d = snap.exists ? snap.data() : {};
      return { 가게: d.가게 || 0, 카페: d.카페 || 0, 음식점: d.음식점 || 0 };
    } catch (e) {
      console.warn('ageStats 조회 실패(무시):', e);
      return null;
    }
  }
  async function getAllAgeStats() {
    const results = await Promise.all(AGE_OPTIONS.map((a) => getAgeStats(a)));
    return Object.fromEntries(AGE_OPTIONS.map((a, i) => [a, results[i] || { 가게: 0, 카페: 0, 음식점: 0 }]));
  }

  /* ---------- 일기 ---------- */
  function diaryFromDoc(doc) {
    const d = doc.data();
    return {
      id: doc.id,
      placeId: d.placeId,
      content: d.content || '',
      tags: d.tags || [],
      photo: d.photo || null,
      category: d.category || null,
      createdAt: tsToMillis(d.createdAt),
      updatedAt: tsToMillis(d.updatedAt),
    };
  }
  async function getDiaries() {
    const fbUser = requireAuth();
    const snap = await db.collection('diaries').where('userId', '==', fbUser.uid).get();
    return snap.docs.map(diaryFromDoc).sort((a, b) => b.createdAt - a.createdAt);
  }
  async function getDiary(userId, diaryId) {
    const fbUser = requireAuth();
    const doc = await db.collection('diaries').doc(diaryId).get();
    if (!doc.exists || doc.data().userId !== fbUser.uid) return null;
    return diaryFromDoc(doc);
  }
  async function addDiary(userId, { placeId, content, tags, photo, category }) {
    const fbUser = requireAuth();
    const now = Date.now();
    const data = {
      userId: fbUser.uid,
      placeId,
      content: content || '',
      tags: tags || [],
      photo: photo || null,
      category: category || null,
      createdAt: now,
      updatedAt: now,
    };
    const ref = await db.collection('diaries').add(data);
    if (cachedUser && cachedUser.age) {
      try { await bumpAgeStat(cachedUser.age, category, 1); } catch (e) { console.warn('ageStats 집계 실패(무시):', e); }
    }
    return { id: ref.id, ...data };
  }
  async function updateDiary(userId, diaryId, patch) {
    const fbUser = requireAuth();
    const ref = db.collection('diaries').doc(diaryId);
    const doc = await ref.get();
    if (!doc.exists || doc.data().userId !== fbUser.uid) return;
    await ref.update({ ...patch, updatedAt: Date.now() });
  }
  async function deleteDiary(userId, diaryId) {
    const fbUser = requireAuth();
    const ref = db.collection('diaries').doc(diaryId);
    const doc = await ref.get();
    if (!doc.exists || doc.data().userId !== fbUser.uid) return;
    const data = doc.data();
    await ref.delete();
    if (cachedUser && cachedUser.age) {
      try { await bumpAgeStat(cachedUser.age, data.category, -1); } catch (e) { console.warn('ageStats 집계 실패(무시):', e); }
    }
  }

  return {
    ready,
    findUser, createUser, updateUser, deleteUser, login, logout, currentSession, currentUser,
    getFavorites, getFavoriteDocs, isFavorite, setFavorite, toggleFavorite, getFavoriteCategory, setFavoriteCategory,
    getDiaries, getDiary, addDiary, updateDiary, deleteDiary,
    getAgeStats, getAllAgeStats,
  };
})();

// 홈 화면에 추가해서 "앱처럼" 실행할 때(standalone PWA)는 iOS/일부 Android 브라우저의
// 가장자리 스와이프-뒤로가기 제스처가 없어서, 직접 터치를 감지해 history.back()으로 대신합니다.
(function setupSwipeBack() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (!isStandalone) return;

  const EDGE_ZONE = 24;
  const MIN_DX = 70;
  const MAX_DY = 60;
  let startX = null;
  let startY = null;

  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    startX = t.clientX <= EDGE_ZONE ? t.clientX : null;
    startY = t.clientY;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (startX == null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = Math.abs(t.clientY - startY);
    if (dx > MIN_DX && dy < MAX_DY) window.history.back();
    startX = null;
    startY = null;
  }, { passive: true });
})();
