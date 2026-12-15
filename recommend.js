// P07 AI 맞춤 추천 화면
const $ = (id) => document.getElementById(id);

// 순위별 배지 색상(시각적 구분용). 퍼센트 값은 로지스틱 회귀 모델이 예측한 확률을 그대로 사용합니다.
const RANK_META = [
  { badgeBg: '#0E3B2C', badgeColor: '#FFFFFF', barColor: '#0E3B2C', pctColor: '#0E3B2C' },
  { badgeBg: '#1E7A3A', badgeColor: '#FFFFFF', barColor: '#1E7A3A', pctColor: '#1E7A3A' },
  { badgeBg: '#4FA566', badgeColor: '#FFFFFF', barColor: '#4FA566', pctColor: '#4FA566' },
  { badgeBg: '#8CC99A', badgeColor: '#0E3B2C', barColor: '#8CC99A', pctColor: '#5FAE73' },
  { badgeBg: '#BFE0C7', badgeColor: '#0E3B2C', barColor: '#BFE0C7', pctColor: '#7DBE8E' },
];

const LEAF_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1E7A3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>';

function toast(msg) {
  const el = $('toast');
  el.innerHTML = `<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>${msg}</span>`;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

$('closeBtn').addEventListener('click', () => {
  window.location.href = 'category.html';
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

function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }

// 사용자의 즐겨찾기 기록을 양성(1) 샘플, 아직 즐겨찾기하지 않은 장소 일부를 음성(0) 샘플로 삼아
// 로지스틱 회귀 가중치를 경사하강법으로 학습합니다. 고정된 가중치를 더하는 규칙이 아니라,
// 사용자마다 다른 가중치가 학습되는 예측(prediction) 모델입니다.
// 일기는 "다녀온 기록"일 뿐 "마음에 들었다"는 신호가 아니라서 학습 데이터로 쓰지 않습니다.
function trainLogisticRegression(X, y, { epochs = 300, lr = 0.5, l2 = 0.02 } = {}) {
  const n = X.length;
  const d = X[0].length;
  const w = new Array(d).fill(0);
  let b = 0;
  for (let e = 0; e < epochs; e += 1) {
    const gradW = new Array(d).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i += 1) {
      const z = X[i].reduce((s, v, j) => s + v * w[j], b);
      const err = sigmoid(z) - y[i];
      for (let j = 0; j < d; j += 1) gradW[j] += err * X[i][j];
      gradB += err;
    }
    for (let j = 0; j < d; j += 1) w[j] -= lr * (gradW[j] / n + l2 * w[j]);
    b -= lr * (gradB / n);
  }
  return { w, b };
}

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildRecommendations(allPlaces, favIds, ageStats) {
  const favoriteIds = new Set(favIds);
  const favoritePlaces = allPlaces.filter((p) => favoriteIds.has(p.id));

  // 태그·카테고리 선호도는 즐겨찾기한 장소들의 실제 태그/카테고리 분포에서만 뽑습니다.
  const tagFreq = {};
  const catFreq = {};
  favoritePlaces.forEach((p) => {
    (p.tags || []).forEach((t) => { tagFreq[t] = (tagFreq[t] || 0) + 1; });
    catFreq[p.category] = (catFreq[p.category] || 0) + 1;
  });
  const maxTagFreq = Math.max(1, ...Object.values(tagFreq), 0);
  const maxCatFreq = Math.max(1, ...Object.values(catFreq), 0);

  // 연령대 대시보드 집계(ageStats)에서 본인 연령대가 가장 많이 방문한 카테고리를 보조 신호로 반영
  let peerTopCategory = null;
  if (ageStats) {
    const total = Object.values(ageStats).reduce((s, v) => s + v, 0);
    if (total > 0) {
      peerTopCategory = Object.keys(ageStats).sort((a, b) => ageStats[b] - ageStats[a])[0];
    }
  }

  const candidates = allPlaces.filter((p) => !favoriteIds.has(p.id));

  function featuresOf(p) {
    let matchedTag = null;
    (p.tags || []).forEach((t) => {
      if (tagFreq[t] && (!matchedTag || tagFreq[t] > tagFreq[matchedTag])) matchedTag = t;
    });
    const tagScore = matchedTag ? tagFreq[matchedTag] / maxTagFreq : 0;
    // 1등 카테고리만 1점을 주던 방식 대신, 방문 빈도에 비례한 점수를 줘서
    // 2·3순위로 자주 간 카테고리(예: 음식점·가게)에도 실제 근거가 남도록 합니다.
    const catScore = catFreq[p.category] ? catFreq[p.category] / maxCatFreq : 0;
    const peerScore = ageStats && peerTopCategory && p.category === peerTopCategory ? 1 : 0;
    return { vec: [tagScore, catScore, peerScore], matchedTag, peerBoost: peerScore > 0 };
  }

  const posX = favoritePlaces.map((p) => featuresOf(p).vec);
  const negCount = Math.min(candidates.length, Math.max(10, posX.length * 3));
  const negX = shuffled(candidates).slice(0, negCount).map((p) => featuresOf(p).vec);
  const X = [...posX, ...negX];
  const y = [...posX.map(() => 1), ...negX.map(() => 0)];
  const model = X.length >= 2
    ? trainLogisticRegression(X, y)
    : { w: [1, 0.3, 0.1], b: -1 };

  const scored = candidates.map((p) => {
    const { vec, matchedTag, peerBoost } = featuresOf(p);
    const z = vec.reduce((s, v, j) => s + v * model.w[j], model.b);
    const score = sigmoid(z);
    return { place: p, score, matchedTag, peerBoost, vec };
  });

  scored.sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));

  // 태그 일치 점수(+100~)가 다른 신호보다 압도적으로 커서, 자주 즐겨찾기한 카테고리(예: 카페)의
  // 장소들이 상위 5개를 독점하기 쉽습니다. '카페/가게/음식점' 카테고리별로 후보를 묶어두고
  // 매번 점수가 가장 높은 카테고리에서 하나씩 뽑아오는 방식으로, 한 카테고리나 한 태그가
  // 상위 5개를 모두 차지하지 않고 실제 즐겨찾기 패턴이 고르게 반영되도록 합니다.
  const MAX_PER_CATEGORY = 2;
  const buckets = {};
  scored.forEach((item) => {
    (buckets[item.place.category] = buckets[item.place.category] || []).push(item);
  });
  const top = [];
  const catCounts = {};
  function draw(catCap) {
    let picked = true;
    while (top.length < 5 && picked) {
      picked = false;
      let bestKey = null;
      let bestItem = null;
      Object.keys(buckets).forEach((key) => {
        const arr = buckets[key];
        if (!arr.length) return;
        if ((catCounts[key] || 0) >= catCap) return;
        const candidate = arr[0];
        if (!bestItem || candidate.score > bestItem.score) { bestItem = candidate; bestKey = key; }
      });
      if (bestItem) {
        buckets[bestKey].shift();
        catCounts[bestKey] = (catCounts[bestKey] || 0) + 1;
        top.push(bestItem);
        picked = true;
      }
    }
  }
  // 카테고리별 제한을 지킬 수 있는 만큼 먼저 채우고, 후보가 부족할 때만 단계적으로 완화합니다.
  draw(MAX_PER_CATEGORY);
  if (top.length < 5) draw(MAX_PER_CATEGORY + 1);
  if (top.length < 5) draw(Infinity);

  const withReason = top.map((item) => {
    // 로지스틱 회귀 가중치 × 피처 값이 가장 큰 쪽을 추천 사유로 설명합니다.
    const [tagScore, catScore, peerScore] = item.vec;
    const contrib = [tagScore * model.w[0], catScore * model.w[1], peerScore * model.w[2]];
    const maxContrib = Math.max(...contrib);
    let reason = null;
    if (maxContrib > 0 && contrib[0] === maxContrib && item.matchedTag) {
      reason = `'${item.matchedTag}' 태그가 있는 곳을 자주 즐겨찾기하셨어요`;
    } else if (maxContrib > 0 && contrib[1] === maxContrib && catFreq[item.place.category]) {
      const cat = item.place.category;
      const particle = { 가게: '를', 카페: '를', 음식점: '을' }[cat] || '을';
      reason = `${cat}${particle} 자주 즐겨찾기하셨어요`;
    } else if (maxContrib > 0 && contrib[2] === maxContrib && item.peerBoost) {
      reason = '같은 연령대에서 인기 있는 카테고리예요';
    }
    return { place: item.place, reason, score: item.score };
  });

  // 근거가 없는(예측에 아무 신호도 반영되지 않은) 추천은 보여주지 않습니다.
  return withReason
    .filter((item) => item.reason)
    .map((item, i) => ({
      place: item.place,
      reason: item.reason,
      pct: Math.round(item.score * 100),
      meta: RANK_META[i] || RANK_META[RANK_META.length - 1],
    }));
}

function render(recs, hasEnoughData) {
  const list = $('recList');
  if (recs.length === 0) {
    list.innerHTML = '<div class="empty-box">추천할 장소가 없어요.</div>';
    return;
  }
  list.innerHTML = '';
  recs.forEach((r, i) => {
    const { place, reason, pct, meta } = r;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'rec-card';
    const pctHtml = pct == null
      ? ''
      : `<b class="rec-pct" style="color:${meta.pctColor}">${pct}%</b>`;
    const barHtml = pct == null
      ? ''
      : `<div class="rec-bar-track"><div class="rec-bar-fill" style="width:${pct}%;background:${meta.barColor}"></div></div>`;
    card.innerHTML = `
      <span class="rec-badge" style="background:${meta.badgeBg};color:${meta.badgeColor}">${i + 1}</span>
      <div class="rec-body">
        <div class="rec-top">
          <p class="rec-name">${place.name}</p>
          <span class="rec-cat">${place.category}</span>
          ${pctHtml}
        </div>
        ${barHtml}
        <p class="rec-reason">${LEAF_ICON}${reason}</p>
      </div>`;
    card.addEventListener('click', () => {
      localStorage.setItem('greeny_pending_focus', place.id);
      window.location.href = 'index.html';
    });
    list.appendChild(card);
  });
  if (!hasEnoughData) {
    const note = document.createElement('p');
    note.className = 'rec-note';
    note.style.margin = '0 4px 4px';
    note.textContent = '즐겨찾기를 더 남기면 추천 정확도가 올라가요.';
    list.before(note);
  }
}

function renderLoading() {
  $('recList').innerHTML = '<div class="rec-loading"><span class="rec-spinner"></span><span>추천을 계산하고 있어요...</span></div>';
}

(async function start() {
  renderLoading();
  await GreenyStore.ready();
  if (!GreenyStore.currentSession()) {
    window.location.href = 'login.html';
    return;
  }
  const user = GreenyStore.currentUser();
  const res = await fetch('places.json', { cache: 'no-store' });
  const allPlaces = await res.json();
  const favIds = await GreenyStore.getFavorites(user.id);
  const ageStats = user.age ? await GreenyStore.getAgeStats(user.age) : null;
  const hasEnoughData = favIds.length >= 3;
  const recs = buildRecommendations(allPlaces, favIds, ageStats);
  render(recs, hasEnoughData);
})();
