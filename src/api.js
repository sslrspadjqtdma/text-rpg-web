const API_URL = import.meta.env.VITE_API_URL;

export const hasServer = Boolean(API_URL);

// 서버에 행동 1개를 보냅니다. 실패해도 자동으로 다시 보내지 않습니다. (기획서 6.1)
export async function callApi(action, data = {}) {
  if (!API_URL) throw new Error('서버 주소(VITE_API_URL)가 아직 없습니다.');

  const response = await fetch(API_URL, {
    method: 'POST',
    // application/json을 쓰면 Apps Script에서 CORS 오류가 납니다.
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...data, action }),
  });

  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('서버가 JSON이 아닌 응답을 보냈습니다. 배포 권한을 확인해 주세요.');
  }
}
