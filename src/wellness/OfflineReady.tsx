import { useEffect, useState } from 'react';

export function OfflineReady() {
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    let active = true;
    const channel = new MessageChannel();
    channel.port1.onmessage = event => { if (active) setReady(event.data?.ready === true); };

    const update = () => {
      setOnline(navigator.onLine);
      const worker = navigator.serviceWorker.controller;
      if (worker) {
        const probe = new MessageChannel();
        probe.port1.onmessage = event => {
          if (active) setReady(event.data?.ready === true);
          probe.port1.close();
        };
        worker.postMessage({ type: 'PANICANCHOR_OFFLINE_STATUS' }, [probe.port2]);
      }
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    navigator.serviceWorker.addEventListener('controllerchange', update);
    navigator.serviceWorker.ready.then(registration => {
      if (active) registration.active?.postMessage({ type: 'PANICANCHOR_OFFLINE_STATUS' }, [channel.port2]);
    }).catch(() => {});
    return () => {
      active = false;
      channel.port1.close();
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      navigator.serviceWorker.removeEventListener('controllerchange', update);
    };
  }, []);

  return <p role="status" className="text-xs text-on-surface-variant">
    {ready ? (online ? 'Crisis Mode available offline on this device.' : 'Offline mode · Crisis Mode and device tools are available.')
      : 'Open the published app once online to prepare Offline Survival Mode.'}
  </p>;
}
