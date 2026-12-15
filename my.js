// P09 MY페이지 화면
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
const $ = (id) => document.getElementById(id);

function toast(msg) {
  const el = $('toast');
  el.innerHTML = `<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>${msg}</span>`;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

let allPlaces = [];
let placeMap = {};
let user = null;
let favFilter = '전체';

function iconSVG(category) {
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#1E7A3A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[category] || ''}</svg>`;
}

function renderHeader() {
  const label = user.nickname || user.id;
  $('myAvatar').textContent = label.charAt(0).toUpperCase();
  $('myName').textContent = label;
  $('myBadges').innerHTML = `
    <span class="my-badge">${user.age || '연령대 미설정'}</span>
    <span class="my-badge">${user.id}</span>`;
}

async function renderStats() {
  const [favIds, diaries] = await Promise.all([
    GreenyStore.getFavorites(user.id),
    GreenyStore.getDiaries(user.id),
  ]);
  const placeCount = new Set(diaries.map((d) => d.placeId).filter((pid) => placeMap[pid])).size;
  const validFavCount = favIds.filter((pid) => placeMap[pid]).length;
  $('statFav').textContent = validFavCount;
  $('statDiary').textContent = diaries.length;
  $('statPlaces').textContent = placeCount;
}

/* ---------- 나의정보 ---------- */
let selectedAge = '';
function openInfoSheet() {
  $('nicknameInput').value = user.nickname || '';
  $('nicknameCount').textContent = `${($('nicknameInput').value || '').length}/10`;
  selectedAge = user.age || '';
  document.querySelectorAll('.age-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.age === selectedAge);
  });
  $('infoSheetBackdrop').classList.add('open');
}
async function closeInfoSheet() {
  const nickname = $('nicknameInput').value.trim().slice(0, 10);
  await GreenyStore.updateUser(user.id, { nickname, age: selectedAge });
  user = GreenyStore.currentUser();
  renderHeader();
  $('infoSheetBackdrop').classList.remove('open');
}
$('infoMenuBtn').addEventListener('click', openInfoSheet);
$('infoCloseBtn').addEventListener('click', closeInfoSheet);
$('infoSheetBackdrop').addEventListener('click', (e) => {
  if (e.target === $('infoSheetBackdrop')) closeInfoSheet();
});
$('nicknameInput').addEventListener('input', (e) => {
  $('nicknameCount').textContent = `${e.target.value.length}/10`;
});
document.querySelectorAll('.age-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedAge = btn.dataset.age;
    document.querySelectorAll('.age-pill').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

/* ---------- 즐겨찾기 ---------- */
async function renderFavSheet() {
  const favIds = await GreenyStore.getFavorites(user.id);
  const items = favIds
    .map((id) => placeMap[id])
    .filter((p) => p && (favFilter === '전체' || p.category === favFilter));
  const box = $('favSheetList');
  if (items.length === 0) {
    box.innerHTML = '<div class="empty-box">해당 카테고리의 즐겨찾기가 없어요.</div>';
    return;
  }
  box.innerHTML = items.map((p) => `
    <div class="fav-sheet-row">
      <span class="visited-icon">${iconSVG(p.category)}</span>
      <div class="visited-info">
        <p class="visited-name">${p.name}</p>
        <p class="visited-meta">${p.category} · ${p.address || '정보 없음'}</p>
      </div>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#F2B705" stroke="#C99400" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>
    </div>`).join('');
}
$('favMenuBtn').addEventListener('click', async () => {
  favFilter = '전체';
  document.querySelectorAll('.fav-filter-chip').forEach((c) => c.classList.toggle('active', c.dataset.cat === '전체'));
  await renderFavSheet();
  $('favSheetBackdrop').classList.add('open');
});
$('favCloseBtn').addEventListener('click', () => $('favSheetBackdrop').classList.remove('open'));
$('favSheetBackdrop').addEventListener('click', (e) => {
  if (e.target === $('favSheetBackdrop')) $('favSheetBackdrop').classList.remove('open');
});
document.querySelectorAll('.fav-filter-chip').forEach((chip) => {
  chip.addEventListener('click', async () => {
    favFilter = chip.dataset.cat;
    document.querySelectorAll('.fav-filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
    await renderFavSheet();
  });
});

/* ---------- 연령대 대시보드 ---------- */
$('ageDashMenuBtn').addEventListener('click', () => {
  window.location.href = 'ageDashboard.html';
});

/* ---------- 로그아웃 ---------- */
$('logoutLinkBtn').addEventListener('click', () => $('logoutDialog').classList.add('open'));
$('logoutCancelBtn').addEventListener('click', () => $('logoutDialog').classList.remove('open'));
$('logoutConfirmBtn').addEventListener('click', async () => {
  await GreenyStore.logout();
  window.location.href = 'login.html';
});

/* ---------- 회원탈퇴 ---------- */
$('withdrawLinkBtn').addEventListener('click', () => $('withdrawDialog').classList.add('open'));
$('withdrawCancelBtn').addEventListener('click', () => $('withdrawDialog').classList.remove('open'));
$('withdrawConfirmBtn').addEventListener('click', async () => {
  await GreenyStore.deleteUser(user.id);
  window.location.href = 'login.html';
});

/* ---------- 하단바 ---------- */
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    if (nav === 'my') return;
    if (nav === 'diary') { window.location.href = 'diary.html'; return; }
    if (nav === 'home') { window.location.href = 'index.html'; return; }
  });
});

(async function start() {
  await GreenyStore.ready();
  if (!GreenyStore.currentSession()) {
    window.location.href = 'login.html';
    return;
  }
  user = GreenyStore.currentUser();
  const res = await fetch('places.json', { cache: 'no-store' });
  allPlaces = await res.json();
  placeMap = Object.fromEntries(allPlaces.map((p) => [p.id, p]));
  renderHeader();
  await renderStats();
})();
