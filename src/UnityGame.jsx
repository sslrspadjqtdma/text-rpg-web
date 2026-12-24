import { useCallback, useEffect, useRef, useState } from 'react';
import { Unity, useUnityContext } from 'react-unity-webgl';
import Game from './Game.jsx';
import NotifyButton from './NotifyButton.jsx';
// Unity 6000.7 터치 오류(SuspendError) 우회: Unity를 불러오기 전에 JSPI를 끕니다.
if (typeof WebAssembly !== 'undefined') {
  Reflect.deleteProperty(WebAssembly, 'promising');
  Reflect.deleteProperty(WebAssembly, 'Suspending');
}


// Unity 쪽 이름 (WebBridge.cs, Bridge.jslib)
const BRIDGE = 'WebBridge';
const BUILD = '/Build/WebBuild';
const TIMEOUT_MS = 60000; // 응답이 없으면 실패로 보고 Unity 잠금을 풂

// Unity WebGL 화면. 실패하면 기존 Game.jsx로 바꿉니다. props는 Game과 같습니다.
export default function UnityGame({ initial, request, onLogout }) {
  const {
    unityProvider, isLoaded, loadingProgression, initialisationError, sendMessage, addEventListener, removeEventListener,
    UNSAFE__unityInstance: unityInstance,
  } =
    useUnityContext({
      loaderUrl: `${BUILD}.loader.js`,
      dataUrl: `${BUILD}.data.unityweb`,
      frameworkUrl: `${BUILD}.framework.js.unityweb`,
      codeUrl: `${BUILD}.wasm.unityweb`,
    });

  const alive = useRef(true);
  const busy = useRef(false); // Unity 요청은 동시에 1개만
  const firstLogin = useRef(true); // Unity가 시작할 때 보내는 login은 initial로 응답
  const pending = useRef([]); // Unity가 준비되기 전에 만든 응답
  const send = useRef(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // isLoaded는 Unity 인스턴스가 생기기 전에 먼저 true가 되고, 그 사이 sendMessage는 아무것도 하지 않습니다.
  // 그래서 인스턴스가 생길 때까지 응답을 모아 두었다가 보냅니다.
  const ready = Boolean(unityInstance);
  // 항상 다음 차례(setTimeout 0)에 보냅니다. Unity의 RequestAction 호출 안에서 바로 응답하면
  // Unity가 응답을 처리해 잠금을 푼 뒤에 Send()의 SetPhase(Waiting)이 실행돼 다시 잠깁니다.
  send.current = (result) => {
    const json = JSON.stringify(toUnityShape(result));
    if (ready) setTimeout(() => sendMessage(BRIDGE, 'OnServerResponse', json), 0);
    else pending.current.push(json);
  };

  useEffect(() => {
    if (!ready) return;
    pending.current.splice(0).forEach((json) => sendMessage(BRIDGE, 'OnServerResponse', json));
  }, [ready, sendMessage]);

  const reply = useCallback((result) => {
    if (alive.current) send.current(result);
  }, []);

  const handleAction = useCallback(async (json) => {
    let action;
    let data;
    try {
      ({ action, ...data } = JSON.parse(json));
    } catch {
      reply({ ok: false, error: { code: 'BAD_REQUEST', message: '요청 형식이 올바르지 않습니다.' } });
      return;
    }

    if (action === 'login' && firstLogin.current) {
      firstLogin.current = false;
      reply(initial);
      return;
    }
    firstLogin.current = false;

    if (busy.current) {
      reply({ ok: false, error: { code: 'BUSY', message: '이전 요청을 처리하는 중입니다.' } });
      return;
    }
    busy.current = true;
    try {
      reply(await withTimeout(request(action, data)));
    } catch (e) {
      // 실패한 요청은 다시 보내지 않고, 서버에 저장된 상태로 화면을 맞춥니다.
      reply({ ok: false, error: { code: e.code ?? 'NETWORK_ERROR', message: e.message } });
      if (action !== 'ai_report' && alive.current) {
        try {
          reply(await withTimeout(request('login')));
        } catch (syncError) {
          reply({ ok: false, error: { code: syncError.code ?? 'NETWORK_ERROR', message: syncError.message } });
        }
      }
    } finally {
      busy.current = false;
    }
  }, [initial, request, reply]);

  useEffect(() => {
    addEventListener('OnAction', handleAction);
    return () => removeEventListener('OnAction', handleAction);
  }, [addEventListener, removeEventListener, handleAction]);

  if (initialisationError) {
    return <Game initial={initial} request={request} onLogout={onLogout} />;
  }

  return (
    <section style={styles.page}>
      <div style={styles.bar}>
        <span role="status" style={styles.status}>{isLoaded ? '' : `불러오는 중… ${Math.round(loadingProgression * 100)}%`}</span>
        <div className="rpg-bar-buttons" style={styles.buttons}>
          {/* 알림 요청은 Unity 요청 잠금과 따로: props로 받은 request를 그대로 넘김 */}
          <NotifyButton request={request} />
          <button type="button" style={styles.logout} onClick={onLogout}>로그아웃</button>
        </div>
        {/* NotifyButton은 고치지 않고 로그아웃 버튼과 같은 모양으로 맞춤 */}
        <style>{'.rpg-bar-buttons > button { min-height: 32px; padding: 4px 12px; font-size: 14px; white-space: nowrap; }'}</style>
      </div>
      <Unity unityProvider={unityProvider} devicePixelRatio={window.devicePixelRatio} style={{ ...styles.canvas, visibility: isLoaded ? 'visible' : 'hidden' }} />
    </section>
  );
}

// Unity ServerModels.cs와 같은 모양으로 채웁니다. 없거나 null인 값만 기본값("", 0, false, [], 빈 객체)으로 채우고
// 서버가 준 값과 모르는 키는 그대로 둡니다.
const ENCOUNTER = { name: '', level: 0, maxHp: 0, startHp: 0, art: '', elite: false };
const SHAPE = {
  ok: false, action: '', error: { code: '', message: '' },
  scene: '', encounter: ENCOUNTER,
  currentQuest: { id: '', title: '', progress: 0, goal: 0, rewardGold: 0 },
  nextState: {
    nickname: '', day: 0, location: '', mapId: '', level: 0, exp: 0, expToNext: 0, atk: 0, def: 0, statPoints: 0,
    potions: 0, meals: 0, materials: 0, weapon: '', armor: '', hp: 0, maxHp: 0, stamina: 0, maxStamina: 0,
    gold: 0, rating: 0, arenaLeft: 0,
  },
  nextActions: [{ id: '', label: '', hint: '', reason: '', costStamina: 0, enabled: false }],
  summary: { result: '', goldDelta: 0, expDelta: 0, potionDelta: 0, hpDelta: 0 },
  player: { name: '', level: 0, startHp: 0, maxHp: 0 },
  enemy: ENCOUNTER,
  events: [{ step: 0, type: '', actor: '', target: '', value: 0, targetHp: 0, text: '' }],
  levelUp: { level: 0, maxHp: 0, atk: 0, statPoints: 0 },
  completedQuests: [{ id: '', title: '', rewardGold: 0 }],
  logId: '', text: '',
  shop: [{ id: '', name: '', kind: '', effect: '', price: 0, equipped: false, enabled: false, reason: '' }],
  arena: {
    left: 0, limit: 0, cost: 0, rating: 0, myRank: 0,
    opponents: [{ name: '', level: 0, rating: 0, isBot: false, enabled: false, reason: '' }],
    ranking: [{ rank: 0, name: '', level: 0, rating: 0, isMe: false }],
    history: [{ role: '', opponent: '', result: '', ratingDelta: 0 }],
    season: { start: '', end: '', daysLeft: 0, label: '', lastWinner: '' },
  },
};

function fill(value, shape) {
  if (Array.isArray(shape)) return Array.isArray(value) ? value.map((item) => fill(item, shape[0])) : [];
  if (shape !== null && typeof shape === 'object') {
    const source = value !== null && typeof value === 'object' ? value : {};
    const result = { ...source };
    for (const key of Object.keys(shape)) result[key] = fill(source[key], shape[key]);
    return result;
  }
  return value === null || value === undefined ? shape : value;
}

function toUnityShape(result) {
  return fill(result, SHAPE);
}

// 60초 안에 끝나지 않으면 실패로 처리합니다. 늦게 온 결과는 버립니다.
function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('서버 응답이 없습니다. 잠시 후 다시 시도해 주세요.');
      error.code = 'TIMEOUT';
      reject(error);
    }, TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// 1080:1920 비율 유지. 위 막대(40px)까지 합쳐 화면 높이(100svh)와 폭 480px을 넘지 않음
const BAR = 40;
const styles = {
  page: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    height: '100svh', overflow: 'hidden', background: '#0B1420', color: '#F0E6D0',
  },
  bar: {
    width: `min(480px, 100vw, calc((100svh - ${BAR}px) * 1080 / 1920))`, height: BAR, flex: 'none',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', boxSizing: 'border-box',
  },
  status: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 },
  buttons: { flex: 'none', display: 'flex', gap: 6 },
  logout: { minHeight: 32, padding: '4px 12px', fontSize: 14 },
  canvas: {
    width: `min(480px, 100vw, calc((100svh - ${BAR}px) * 1080 / 1920))`,
    aspectRatio: '1080 / 1920', display: 'block',
  },
};
