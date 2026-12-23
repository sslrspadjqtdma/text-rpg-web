import { useEffect, useRef, useState } from 'react';
import { useOnline } from './pwa.js';

const STATS = [
  { key: 'atk', name: '공격력', perPoint: 2 },
  { key: 'def', name: '방어력', perPoint: 2 },
  { key: 'maxHp', name: '최대 HP', perPoint: 10 },
];

export default function Game({ initial, request, onLogout }) {
  const [view, setView] = useState(initial); // 서버가 보낸 마지막 상태
  const [phase, setPhase] = useState('idle'); // idle, waiting(서버 대기), playing(연출), broken(다시 불러오기 필요)
  const [log, setLog] = useState([{ id: 0, text: `${initial.nextState.location}에 있습니다.`, type: 'note' }]);
  const [fight, setFight] = useState(null); // 연출 중 HP
  const [showStats, setShowStats] = useState(false);
  const [report, setReport] = useState(null); // 마지막 전투의 AI 리포트: { id, loading }

  const online = useOnline();
  const alive = useRef(true);
  const busy = useRef(false); // 화면이 다시 그려지기 전의 연타도 막음
  const skip = useRef(false);
  const wake = useRef(null);
  const nextId = useRef(1);
  const logRef = useRef(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      wake.current?.();
    };
  }, []);

  useEffect(() => {
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log, phase, report]);

  function addLog(text, type = '') {
    const id = nextId.current++;
    setLog((lines) => [...lines.slice(-99), { id, text, type }]);
  }

  function wait(ms) {
    if (skip.current || !alive.current) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake.current = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  function skipPlay() {
    skip.current = true;
    wake.current?.();
  }

  // 실패한 행동은 다시 보내지 않고, 서버에 저장된 상태를 불러와 맞춥니다.
  async function sync() {
    setPhase('waiting');
    try {
      const fresh = await request('login');
      if (!alive.current) return;
      setView(fresh);
      setPhase('idle');
    } catch (e) {
      if (!alive.current) return;
      addLog(e.message, 'error');
      setPhase('broken');
    }
  }

  async function run(action, data) {
    if (busy.current) return;
    busy.current = true;
    skip.current = false;
    setPhase('waiting');
    try {
      const result = await request(action, data);
      if (alive.current) await play(result);
    } catch (e) {
      if (!alive.current) return;
      addLog(e.message, 'error');
      setFight(null);
      await sync();
    } finally {
      busy.current = false;
    }
  }

  // 무료 한도를 아끼려고 버튼을 눌렀을 때만 만듭니다.
  async function loadReport() {
    const { id } = report;
    setReport({ id, loading: true });
    try {
      const result = await request('ai_report', { type: 'battle', id });
      if (!alive.current) return;
      addLog(`${result.source === 'gemini' ? 'AI 전투 리포트' : '전투 요약 (AI 연결 실패)'}: ${result.text}`, 'report');
      setReport((now) => (now?.id === id ? null : now));
    } catch (e) {
      if (!alive.current) return;
      addLog(e.message, 'error');
      setReport((now) => (now?.id === id ? { id, loading: false } : now));
    }
  }

  async function play(result) {
    setPhase('playing');
    const { enemy, player, summary } = result;
    setReport(null);
    if (enemy) {
      setFight({ enemy, playerHp: player.startHp, playerMax: player.maxHp, enemyHp: enemy.startHp });
      await wait(400);
    }

    for (const event of result.events) {
      if (!alive.current) return;
      if (event.target) {
        const key = event.target === 'player' ? 'playerHp' : 'enemyHp';
        addLog(event.text, event.target === 'player' ? 'hurt' : 'attack');
        setFight((now) => (now ? { ...now, [key]: event.targetHp } : now));
        await wait(event.type === 'SKILL' ? 900 : 650);
      } else {
        addLog(event.text, { WARN: 'warn', HEAL: 'attack' }[event.type]);
        await wait(400);
      }
    }
    if (!alive.current) return;

    if (summary?.result === 'WIN') addLog('승리했습니다!', 'strong');
    if (summary?.result === 'LOSE') addLog('패배했습니다. 마을 사람들이 업고 돌아왔습니다.', 'strong');
    const gains = [
      summary?.goldDelta ? `골드 +${summary.goldDelta}` : '',
      summary?.potionDelta ? `물약 +${summary.potionDelta}` : '',
      summary?.expDelta ? `경험치 +${summary.expDelta}` : '',
    ].filter(Boolean);
    if (gains.length) addLog(gains.join(' · '), 'gain');
    if (result.levelUp) {
      const up = result.levelUp;
      addLog(`레벨 업! Lv.${up.level} · 최대 HP +${up.maxHp} · 공격력 +${up.atk} · 능력치 포인트 +${up.statPoints}`, 'quest');
    }
    result.completedQuests.forEach((quest) => addLog(`[퀘스트 완료] ${quest.title} · +${quest.rewardGold}G`, 'quest'));

    await wait(500);
    if (!alive.current) return;
    setFight(null);
    if (enemy && result.logId) setReport({ id: result.logId, loading: false });
    setView(result);
    setPhase('idle');
  }

  const { nextState: state, currentQuest: quest, encounter } = view;
  const hp = fight ? fight.playerHp : state.hp;
  const maxHp = fight ? fight.playerMax : state.maxHp;
  const enemy = fight?.enemy ?? encounter;

  return (
    <section className="game">
      <header>
        <div className="line">
          <h1>{state.nickname} <span>Lv.{state.level}</span></h1>
          <button type="button" className="small" onClick={onLogout}>로그아웃</button>
        </div>
        <Bar label="HP" value={hp} max={maxHp} type="hp" />
        <Bar label="기력" value={state.stamina} max={state.maxStamina} type="stamina" />
        <div className="line">
          <Bar label="경험치" value={state.exp} max={state.expToNext} type="exp" />
          <button
            type="button"
            className={state.statPoints ? 'small hot' : 'small'}
            disabled={phase !== 'idle'}
            onClick={() => setShowStats(true)}
          >
            {state.statPoints ? `능력치 +${state.statPoints}` : '능력치'}
          </button>
        </div>
        <div className="line note"><span>{state.day}일차 · {state.location}</span><span>골드 {state.gold} · 물약 {state.potions}</span></div>
        <div className="line note"><span>공격 {state.atk} · 방어 {state.def}</span><span>{state.weapon}, {state.armor}</span></div>
      </header>

      <p className="quest">퀘스트: {quest.title} ({quest.progress}/{quest.goal}) · +{quest.rewardGold}G</p>

      {enemy && (
        <div className={enemy.elite ? 'enemy elite' : 'enemy'}>
          <Bar label={`${enemy.name} Lv.${enemy.level}`} value={fight ? fight.enemyHp : enemy.maxHp} max={enemy.maxHp} type="hp" />
        </div>
      )}

      <div className="log" ref={logRef} role="log" aria-label="진행 기록" tabIndex={0}>
        {log.map((line) => <p key={line.id} className={line.type}>{line.text}</p>)}
        {report && phase !== 'playing' && (
          <button type="button" className="report-button" disabled={report.loading} onClick={loadReport}>
            {report.loading ? 'AI가 전투를 돌아보는 중…' : 'AI 전투 리포트 보기'}
          </button>
        )}
        {phase === 'waiting' && <p className="note">진행 중…</p>}
      </div>

      {!online && <p className="offline" role="status">인터넷 연결이 끊겼습니다. 연결되면 이어서 할 수 있습니다.</p>}

      <footer>
        {phase === 'playing' && <button type="button" onClick={skipPlay}>스킵</button>}
        {phase === 'broken' && <button type="button" onClick={sync}>상태 다시 불러오기</button>}
        {(phase === 'idle' || phase === 'waiting') && view.nextActions.map((action) => (
          <button
            key={action.id}
            type="button"
            className={action.id === suggested(view) ? 'hot' : ''}
            disabled={phase === 'waiting' || !online || !action.enabled}
            onClick={() => run(action.id)}
          >
            {action.label}
            <small>{action.enabled ? action.hint : action.reason}</small>
          </button>
        ))}
      </footer>

      {showStats && (
        <StatPanel
          state={state}
          onClose={() => setShowStats(false)}
          onConfirm={(stats) => {
            setShowStats(false);
            run('stat_up', { stats });
          }}
        />
      )}
    </section>
  );
}

// 지금 누르면 좋은 버튼 (기획서 3.1)
function suggested({ scene, nextState: state, nextActions }) {
  const can = (id) => nextActions.some((action) => action.id === id && action.enabled);
  if (scene === 'town') return state.stamina < 10 || state.hp < 2 ? 'sleep' : '';
  if (state.hp < state.maxHp * 0.35 && can('potion')) return 'potion';
  if (scene === 'encounter') return can('battle') ? '' : 'flee';
  if (can('explore')) return '';
  return can('rest') ? 'rest' : 'town';
}

function StatPanel({ state, onClose, onConfirm }) {
  const [points, setPoints] = useState({ atk: 0, def: 0, maxHp: 0 });
  const used = points.atk + points.def + points.maxHp;
  const left = state.statPoints - used;
  const change = (key, amount) => setPoints((now) => ({ ...now, [key]: now[key] + amount }));

  return (
    <div className="panel" role="dialog" aria-modal="true" aria-label="능력치">
      <h2>능력치</h2>
      <p>{state.statPoints ? `남은 포인트 ${left}` : '레벨이 오르면 3포인트를 받습니다.'}</p>
      {STATS.map(({ key, name, perPoint }) => (
        <div className="stat" key={key}>
          <span>
            {name} {state[key]}{points[key] > 0 && ` → ${state[key] + points[key] * perPoint}`}
            <small>1포인트당 +{perPoint}</small>
          </span>
          <button type="button" aria-label={`${name} 내리기`} disabled={!points[key]} onClick={() => change(key, -1)}>−</button>
          <b>{points[key]}</b>
          <button type="button" aria-label={`${name} 올리기`} disabled={left < 1} onClick={() => change(key, 1)}>+</button>
        </div>
      ))}
      <button type="button" className="hot" disabled={!used} onClick={() => onConfirm(points)}>이대로 올리기</button>
      <button type="button" onClick={onClose}>돌아가기</button>
      <p className="note">올린 능력치는 되돌릴 수 없습니다.</p>
    </div>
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
