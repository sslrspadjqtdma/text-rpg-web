const API_URL = import.meta.env.VITE_API_URL;

// 서버에 행동 1개를 보냅니다. 실패해도 자동으로 다시 보내지 않습니다. (기획서 6.1)
export async function callApi(action, idToken, data = {}) {
  if (!API_URL) throw new Error('서버 주소(VITE_API_URL)가 없습니다.');

  let text;
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      // application/json을 쓰면 Apps Script에서 CORS 오류가 납니다.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...data, action, idToken }),
    });
    text = await response.text();
  } catch {
    throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');
  }

  let result;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error('서버가 JSON이 아닌 응답을 보냈습니다. 배포 권한을 확인해 주세요.');
  }

  if (!result.ok) {
    const error = new Error(result.error.message);
    error.code = result.error.code;
    throw error;
  }
  return result;
}
