// P02 로그인 화면 (P02-001, P02-002)
const ID_RULE = /^[a-z0-9]{4,10}$/;
const PW_RULE = /^[A-Za-z0-9]{8,16}$/;

const $ = (id) => document.getElementById(id);
const ID_HINT_DEFAULT = '영문 소문자+숫자 4~10자';
const ID_HINT_ERROR = '아이디는 영문/숫자 4~10자로 입력해주세요.';
const PW_HINT_DEFAULT = '영문+숫자 8~16자';
const PW_HINT_ERROR = '비밀번호는 영문+숫자 8~16자로 입력해주세요.';

(async function initCheck() {
  await GreenyStore.ready();
  if (GreenyStore.currentSession()) {
    window.location.href = 'index.html';
  }
})();

function setFieldState(wrapId, hintId, ok, errorText, defaultText) {
  $(wrapId).classList.toggle('error', !ok);
  const hint = $(hintId);
  hint.textContent = ok ? defaultText : errorText;
  hint.style.color = ok ? '' : 'var(--red-500)';
  hint.style.fontWeight = ok ? '' : '600';
}

function validate() {
  const id = $('idInput').value.trim();
  const pw = $('pwInput').value;

  const idOk = id.length === 0 || ID_RULE.test(id);
  const pwOk = pw.length === 0 || PW_RULE.test(pw);

  setFieldState('idWrap', 'idHint', idOk, ID_HINT_ERROR, ID_HINT_DEFAULT);
  setFieldState('pwWrap', 'pwHint', pwOk, PW_HINT_ERROR, PW_HINT_DEFAULT);

  $('loginAlert').classList.remove('show');
  // 회원가입 안내(signupPrompt)는 항상 보이는 요소라 여기서는 건드리지 않습니다.

  const canSubmit = id.length > 0 && pw.length > 0 && ID_RULE.test(id) && PW_RULE.test(pw);
  $('loginBtn').disabled = !canSubmit;
  return canSubmit;
}

$('idInput').addEventListener('input', validate);
$('pwInput').addEventListener('input', validate);

$('pwToggle').addEventListener('click', () => {
  const input = $('pwInput');
  input.type = input.type === 'password' ? 'text' : 'password';
});

function loginErrorMessage(err) {
  const code = err && err.code;
  // 최신 Firebase Auth는 보안상 "계정 없음"과 "비밀번호 틀림"을 구분하지 않고
  // auth/invalid-credential 하나로 합쳐서 돌려주는 경우가 많습니다(이메일 존재 여부 노출 방지).
  // 그래서 이 경우에도 P02-002 기획대로 "계정정보가 없습니다." + 회원가입 안내를 보여줍니다.
  if (
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email' ||
    code === 'auth/invalid-credential' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return { text: '계정정보가 없습니다.', showSignup: true };
  }
  if (code === 'auth/wrong-password') {
    return { text: '비밀번호가 올바르지 않습니다.', showSignup: false };
  }
  if (code === 'auth/too-many-requests') {
    return { text: '잠시 후 다시 시도해주세요.', showSignup: false };
  }
  return { text: '로그인에 실패했습니다. 다시 시도해주세요.', showSignup: false };
}

$('loginBtn').addEventListener('click', async () => {
  if (!validate()) return;
  const id = $('idInput').value.trim();
  const pw = $('pwInput').value;

  $('loginBtn').disabled = true;
  try {
    await GreenyStore.login(id, pw);
    window.location.href = 'index.html';
  } catch (err) {
    const { text, showSignup } = loginErrorMessage(err);
    if (!showSignup) {
      $('pwInput').value = '';
    }
    // validate()는 입력값 기준으로 힌트/버튼 상태만 갱신하고 alert를 숨기므로,
    // 먼저 호출해 상태를 정리한 뒤에 알림을 띄워야 바로 가려지지 않습니다.
    validate();
    $('loginAlertText').textContent = text;
    $('loginAlert').classList.add('show');
  }
});

$('signupLink').addEventListener('click', () => {
  window.location.href = 'signup.html';
});
