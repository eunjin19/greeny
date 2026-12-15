// GREENY P01 메인 화면
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
// P08 마커 색 반영: 일기를 쓴 횟수(방문 횟수)에 따라 연한 색 → 진한 색으로 변화
// (즐겨찾기 여부와는 무관 — 즐겨찾기는 "가고 싶은 곳" 표시이고, 마커 색은 실제 방문 기록인 일기 작성 여부를 반영합니다)
// (style.css의 .dot-0 ~ .dot-4, 도움말 범례와 동일한 색 단계)
const STAGE_COLORS = ['#8A9A90', '#A6D9AE', '#4FB46A', '#1E7A3A', '#0E3B2C'];
function stageColor(diaryCount) {
  if (!diaryCount) return STAGE_COLORS[0];
  if (diaryCount === 1) return STAGE_COLORS[1];
  if (diaryCount <= 3) return STAGE_COLORS[2];
  if (diaryCount <= 5) return STAGE_COLORS[3];
  return STAGE_COLORS[4];
}

let allPlaces = [];
let map = null;
let overlays = [];
let activeCategories = new Set(['가게', '카페', '음식점']);
let currentPlace = null;
let meOverlay = null;
let user = null;
let favoriteIds = new Set();
let diaryCountByPlace = new Map();

// 서울 바깥으로 지도를 벗어나지 못하게 하는 범위 (places.json이 전부 서울이라 그 밖은 의미가 없음)
const SEOUL_BOUNDS = { swLat: 37.40, swLng: 126.76, neLat: 37.72, neLng: 127.19 };
const SEOUL_MIN_LEVEL = 3; // 더 확대 가능
const SEOUL_MAX_LEVEL = 8; // 이보다 축소하면 서울 밖이 보이기 시작해서 여기까지만 허용

const $ = (id) => document.getElementById(id);

function toast(msg) {
  const el = $('toast');
  el.innerHTML = `<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>${msg}</span>`;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

async function loadPlaces() {
  const res = await fetch('places.json', { cache: 'no-store' });
  allPlaces = await res.json();
}

function pinSVG(category, color) {
  return `
    <svg width="40" height="50" viewBox="0 0 40 50">
      <path d="M20 49C20 49 3 31 3 19A17 17 0 0 1 37 19C37 31 20 49 20 49Z" fill="${color}" stroke="#FFFFFF" stroke-width="2.5"/>
    </svg>
    <span class="pin-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[category] || ''}</svg></span>`;
}

async function refreshVisitData() {
  if (!user) return;
  const [favIds, diaries] = await Promise.all([
    GreenyStore.getFavorites(user.id),
    GreenyStore.getDiaries(user.id),
  ]);
  favoriteIds = new Set(favIds);
  diaryCountByPlace = new Map();
  diaries.forEach((d) => {
    diaryCountByPlace.set(d.placeId, (diaryCountByPlace.get(d.placeId) || 0) + 1);
  });
}

function renderMarkers() {
  overlays.forEach(({ overlay }) => overlay.setMap(null));
  overlays = [];

  allPlaces.forEach((place) => {
    if (!activeCategories.has(place.category)) return;
    const color = stageColor(diaryCountByPlace.get(place.id) || 0);
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = pinSVG(place.category, color);
    el.addEventListener('click', () => openSheet(place));

    const overlay = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(place.lat, place.lng),
      content: el,
      yAnchor: 1,
      xAnchor: 0.5,
      clickable: true,
    });
    overlay.setMap(map);
    overlays.push({ place, overlay, el });
  });
}

function initMap() {
  const center = new kakao.maps.LatLng(37.5665, 126.9780);
  map = new kakao.maps.Map($('map'), { center, level: 6 });
  renderMarkers();
  restrictMapToSeoul();
  focusPendingPlace();
}

/* ---------- 지도를 서울 범위로 제한 ---------- */
function restrictMapToSeoul() {
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  let adjusting = false;
  kakao.maps.event.addListener(map, 'idle', () => {
    if (adjusting) return;
    const level = map.getLevel();
    const clampedLevel = clamp(level, SEOUL_MIN_LEVEL, SEOUL_MAX_LEVEL);
    const c = map.getCenter();
    const lat = clamp(c.getLat(), SEOUL_BOUNDS.swLat, SEOUL_BOUNDS.neLat);
    const lng = clamp(c.getLng(), SEOUL_BOUNDS.swLng, SEOUL_BOUNDS.neLng);
    if (level !== clampedLevel || lat !== c.getLat() || lng !== c.getLng()) {
      adjusting = true;
      if (level !== clampedLevel) map.setLevel(clampedLevel);
      map.setCenter(new kakao.maps.LatLng(lat, lng));
      adjusting = false;
    }
  });
}

function focusPendingPlace() {
  const placeId = localStorage.getItem('greeny_pending_focus');
  if (!placeId) return;
  localStorage.removeItem('greeny_pending_focus');
  const place = allPlaces.find((p) => p.id === placeId);
  if (!place) return;
  moveToPlace(place);
  openSheet(place);
}

/* ---------- 카테고리 필터 ---------- */
document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const cat = chip.dataset.cat;
    if (chip.classList.contains('active')) {
      chip.classList.remove('active');
      activeCategories.delete(cat);
    } else {
      chip.classList.add('active');
      activeCategories.add(cat);
    }
    renderMarkers();
  });
});

/* ---------- 도움말 ---------- */
$('helpBtn').addEventListener('click', () => {
  $('helpTooltip').classList.toggle('open');
});
document.addEventListener('click', (e) => {
  if (!$('helpTooltip').contains(e.target) && e.target !== $('helpBtn')) {
    $('helpTooltip').classList.remove('open');
  }
});

/* ---------- 검색 오버레이 ---------- */
function openOverlay(prefill = '') {
  $('searchOverlay').classList.add('open');
  $('overlayInput').value = prefill;
  $('overlayInput').focus();
  runSearch(prefill);
}
function closeOverlay() {
  $('searchOverlay').classList.remove('open');
  $('overlayInput').value = '';
  $('searchInput').value = '';
  $('searchResults').innerHTML = '';
}
$('searchBar').addEventListener('click', () => openOverlay($('searchInput').value));
$('overlayClose').addEventListener('click', closeOverlay);
$('overlayBackdrop').addEventListener('click', closeOverlay);

function catIcon() {
  return '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>';
}

function runSearch(keyword) {
  const box = $('searchResults');
  box.innerHTML = '';
  const kw = keyword.trim();
  if (!kw) {
    box.innerHTML = '<div class="result-empty">검색어를 입력해주세요.</div>';
    return;
  }
  const matched = allPlaces.filter((p) => p.name.includes(kw)).slice(0, 30);
  if (matched.length === 0) {
    box.innerHTML = '<div class="result-empty">검색 결과가 없습니다.</div>';
    return;
  }
  matched.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'result-item';
    const idx = p.name.indexOf(kw);
    const before = p.name.slice(0, idx);
    const match = p.name.slice(idx, idx + kw.length);
    const after = p.name.slice(idx + kw.length);
    row.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${catIcon()}</svg>
      <span class="result-matched"><span class="dim">${before}</span><b>${match}</b><span class="dim">${after}</span></span>
      <span class="result-cat">${p.category}</span>`;
    row.addEventListener('click', () => {
      closeOverlay();
      moveToPlace(p);
      openSheet(p);
    });
    box.appendChild(row);
  });
}
$('overlayInput').addEventListener('input', (e) => runSearch(e.target.value));
$('overlayInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runSearch(e.target.value);
});

function moveToPlace(place) {
  if (!map) return;
  map.setLevel(4);
  map.setCenter(new kakao.maps.LatLng(place.lat, place.lng));
}

/* ---------- 빠른 액션 ---------- */
$('quickLocate').addEventListener('click', () => {
  closeOverlay();
  locateMe();
});
$('quickFavorites').addEventListener('click', () => {
  $('overlayInput').value = '';
  const box = $('searchResults');
  box.innerHTML = '';
  const favPlaces = allPlaces.filter((p) => favoriteIds.has(p.id));
  if (favPlaces.length === 0) {
    box.innerHTML = '<div class="result-empty">등록된 즐겨찾기가 없습니다.</div>';
    return;
  }
  favPlaces.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'result-item';
    row.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${catIcon()}</svg>
      <span class="result-matched">${p.name}</span>
      <span class="result-cat">${p.category}</span>`;
    row.addEventListener('click', () => {
      closeOverlay();
      moveToPlace(p);
      openSheet(p);
    });
    box.appendChild(row);
  });
});

/* ---------- 내 위치 ---------- */
function locateMe() {
  if (!navigator.geolocation) {
    toast('이 브라우저는 위치 확인을 지원하지 않습니다.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const loc = new kakao.maps.LatLng(latitude, longitude);
      map.setCenter(loc);
      map.setLevel(4);
      if (meOverlay) meOverlay.setMap(null);
      const el = document.createElement('div');
      el.innerHTML = `<div class="me-marker"><span class="halo"></span><span class="dot-me"></span><span class="label">현재 위치</span></div>`;
      meOverlay = new kakao.maps.CustomOverlay({ position: loc, content: el, yAnchor: 0.5, xAnchor: 0.5 });
      meOverlay.setMap(map);
    },
    () => {
      toast('위치 권한이 필요합니다. 기기 설정에서 위치 권한을 허용해주세요.');
    }
  );
}
$('locateBtn').addEventListener('click', locateMe);

/* ---------- 마커 상세정보(바텀시트) ---------- */
function renderFavBtn(isFav) {
  const btn = $('sheetFavBtn');
  btn.setAttribute('aria-pressed', String(isFav));
  btn.innerHTML = isFav
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F2B705" stroke="#C99400" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9AA59E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>';
}

async function openSheet(place) {
  currentPlace = place;
  $('sheetCatBadge').innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[place.category] || ''}</svg>${place.category}`;
  $('sheetName').textContent = place.name;
  $('sheetAddress').textContent = place.address || '정보 없음';
  $('sheetTel').textContent = place.tel || '정보 없음';

  const tagBox = $('sheetTags');
  tagBox.innerHTML = '';
  (place.tags || []).forEach((t) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-9 6-14 15-15-1 9-6 15-15 15z"/><path d="M5 19l8-8"/></svg>${t}`;
    tagBox.appendChild(chip);
  });

  $('sheetBackdrop').classList.add('open');

  const isFav = user ? await GreenyStore.isFavorite(user.id, place.id) : false;
  if (currentPlace === place) renderFavBtn(isFav);
}
function closeSheet() {
  $('sheetBackdrop').classList.remove('open');
}
$('sheetClose').addEventListener('click', closeSheet);
$('sheetBackdrop').addEventListener('click', (e) => {
  if (e.target === $('sheetBackdrop')) closeSheet();
});

$('sheetFavBtn').addEventListener('click', async () => {
  if (!currentPlace) return;
  if (!user) {
    toast('즐겨찾기는 로그인 후 이용할 수 있어요.');
    return;
  }
  const place = currentPlace;
  try {
    const next = await GreenyStore.toggleFavorite(user.id, place.id, place.category);
    if (currentPlace === place) renderFavBtn(next);
    toast(next ? '즐겨찾기에 추가되었습니다.' : '즐겨찾기가 해제되었습니다.');
    await refreshVisitData();
    renderMarkers();
  } catch {
    toast('즐겨찾기 설정에 실패했습니다. 다시 시도해주세요.');
  }
});

$('copyAddrBtn').addEventListener('click', async () => {
  if (!currentPlace || !currentPlace.address || currentPlace.address === '정보 없음') {
    toast('주소 복사에 실패했습니다. 다시 시도해주세요.');
    return;
  }
  try {
    await navigator.clipboard.writeText(currentPlace.address);
    toast('주소가 복사되었습니다.');
  } catch {
    toast('주소 복사에 실패했습니다. 다시 시도해주세요.');
  }
});

/* ---------- 길찾기 (네이버 지도 연결, P01-005) ---------- */
$('directionsBtn').addEventListener('click', () => {
  if (!currentPlace) return;
  const query = `${currentPlace.name} ${currentPlace.address || ''}`.trim();
  const url = 'https://map.naver.com/p/search/' + encodeURIComponent(query);
  window.open(url, '_blank', 'noopener');
});

/* ---------- 하단바 ---------- */
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    if (nav === 'home') return;
    if (!GreenyStore.currentSession()) {
      window.location.href = 'login.html';
      return;
    }
    if (nav === 'diary') { window.location.href = 'diary.html'; return; }
    if (nav === 'my') { window.location.href = 'my.html'; return; }
    toast('아직 준비 중인 화면이에요.');
  });
});

/* ---------- 초기화 ---------- */
(async function start() {
  await GreenyStore.ready();
  // 로그인 없이도 지도는 둘러볼 수 있도록 하고, 즐겨찾기/일기장처럼 내 데이터가 필요한 기능에서만 로그인을 요구합니다.
  user = GreenyStore.currentSession() ? GreenyStore.currentUser() : null;
  await loadPlaces();
  await refreshVisitData();
  kakao.maps.load(initMap);
})();
