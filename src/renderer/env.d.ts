/// <reference types="vite/client" />
import type { ProjectHubApi } from '@shared/contracts';

declare global {
  interface Window {
    api: ProjectHubApi;
  }
}

export {};
