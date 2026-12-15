// P10 연령대 대시보드 화면
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
const CATEGORY_ORDER = ['가게', '카페', '음식점'];
const $ = (id) => document.getElementById(id);

function iconSVG(category) {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[category] || ''}</svg>`;
}

$('closeBtn').addEventListener('click', () => {
  window.location.href = 'my.html';
});

let allStats = {};
let activeAge = '10대';

function renderChart() {
  const stats = allStats[activeAge] || { 가게: 0, 카페: 0, 음식점: 0 };
  const total = CATEGORY_ORDER.reduce((sum, cat) => sum + (stats[cat] || 0), 0);
  const chart = $('dashChart');

  if (total === 0) {
    chart.innerHTML = '<div class="dash-empty">아직 이 연령대의 방문(일기) 기록이 없어요.<br>일기를 작성하면 이곳에 반영돼요.</div>';
    return;
  }

  const max = Math.max(...CATEGORY_ORDER.map((cat) => stats[cat] || 0));
  chart.innerHTML = CATEGORY_ORDER.map((cat) => {
    const count = stats[cat] || 0;
    const pct = max > 0 ? Math.round((count / max) * 100) : 0;
    return `
      <div class="dash-bar-row">
        <span class="dash-bar-icon">${iconSVG(cat)}</span>
        <div class="dash-bar-main">
          <div class="dash-bar-top">
            <span class="dash-bar-cat">${cat}</span>
            <span class="dash-bar-count">${count}회</span>
          </div>
          <div class="dash-bar-track"><div class="dash-bar-fill" style="width:${pct}%"></div></div>
        </div>
      </div>`;
  }).join('');
}

document.querySelectorAll('#ageTabs .fav-filter-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeAge = btn.dataset.age;
    document.querySelectorAll('#ageTabs .fav-filter-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderChart();
  });
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    if (nav === 'diary') { window.location.href = 'diary.html'; return; }
    if (nav === 'home') { window.location.href = 'index.html'; return; }
    if (nav === 'my') { window.location.href = 'my.html'; return; }
  });
});

(async function start() {
  await GreenyStore.ready();
  if (!GreenyStore.currentSession()) {
    window.location.href = 'login.html';
    return;
  }
  const user = GreenyStore.currentUser();
  allStats = await GreenyStore.getAllAgeStats();
  activeAge = user.age || '10대';
  document.querySelectorAll('#ageTabs .fav-filter-chip').forEach((b) => b.classList.toggle('active', b.dataset.age === activeAge));
  renderChart();
})();
