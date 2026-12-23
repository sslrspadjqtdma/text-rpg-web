export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const TOKEN_KEY = 'rpg_id_token';
let onLogin = () => {};
let ready;

// 토큰은 이 탭에서만 기억합니다. 탭을 닫으면 사라지고, 약 1시간 뒤 만료됩니다.
export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 새로고침할 때 다시 로그인합니다.
  }
}

// 구글 로그인 코드를 한 번만 불러와 설정합니다.
function loadGoogle() {
  ready ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (response) => onLogin(response.credential),
        use_fedcm_for_button: true,
      });
      resolve(window.google);
    };
    script.onerror = () => {
      ready = undefined;
      script.remove();
      reject(new Error('구글 로그인을 불러오지 못했습니다. 새로고침해 주세요.'));
    };
    document.head.append(script);
  });
  return ready;
}

export async function showLoginButton(element, callback) {
  if (!CLIENT_ID) throw new Error('VITE_GOOGLE_CLIENT_ID가 없습니다.');
  onLogin = callback;
  const google = await loadGoogle();
  element.replaceChildren();
  google.accounts.id.renderButton(element, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'ko', width: '300' });
}

export function forgetLogin() {
  saveToken(null);
  window.google?.accounts.id.disableAutoSelect();
}
