import { hasServer } from './api.js';

const steps = [
  { name: '화면 배포', done: true, date: '12.23' },
  { name: '서버 연결', done: hasServer, date: '12.24' },
  { name: '시트 읽기·쓰기', done: false, date: '12.28' },
  { name: '구글 로그인', done: false, date: '12.29' },
];

export default function App() {
  return (
    <main>
      <h1>텍스트 RPG</h1>
      <p>산마을에서 시작하는 모험을 준비하고 있습니다.</p>
      <ul>
        {steps.map((step) => (
          <li key={step.name} className={step.done ? 'done' : ''}>
            <span>{step.name}</span>
            <span>{step.done ? '완료' : `${step.date} 예정`}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
