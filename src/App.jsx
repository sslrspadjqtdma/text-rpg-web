import { useEffect, useState } from 'react';
import { callApi, hasServer } from './api.js';

export default function App() {
  // idle: 주소 없음, checking: 확인 중, done: 연결됨, error: 실패
  const [server, setServer] = useState({ status: hasServer ? 'checking' : 'idle', message: '' });

  useEffect(() => {
    if (!hasServer) return undefined;
    let active = true;

    callApi('ping')
      .then((result) => {
        if (!active) return;
        if (!result.ok) throw new Error(result.error.message);
        if (!result.sheetsReady) throw new Error('구글 시트 탭 4개를 찾지 못했습니다.');
        setServer({ status: 'done', message: `서버 시각 ${result.serverTime}` });
      })
      .catch((error) => {
        if (active) setServer({ status: 'error', message: error.message });
      });

    return () => {
      active = false;
    };
  }, []);

  const serverLabel = { idle: '12.24 예정', checking: '확인 중…', done: '완료', error: '실패' }[server.status];

  const steps = [
    { name: '화면 배포', done: true, label: '완료' },
    { name: '서버 연결', done: server.status === 'done', label: serverLabel },
    { name: '시트 읽기·쓰기', done: false, label: '12.28 예정' },
    { name: '구글 로그인', done: false, label: '12.29 예정' },
  ];

  return (
    <main>
      <h1>텍스트 RPG</h1>
      <p>산마을에서 시작하는 모험을 준비하고 있습니다.</p>
      <ul>
        {steps.map((step) => (
          <li key={step.name} className={step.done ? 'done' : ''}>
            <span>{step.name}</span>
            <span>{step.label}</span>
          </li>
        ))}
      </ul>
      <p role="status">{server.message}</p>
    </main>
  );
}
