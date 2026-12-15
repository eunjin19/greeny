// P03 회원가입 화면 (P03-001~005)
const ID_RULE = /^[a-z0-9]{4,10}$/;
const PW_RULE = /^[A-Za-z0-9]{8,16}$/;

const $ = (id) => document.getElementById(id);
let locationConsent = false;

const ID_HINT_DEFAULT = '영문 소문자+숫자 4~10자 · 한글/특수문자/공백 불가';
const ID_HINT_ERROR = '아이디는 영문/숫자 4~10자로 입력해주세요.';
const PW_HINT_DEFAULT = '영문+숫자 8~16자 · 한글/공백 불가';
const PW_HINT_ERROR = '비밀번호는 영문+숫자 8~16자로 입력해주세요.';
const NOTE_DEFAULT = "기기의 위치 기능이 꺼져 있으면 '기기의 위치 기능을 켜주세요.'가 표시돼요.";

$('backBtn').addEventListener('click', () => {
  window.location.href = 'login.html';
});

$('pwToggle')?.addEventListener('click', () => {
  const input = $('pwInput');
  input.type = input.type === 'password' ? 'text' : 'password';
});

function setHint(wrapId, hintId, ok, errorText, defaultText) {
  $(wrapId).classList.toggle('error', !ok);
  const hint = $(hintId);
  hint.textContent = ok ? defaultText : errorText;
  hint.style.color = ok ? '' : 'var(--red-500)';
  hint.style.fontWeight = ok ? '' : '600';
}

function checkId() {
  const id = $('idInput').value.trim();
  if (id.length === 0) {
    setHint('idWrap', 'idHint', true, '', ID_HINT_DEFAULT);
    return true;
  }
  const ok = ID_RULE.test(id);
  setHint('idWrap', 'idHint', ok, ID_HINT_ERROR, ID_HINT_DEFAULT);
  return ok;
}

function checkPw() {
  const pw = $('pwInput').value;
  if (pw.length === 0) {
    setHint('pwWrap', 'pwHint', true, '', PW_HINT_DEFAULT);
    return true;
  }
  const ok = PW_RULE.test(pw);
  setHint('pwWrap', 'pwHint', ok, PW_HINT_ERROR, PW_HINT_DEFAULT);
  return ok;
}

function checkPwConfirm() {
  const pw = $('pwInput').value;
  const confirm = $('pwConfirmInput').value;
  if (confirm.length === 0) {
    $('pwConfirmError').classList.remove('show');
    $('pwConfirmWrap').classList.remove('error');
    return true;
  }
  const ok = pw === confirm;
  $('pwConfirmError').classList.toggle('show', !ok);
  $('pwConfirmWrap').classList.toggle('error', !ok);
  return ok;
}

$('idInput').addEventListener('input', () => {
  checkId();
  $('signupAlert').classList.remove('show');
});
$('pwInput').addEventListener('input', () => {
  checkPw();
  checkPwConfirm();
  $('signupAlert').classList.remove('show');
});
$('pwConfirmInput').addEventListener('input', () => {
  checkPwConfirm();
  $('signupAlert').classList.remove('show');
});

/* ---------- 위치 동의 팝업 ---------- */
function openConsentModal() {
  $('consentModal').classList.add('open');
  $('deviceLocationNote').textContent = NOTE_DEFAULT;
  $('deviceLocationNote').classList.remove('warn');
}
function closeConsentModal() {
  $('consentModal').classList.remove('open');
}

$('consentBtn').addEventListener('click', () => {
  const id = $('idInput').value.trim();
  const pw = $('pwInput').value;
  const pwConfirm = $('pwConfirmInput').value;

  if (!id || !pw || !pwConfirm) {
    const emptyField = !id ? '아이디' : !pw ? '비밀번호' : '비밀번호 확인';
    $('signupAlertText').textContent = `${emptyField}이(가) 비어져있습니다.`;
    $('signupAlert').classList.add('show');
    return;
  }
  if (!checkId() || !checkPw() || !checkPwConfirm()) {
    $('signupAlertText').textContent = '입력하신 내용을 다시 확인해주세요.';
    $('signupAlert').classList.add('show');
    return;
  }
  openConsentModal();
});

$('consentModalClose').addEventListener('click', closeConsentModal);

$('consentAgreeBtn').addEventListener('click', () => {
  if (!navigator.geolocation) {
    $('deviceLocationNote').textContent = '이 브라우저는 위치 기능을 지원하지 않습니다.';
    $('deviceLocationNote').classList.add('warn');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    () => {
      locationConsent = true;
      $('consentStatus').textContent = '현재 상태 · 동의 완료';
      $('consentStatus').classList.add('done');
      $('consentBtn').textContent = '동의 완료';
      $('consentBtn').classList.add('done');
      closeConsentModal();
      const t = $('toast');
      t.innerHTML = '<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>위치 정보 이용에 동의했습니다.</span>';
      t.classList.add('show');
      clearTimeout(t._t);
      t._t = setTimeout(() => t.classList.remove('show'), 2200);
    },
    () => {
      $('deviceLocationNote').textContent = '기기의 위치 기능을 켜주세요.';
      $('deviceLocationNote').classList.add('warn');
    }
  );
});

/* ---------- 가입하기 ---------- */
function signupErrorMessage(err) {
  const code = err && err.code;
  if (code === 'auth/email-already-in-use') return '이미 사용 중인 아이디입니다.';
  if (code === 'auth/weak-password') return '비밀번호가 너무 약합니다. 다른 비밀번호를 사용해주세요.';
  if (code === 'auth/invalid-email') return '아이디 형식을 다시 확인해주세요.';
  return '회원가입에 실패했습니다. 다시 시도해주세요.';
}

$('signupBtn').addEventListener('click', async () => {
  const id = $('idInput').value.trim();
  const pw = $('pwInput').value;
  const pwConfirm = $('pwConfirmInput').value;

  if (!id || !pw || !pwConfirm) {
    $('signupAlertText').textContent = '모든 항목을 입력해주세요.';
    $('signupAlert').classList.add('show');
    return;
  }
  if (!checkId() || !checkPw() || !checkPwConfirm()) {
    $('signupAlertText').textContent = '입력하신 내용을 다시 확인해주세요.';
    $('signupAlert').classList.add('show');
    return;
  }
  if (!locationConsent) {
    $('signupAlertText').textContent = '위치 동의가 필요합니다.';
    $('signupAlert').classList.add('show');
    return;
  }

  $('signupBtn').disabled = true;
  try {
    await GreenyStore.createUser({ id, password: pw, locationConsent: true });
    const t = $('toast');
    t.innerHTML = '<span class="check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span>회원가입이 완료되었습니다.</span>';
    t.classList.add('show');
    await GreenyStore.logout();
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 1200);
  } catch (err) {
    $('signupAlertText').textContent = signupErrorMessage(err);
    $('signupAlert').classList.add('show');
    $('signupBtn').disabled = false;
  }
});
