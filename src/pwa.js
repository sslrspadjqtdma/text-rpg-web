import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

// 새 버전이 배포되면 자동으로 받아 화면을 새로 엽니다.
registerSW({ immediate: true });

/* ---------- 설치 ---------- */

let installEvent = null;
const listeners = new Set();

function setInstallEvent(event) {
  installEvent = event;
  listeners.forEach((listener) => listener());
}

// 크롬이 "설치할 수 있음"을 알려 주는 신호. 화면이 뜨기 전에 올 수 있어 미리 받아 둡니다.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  setInstallEvent(event);
});
window.addEventListener('appinstalled', () => setInstallEvent(null));

export function useInstall() {
  const event = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => installEvent,
  );
  const install = async () => {
    setInstallEvent(null); // 한 신호는 한 번만 쓸 수 있음
    await event.prompt();
  };
  return event ? install : null;
}

// 아이폰은 설치 창을 띄울 수 없어 방법을 글로 안내합니다.
export function needsIosGuide() {
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalled = navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  return isIos && !isInstalled;
}

/* ---------- 인터넷 연결 ---------- */

export function useOnline() {
  return useSyncExternalStore(
    (listener) => {
      window.addEventListener('online', listener);
      window.addEventListener('offline', listener);
      return () => {
        window.removeEventListener('online', listener);
        window.removeEventListener('offline', listener);
      };
    },
    () => navigator.onLine,
  );
}
