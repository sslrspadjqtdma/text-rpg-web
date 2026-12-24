import { useEffect, useState } from 'react';

const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function toBytes(base64) {
  const text = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}

async function turnOn(request) {
  // 아이폰은 버튼을 누른 직후에만 허락을 물을 수 있어 가장 먼저 실행합니다.
  if (await Notification.requestPermission() !== 'granted') {
    throw new Error('알림이 차단되어 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요.');
  }
  const { publicKey } = await request('push_key');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: toBytes(publicKey),
  });
  const { endpoint, keys } = subscription.toJSON();
  try {
    await request('push_on', { device: { endpoint, p256dh: keys.p256dh, auth: keys.auth } });
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
}

async function turnOff(request) {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await request('push_off', { endpoint: subscription.endpoint });
}

/** 아레나 결과와 주간 랭킹 알림을 켜고 끄는 버튼. 알림을 쓸 수 없는 곳에서는 보이지 않습니다. */
export default function NotifyButton({ request }) {
  const [on, setOn] = useState(null); // null: 아직 모름
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!canPush) return undefined;
    let alive = true;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (alive) setOn(Boolean(subscription) && Notification.permission === 'granted');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (on === null) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      await (on ? turnOff(request) : turnOn(request));
      setOn(!on);
    } catch (error) {
      window.alert(error.message || '알림 설정을 바꾸지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={on}>
      {busy ? '잠시만요…' : on ? '알림 끄기' : '알림 받기'}
    </button>
  );
}
