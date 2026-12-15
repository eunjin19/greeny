// P06 즐겨찾기 화면 (구 "카테고리" 화면 — 지도/일기장에서 즐겨찾기하거나 일기를 쓴 장소만 모아 보여줌)
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
const CATEGORY_LIST = ['가게', '카페', '음식점'];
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

$('closeBtn').addEventListener('click', () => {
  window.location.href = 'diary.html';
});

function iconSVG(category) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1E7A3A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[category] || ''}</svg>`;
}

async function render() {
  const favDocs = await GreenyStore.getFavoriteDocs(user.id);
  const validFavDocs = favDocs.filter(({ placeId: pid }) => placeMap[pid]);
  $('favCountTitle').textContent = `즐겨찾기 ${validFavDocs.length}`;

  const list = $('catList');
  if (validFavDocs.length === 0) {
    list.innerHTML = '<div class="empty-box">아직 즐겨찾기한 장소가 없어요. 지도에서 하트를 눌러 즐겨찾기하거나, 일기장에서 다녀온 장소를 즐겨찾기해보세요.</div>';
  } else {
    list.innerHTML = '';
    validFavDocs.forEach(({ placeId: pid }) => {
      const p = placeMap[pid];
      if (!p) return;
      const cat = p.category;
      const row = document.createElement('div');
      row.className = 'cat-row';
      row.innerHTML = `
        <span class="visited-icon">${iconSVG(cat)}</span>
        <p class="cat-name">${p.name}</p>
        <span class="cat-badge-static">${cat}</span>
        <button type="button" class="cat-delete-btn" aria-label="${p.name} 삭제">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
        </button>`;
      row.querySelector('.cat-delete-btn').addEventListener('click', async () => {
        await GreenyStore.setFavorite(user.id, pid, false);
        toast('즐겨찾기가 해제되었습니다.');
        render();
      });
      list.appendChild(row);
    });
  }

  const total = validFavDocs.length;
  if (total >= 3) {
    $('aiBannerText').innerHTML = '즐겨찾기한 장소가 <b>3곳 이상</b>이에요. AI 맞춤 추천을 받아보세요.';
  } else {
    $('aiBannerText').innerHTML = `즐겨찾기한 장소가 <b>3곳 이상</b>이면 AI 맞춤 추천을 받을 수 있어요. (현재 ${total}곳)`;
  }
}

/* ---------- 출력 ---------- */
$('outputBtn').addEventListener('click', () => {
  window.location.href = 'recommend.html';
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    if (nav === 'diary') { window.location.href = 'diary.html'; return; }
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
  const res = await fetch('places.json', { cache: 'no-store' });
  allPlaces = await res.json();
  placeMap = Object.fromEntries(allPlaces.map((p) => [p.id, p]));
  await render();
})();
