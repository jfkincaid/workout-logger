/// <reference types="vite-plugin-pwa/preact" />
import { useRegisterSW } from 'virtual:pwa-register/preact';

export interface UpdatePrompt {
  updateReady: boolean;
  reload: () => void;
}

// Tells the app when a new version is ready. It never reloads by itself.
export function useUpdatePrompt(): UpdatePrompt {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  return {
    updateReady: needRefresh,
    reload: () => {
      void updateServiceWorker(true);
    },
  };
}
