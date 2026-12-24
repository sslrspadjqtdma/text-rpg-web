import { useCallback, useEffect, useRef, useState } from 'react';
import { callApi } from './api.js';
import UnityGame from './UnityGame.jsx';
import { forgetLogin, getToken, saveToken, showLoginButton } from './google.js';
import { needsIosGuide, useInstall, useOnline } from './pwa.js';

export default function App() {
  const [token, setToken] = useState(getToken);
  const [player, setPlayer] = useState(null);
  const [error, setError] = useState('');
  const online = useOnline();

  const logout = useCallback((message = '') => {
    forgetLogin();
    setToken(null);
    setPlayer(null);
    setError(message);
  }, []);

  const login = useCallback((idToken) => {
    saveToken(idToken);
    setError('');
    setToken(idToken);
  }, []);

  // 로그인이 만료되면 로그인 화면으로 돌아갑니다.
  const request = useCallback(async (action, data) => {
    try {
      return await callApi(action, token, data);
    } catch (e) {
      if (e.code === 'TOKEN_EXPIRED' || e.code === 'LOGIN_REQUIRED') logout(e.message);
      throw e;
    }
  }, [token, logout]);

  const load = useCallback(async () => {
    setError('');
    try {
      setPlayer(await request('login', { start: true }));
    } catch (e) {
      setError(e.message);
    }
  }, [request]);

  useEffect(() => {
    if (token && online && !player) load();
  }, [token, online, player, load]);

  if (token && !error && player?.nextState.nickname) {
    return <UnityGame initial={player} request={request} onLogout={() => logout()} />;
  }

  let content;
  if (!online) {
    content = (
      <>
        <p role="status">인터넷에 연결되어 있지 않습니다.</p>
        <p className="note">캐릭터는 안전하게 저장되어 있습니다. 연결되면 자동으로 이어집니다.</p>
      </>
    );
  } else if (!token) {
    content = <LoginScreen message={error} onLogin={login} />;
  } else if (error) {
    content = (
      <>
        <p role="alert" className="error">{error}</p>
        <button type="button" onClick={load}>다시 시도</button>
      </>
    );
  } else if (!player) {
    content = <p role="status">불러오는 중…</p>;
  } else {
    content = <NicknameForm request={request} onSaved={setPlayer} />;
  }

  return (
    <main>
      <h1>텍스트 RPG</h1>
      {content}
      {token && online && <button type="button" className="plain" onClick={() => logout()}>로그아웃</button>}
    </main>
  );
}

function LoginScreen({ message, onLogin }) {
  const buttonRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    showLoginButton(buttonRef.current, onLogin).catch((e) => setError(e.message));
  }, [onLogin]);

  return (
    <>
      <p>산마을에서 모험을 시작하려면 로그인해 주세요.</p>
      {(error || message) && <p role="alert" className="error">{error || message}</p>}
      <div ref={buttonRef} className="google" />
      <InstallGuide />
    </>
  );
}

function InstallGuide() {
  const install = useInstall();
  if (install) return <button type="button" className="plain" onClick={install}>홈 화면에 설치</button>;
  if (needsIosGuide()) return <p className="note">사파리에서 공유 버튼 → &lsquo;홈 화면에 추가&rsquo;를 누르면 앱처럼 쓸 수 있습니다.</p>;
  return null;
}

function NicknameForm({ request, onSaved }) {
  const [nickname, setNickname] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await request('set_nickname', { nickname }));
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="nickname">닉네임을 정해 주세요</label>
      <input
        id="nickname"
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
        maxLength={10}
        autoComplete="off"
        aria-describedby="nickname-help"
      />
      <p id="nickname-help" className="note">한글·영문·숫자 2~10자. 나중에 바꿀 수 없습니다.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={saving}>{saving ? '저장 중…' : '이 이름으로 시작'}</button>
    </form>
  );
}
