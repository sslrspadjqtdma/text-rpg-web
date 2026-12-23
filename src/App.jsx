import { useCallback, useEffect, useRef, useState } from 'react';
import { callApi } from './api.js';
import { forgetLogin, getToken, saveToken, showLoginButton } from './google.js';

export default function App() {
  const [token, setToken] = useState(getToken);
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    setLoading(true);
    setError('');
    try {
      setPlayer(await request('login'));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  let content;
  if (!token) {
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
  } else if (!player.nextState.nickname) {
    content = <NicknameForm request={request} onSaved={setPlayer} />;
  } else {
    content = <PlayerStatus player={player} loading={loading} onReload={load} />;
  }

  return (
    <main>
      <h1>텍스트 RPG</h1>
      {content}
      {token && <button type="button" className="plain" onClick={() => logout()}>로그아웃</button>}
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
    </>
  );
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

function PlayerStatus({ player, loading, onReload }) {
  const { nextState: state, currentQuest: quest } = player;
  const rows = [
    ['공격력 / 방어력', `${state.atk} / ${state.def}`],
    ['장비', `${state.weapon}, ${state.armor}`],
    ['골드', state.gold],
    ['레이팅', state.rating],
    ['물약', `${state.potions}개`],
  ];

  return (
    <>
      <p className="who">{state.nickname} <span>Lv.{state.level}</span></p>
      <p className="note">{state.day}일차 · {state.location}</p>
      <Bar label="HP" value={state.hp} max={state.maxHp} type="hp" />
      <Bar label="기력" value={state.stamina} max={state.maxStamina} type="stamina" />
      <Bar label="경험치" value={state.exp} max={state.expToNext} type="exp" />
      <p className="quest">퀘스트: {quest.title} ({quest.progress}/{quest.goal}) · +{quest.rewardGold}G</p>
      <ul>
        {rows.map(([name, value]) => (
          <li key={name}><span>{name}</span><span>{value}</span></li>
        ))}
      </ul>
      <button type="button" onClick={onReload} disabled={loading}>
        {loading ? '불러오는 중…' : '시트에서 다시 불러오기'}
      </button>
    </>
  );
}

function Bar({ label, value, max, type }) {
  return (
    <div className={`bar ${type}`}>
      <div className="fill" style={{ width: `${(value / max) * 100}%` }} />
      <span>{label}</span>
      <span>{value}/{max}</span>
    </div>
  );
}
