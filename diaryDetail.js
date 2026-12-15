// P04-007 일기 상세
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

function formatDateTime(ts) {
  const d = new Date(ts);
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${date} ${time}`;
}

$('backBtn').addEventListener('click', () => {
  const placeId = new URLSearchParams(window.location.search).get('placeId');
  window.location.href = placeId ? `diary.html?filterPlace=${encodeURIComponent(placeId)}` : 'diary.html';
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
  const user = GreenyStore.currentUser();
  const params = new URLSearchParams(window.location.search);
  const diaryId = params.get('id');
  const entry = diaryId ? await GreenyStore.getDiary(user.id, diaryId) : null;
  if (!entry) {
    toast('일기를 찾을 수 없습니다.');
    setTimeout(() => { window.location.href = 'diary.html'; }, 1000);
    return;
  }

  const res = await fetch('places.json', { cache: 'no-store' });
  const places = await res.json();
  const place = places.find((p) => p.id === entry.placeId);

  if (entry.photo) {
    $('detailPhoto').innerHTML = `<img src="${entry.photo}" alt="">`;
  }
  $('placeIcon').innerHTML = place
    ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1E7A3A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[place.category] || ''}</svg>`
    : '';
  $('placeName').textContent = place ? place.name : '삭제된 장소';
  $('placeMeta').textContent = place ? `${place.category} · ${place.address || '정보 없음'}` : '';
  $('detailContent').textContent = entry.content || '';
  $('detailContent').style.display = entry.content ? '' : 'none';

  const tags = entry.tags || [];
  $('tagSection').style.display = tags.length ? '' : 'none';
  $('detailTags').innerHTML = tags.map((t) => `<span class="tag-chip"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-9 6-14 15-15-1 9-6 15-15 15z"/><path d="M5 19l8-8"/></svg>${t}</span>`).join('');

  const metaParts = [`등록 ${formatDateTime(entry.createdAt)}`];
  if (entry.updatedAt && entry.updatedAt !== entry.createdAt) {
    metaParts.push(`<b>수정 ${formatDateTime(entry.updatedAt)}</b>`);
  }
  $('detailMeta').innerHTML = metaParts.join(' · ');

  $('editBtn').addEventListener('click', () => {
    const placeId = new URLSearchParams(window.location.search).get('placeId');
    const back = placeId ? `&placeId=${encodeURIComponent(placeId)}` : '';
    window.location.href = `write.html?id=${encodeURIComponent(entry.id)}${back}`;
  });
  $('deleteBtn').addEventListener('click', async () => {
    if (!confirm('이 일기를 삭제할까요?')) return;
    await GreenyStore.deleteDiary(user.id, entry.id);
    toast('일기가 삭제되었습니다.');
    setTimeout(() => { window.location.href = 'diary.html'; }, 700);
  });
})();
