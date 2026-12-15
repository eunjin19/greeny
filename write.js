// P05 글씨/사진 추가 화면
const CATEGORY_ICON = {
  가게: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
  카페: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  음식점: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c-2 0-3 2-3 5v5h3v8"/>',
};
const TAG_OPTIONS = ['다회용기', '텀블러 할인', '비건 메뉴', '리필스테이션'];
const $ = (id) => document.getElementById(id);

function toast(msg) {
  const el = $('toast');
  el.innerHTML = `<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>${msg}</span>`;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

let allPlaces = [];
let selectedFile = null; // 새로 고른 사진 파일 (아직 업로드 전)
let existingPhotoUrl = null; // 수정 모드에서 이미 Cloudinary에 올라가 있는 사진 URL
let selectedPlace = null;
let selectedTags = new Set();
let editEntry = null;
let user = null;

/* ---------- Cloudinary 업로드 ---------- */
async function uploadToCloudinary(file) {
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error('이미지 업로드에 실패했습니다.');
  const data = await res.json();
  return data.secure_url;
}

function detailBackParam() {
  const placeId = new URLSearchParams(window.location.search).get('placeId');
  return placeId ? `&placeId=${encodeURIComponent(placeId)}` : '';
}

$('closeBtn').addEventListener('click', () => {
  window.location.href = editEntry ? `diaryDetail.html?id=${encodeURIComponent(editEntry.id)}${detailBackParam()}` : 'diary.html';
});

/* ---------- 사진 ---------- */
$('photoPicker').addEventListener('click', () => $('photoInput').click());
$('photoInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    toast('사진 용량은 10MB 이하여야 합니다.');
    return;
  }
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = () => {
    // 미리보기 전용(로컬 base64) — 저장 시에는 Cloudinary에 업로드한 URL만 저장됩니다.
    const picker = $('photoPicker');
    picker.classList.add('has-photo');
    picker.innerHTML = `<img src="${reader.result}" alt="선택한 사진">`;
  };
  reader.readAsDataURL(file);
});

/* ---------- 내용 ---------- */
const contentInput = $('contentInput');
contentInput.addEventListener('input', () => {
  $('contentCount').textContent = contentInput.value.length;
});
$('clearContentBtn').addEventListener('click', () => {
  contentInput.value = '';
  $('contentCount').textContent = '0';
});

/* ---------- 장소 검색 ---------- */
function selectPlace(p) {
  selectedPlace = p;
  $('placeSearchBox').style.display = 'none';
  $('placeResults').classList.remove('open');
  $('placeInput').value = '';
  $('placeSelected').style.display = 'flex';
  $('placeSelectedIcon').innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6660" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICON[p.category] || ''}</svg>`;
  $('placeSelectedName').textContent = p.name;
  $('placeSelectedMeta').textContent = `${p.category} · ${p.address || '정보 없음'}`;
}
$('placeChangeBtn').addEventListener('click', () => {
  $('placeSelected').style.display = 'none';
  $('placeSearchBox').style.display = 'flex';
  $('placeInput').focus();
});
$('placeInput').addEventListener('input', (e) => {
  const kw = e.target.value.trim();
  const box = $('placeResults');
  if (!kw) { box.classList.remove('open'); box.innerHTML = ''; return; }
  const matched = allPlaces.filter((p) => p.name.includes(kw)).slice(0, 20);
  box.innerHTML = matched.length
    ? matched.map((p) => {
        const tagsHtml = (p.tags || []).length
          ? `<span class="ptags">${p.tags.map((t) => `#${t}`).join(' ')}</span>`
          : '';
        return `<div class="place-result-row" data-id="${p.id}">
          <span class="pname">${p.name}</span>
          <span class="pmeta"><span class="pcat">${p.category}</span>${tagsHtml}</span>
        </div>`;
      }).join('')
    : '<div class="place-result-row"><span class="pname" style="color:var(--text-500)">검색 결과가 없습니다.</span></div>';
  box.classList.add('open');
  box.querySelectorAll('.place-result-row[data-id]').forEach((row) => {
    row.addEventListener('click', () => {
      const p = allPlaces.find((pl) => pl.id === row.dataset.id);
      if (p) selectPlace(p);
    });
  });
});

/* ---------- 태그 ---------- */
function renderTags() {
  $('tagCheckRow').innerHTML = TAG_OPTIONS.map((t) => `
    <label class="tag-check ${selectedTags.has(t) ? 'checked' : ''}" data-tag="${t}">
      <input type="checkbox" ${selectedTags.has(t) ? 'checked' : ''} />
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>
      ${t}
    </label>`).join('');
  $('tagCheckRow').querySelectorAll('.tag-check').forEach((label) => {
    label.addEventListener('click', (e) => {
      e.preventDefault();
      const t = label.dataset.tag;
      if (selectedTags.has(t)) selectedTags.delete(t); else selectedTags.add(t);
      renderTags();
    });
  });
}

/* ---------- 저장 ---------- */
$('saveBtn').addEventListener('click', async () => {
  if (!selectedPlace) {
    toast('장소를 선택해주세요.');
    return;
  }
  $('saveBtn').disabled = true;
  try {
    let photoUrl = existingPhotoUrl;
    if (selectedFile) {
      toast('사진 업로드 중...');
      photoUrl = await uploadToCloudinary(selectedFile);
    }
    const payload = {
      placeId: selectedPlace.id,
      content: contentInput.value.trim(),
      tags: Array.from(selectedTags),
      photo: photoUrl,
      category: selectedPlace.category,
    };
    if (editEntry) {
      await GreenyStore.updateDiary(user.id, editEntry.id, payload);
      toast('일기가 수정되었습니다.');
      setTimeout(() => { window.location.href = `diaryDetail.html?id=${encodeURIComponent(editEntry.id)}${detailBackParam()}`; }, 700);
    } else {
      await GreenyStore.addDiary(user.id, payload);
      toast('일기가 저장되었습니다.');
      setTimeout(() => { window.location.href = 'diary.html'; }, 700);
    }
  } catch (err) {
    console.error(err);
    toast('저장에 실패했습니다. 다시 시도해주세요.');
    $('saveBtn').disabled = false;
  }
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

  renderTags();

  const params = new URLSearchParams(window.location.search);
  const editId = params.get('id');
  if (editId) {
    editEntry = await GreenyStore.getDiary(user.id, editId);
    if (editEntry) {
      $('writeTitle').textContent = '일기 수정';
      contentInput.value = editEntry.content || '';
      $('contentCount').textContent = contentInput.value.length;
      selectedTags = new Set(editEntry.tags || []);
      renderTags();
      if (editEntry.photo) {
        existingPhotoUrl = editEntry.photo;
        const picker = $('photoPicker');
        picker.classList.add('has-photo');
        picker.innerHTML = `<img src="${existingPhotoUrl}" alt="선택한 사진">`;
      }
      const p = allPlaces.find((pl) => pl.id === editEntry.placeId);
      if (p) selectPlace(p);
    }
  }

  const placeIdParam = params.get('placeId');
  if (!editEntry && placeIdParam) {
    const p = allPlaces.find((pl) => pl.id === placeIdParam);
    if (p) selectPlace(p);
  }
})();
