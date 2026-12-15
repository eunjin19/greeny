// P04 일기장 화면 (그래프/목록 토글)
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
const CATEGORY_COLOR = { 카페: '#1E7A3A', 음식점: '#5CBF75', 가게: '#B9E2BE' };
const CATEGORY_ORDER = ['카페', '음식점', '가게'];

const $ = (id) => document.getElementById(id);
let allPlaces = [];
let placeMap = {};
let currentView = 'graph';
let user = null;
let allDiaries = [];
let listFilterPlaceId = null;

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
  placeMap = Object.fromEntries(allPlaces.map((p) => [p.id, p]));
}

function iconSVG(category, color) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[category] || ''}</svg>`;
}

function renderToggleBtn() {
  const btn = $('viewToggleBtn');
  if (currentView === 'graph') {
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0E3B2C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>일기장 목록`;
  } else {
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0E3B2C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg>그래프 보기`;
  }
}

function setView(view) {
  currentView = view;
  $('graphView').style.display = view === 'graph' ? '' : 'none';
  $('listView').style.display = view === 'list' ? '' : 'none';
  renderToggleBtn();
}
$('viewToggleBtn').addEventListener('click', () => {
  listFilterPlaceId = null;
  setView(currentView === 'graph' ? 'list' : 'graph');
  renderList(allDiaries);
});

function renderGraph(diaries) {
  const counts = { 카페: 0, 음식점: 0, 가게: 0 };
  diaries.forEach((d) => {
    const p = placeMap[d.placeId];
    if (p && counts[p.category] !== undefined) counts[p.category]++;
  });
  const total = counts.카페 + counts.음식점 + counts.가게;
  $('totalVisits').textContent = total;

  const svg = $('donutSvg');
  const r = 48, circ = 2 * Math.PI * r;
  let offset = 0;
  let circles = '';
  if (total === 0) {
    circles = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="#E2E7E1" stroke-width="20"/>`;
  } else {
    CATEGORY_ORDER.forEach((cat) => {
      const n = counts[cat];
      if (n === 0) return;
      const len = (n / total) * circ;
      circles += `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${CATEGORY_COLOR[cat]}" stroke-width="20" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 60 60)"/>`;
      offset += len;
    });
  }
  svg.innerHTML = circles;

  const legend = $('legendList');
  if (total === 0) {
    legend.innerHTML = '<p class="legend-empty">아직 방문 기록이 없어요.</p>';
  } else {
    legend.innerHTML = CATEGORY_ORDER.map((cat) => `
      <div class="legend-row">
        <span class="legend-dot" style="background:${CATEGORY_COLOR[cat]}"></span>
        <span class="legend-name">${cat}</span>
        <b>${counts[cat]}곳</b>
      </div>`).join('');
  }
}

function renderVisited(diaries, favIds) {
  const box = $('visitedList');
  const byPlace = {};
  const entriesByPlace = {};
  diaries.forEach((d) => {
    if (!byPlace[d.placeId]) byPlace[d.placeId] = 0;
    byPlace[d.placeId]++;
    if (!entriesByPlace[d.placeId]) entriesByPlace[d.placeId] = [];
    entriesByPlace[d.placeId].push(d);
  });
  const placeIds = Object.keys(byPlace).sort((a, b) => byPlace[b] - byPlace[a]);
  if (placeIds.length === 0) {
    box.innerHTML = '<div class="empty-box">아직 다녀온 장소가 없어요. 작성하기로 첫 일기를 남겨보세요.</div>';
    return;
  }
  box.innerHTML = '';
  placeIds.forEach((pid) => {
    const p = placeMap[pid];
    if (!p) return;
    const fav = favIds.has(pid);
    const row = document.createElement('div');
    row.className = 'visited-row';
    row.innerHTML = `
      <span class="visited-icon">${iconSVG(p.category, '#1E7A3A')}</span>
      <div class="visited-info">
        <p class="visited-name">${p.name}</p>
        <p class="visited-meta">${p.category} · 일기 ${byPlace[pid]}개</p>
      </div>
      <button type="button" class="fav-btn" aria-label="${p.name} 즐겨찾기" aria-pressed="${fav}">
        ${fav
          ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="#F2B705" stroke="#C99400" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>'
          : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9AA59E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>'}
      </button>`;
    row.querySelector('.fav-btn').addEventListener('click', async (e) => {
      e.stopPropagation();
      const next = await GreenyStore.toggleFavorite(user.id, pid);
      toast(next ? '즐겨찾기에 추가되었습니다.' : '즐겨찾기가 해제되었습니다.');
      const freshDiaries = await GreenyStore.getDiaries(user.id);
      const freshFavIds = new Set(await GreenyStore.getFavorites(user.id));
      renderVisited(freshDiaries, freshFavIds);
    });
    row.addEventListener('click', () => {
      listFilterPlaceId = pid;
      setView('list');
      renderList(allDiaries);
    });
    box.appendChild(row);
  });
}

function formatDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function renderList(diaries) {
  const filtered = listFilterPlaceId ? diaries.filter((d) => d.placeId === listFilterPlaceId) : diaries;
  if (listFilterPlaceId) {
    const p = placeMap[listFilterPlaceId];
    $('diaryCountTitle').innerHTML = `${p ? p.name : '삭제된 장소'} 일기 ${filtered.length}개 <button type="button" id="clearFilterBtn" class="list-clear-btn">전체보기</button>`;
    const clearBtn = $('clearFilterBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        listFilterPlaceId = null;
        renderList(allDiaries);
      });
    }
  } else {
    $('diaryCountTitle').textContent = `작성한 일기 ${diaries.length}`;
  }
  const box = $('diaryListBox');
  if (filtered.length === 0) {
    box.innerHTML = '<div class="empty-box">아직 작성한 일기가 없어요.</div>';
    return;
  }
  box.innerHTML = '';
  filtered.forEach((d) => {
    const p = placeMap[d.placeId];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'diary-card';
    card.innerHTML = `
      <div class="diary-photo">${d.photo ? `<img src="${d.photo}" alt="">` : `
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1E7A3A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-9 6-14 15-15-1 9-6 15-15 15z"/><path d="M5 19l8-8"/></svg>사진`}</div>
      <div class="diary-card-body">
        <div class="diary-card-top">
          <p class="place-name">${p ? p.name : '삭제된 장소'}${p ? `<span class="place-cat">${p.category}</span>` : ''}</p>
          <span class="date">${formatDate(d.createdAt)}</span>
        </div>
        ${d.content ? `<p class="diary-card-text">${d.content}</p>` : ''}
        ${(d.tags || []).length ? `<div class="diary-card-tags">${d.tags.map((t) => `<span class="tag-chip"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-9 6-14 15-15-1 9-6 15-15 15z"/><path d="M5 19l8-8"/></svg>${t}</span>`).join('')}</div>` : ''}
      </div>`;
    card.addEventListener('click', () => {
      const back = listFilterPlaceId ? `&placeId=${encodeURIComponent(listFilterPlaceId)}` : '';
      window.location.href = `diaryDetail.html?id=${encodeURIComponent(d.id)}${back}`;
    });
    box.appendChild(card);
  });
}

async function renderAll() {
  allDiaries = await GreenyStore.getDiaries(user.id);
  const favIds = new Set(await GreenyStore.getFavorites(user.id));
  renderGraph(allDiaries);
  renderVisited(allDiaries, favIds);
  renderList(allDiaries);
}

$('addPhotoBtn').addEventListener('click', () => {
  window.location.href = 'write.html';
});
$('categoryBtn').addEventListener('click', () => {
  window.location.href = 'category.html';
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    if (nav === 'diary') return;
    if (nav === 'home') { window.location.href = 'index.html'; return; }
    if (nav === 'my') { window.location.href = 'my.html'; return; }
    toast('아직 준비 중인 화면이에요.');
  });
});

(async function start() {
  await GreenyStore.ready();
  if (!GreenyStore.currentSession()) {
    window.location.href = 'login.html';
    return;
  }
  user = GreenyStore.currentUser();
  $('headerSub').textContent = `${user.id}님의 친환경 발자국`;
  const params = new URLSearchParams(window.location.search);
  const filterPlace = params.get('filterPlace');
  if (filterPlace) {
    listFilterPlaceId = filterPlace;
    setView('list');
  } else {
    renderToggleBtn();
  }
  await loadPlaces();
  await renderAll();
})();
