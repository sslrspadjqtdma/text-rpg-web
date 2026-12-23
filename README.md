# 텍스트 RPG

React(Vite) + Vercel + Google Apps Script + Google Sheets 프로젝트

## 실행

Node.js 20.19 이상 또는 22.12 이상이 필요합니다.

    npm install
    npm run dev

## 환경 변수

`.env.example`을 복사해 `.env.local`을 만들고 값을 채웁니다.
Vercel에서는 프로젝트 설정의 Environment Variables에 같은 이름으로 넣은 뒤 다시 배포합니다.

- `VITE_API_URL`: Apps Script 웹앱 주소
- `VITE_GOOGLE_CLIENT_ID`: Google 로그인 Client ID

`VITE_`로 시작하는 값은 공개됩니다. Gemini API 키는 Apps Script의 스크립트 속성에만 저장합니다.
