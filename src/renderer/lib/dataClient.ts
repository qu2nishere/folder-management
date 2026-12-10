import type { ApiError, ApiResult, ProjectHubApi } from '@shared/contracts';

export class ClientApiError extends Error {
  readonly code: ApiError['code'];

  constructor(error: ApiError) {
    super(error.message);
    this.name = 'ClientApiError';
    this.code = error.code;
  }
}

export function unwrapResult<T>(result: ApiResult<T>): T {
  if (!result.ok) {
    throw new ClientApiError(result.error);
  }
  return result.data;
}

/**
 * Transport-agnostic data client boundary (DEC-008).
 * Feature modules call `dataClient` instead of `window.api` directly,
 * allowing future Web/PWA/Mobile builds to swap Electron IPC for REST/BaaS.
 */
function resolveTransport(): ProjectHubApi {
  if (typeof window === 'undefined' || !window.api) {
    throw new ClientApiError({
      code: 'INTERNAL_ERROR',
      message: 'Preload API không khả dụng trong môi trường hiện tại',
    });
  }
  return window.api;
}

export const dataClient: ProjectHubApi = {
  projects: {
    list: (filter) => resolveTransport().projects.list(filter),
    get: (id) => resolveTransport().projects.get(id),
    create: (input) => resolveTransport().projects.create(input),
    update: (input) => resolveTransport().projects.update(input),
    archive: (id) => resolveTransport().projects.archive(id),
    delete: (id) => resolveTransport().projects.delete(id),
    openRootFolder: (id) => resolveTransport().projects.openRootFolder(id),
  },
  resources: {
    list: (filter) => resolveTransport().resources.list(filter),
    create: (input) => resolveTransport().resources.create(input),
    update: (input) => resolveTransport().resources.update(input),
    delete: (id) => resolveTransport().resources.delete(id),
    pick: (input) => resolveTransport().resources.pick(input),
    open: (id) => resolveTransport().resources.open(id),
    openBatch: (input) => resolveTransport().resources.openBatch(input),
    reveal: (id) => resolveTransport().resources.reveal(id),
    check: (input) => resolveTransport().resources.check(input),
    attachToTask: (input) => resolveTransport().resources.attachToTask(input),
    detachFromTask: (input) => resolveTransport().resources.detachFromTask(input),
    convertToRelative: (input) => resolveTransport().resources.convertToRelative(input),
  },
  tasks: {
    list: (filter) => resolveTransport().tasks.list(filter),
    get: (id) => resolveTransport().tasks.get(id),
    create: (input) => resolveTransport().tasks.create(input),
    update: (input) => resolveTransport().tasks.update(input),
    delete: (id) => resolveTransport().tasks.delete(id),
  },
  milestones: {
    list: (filter) => resolveTransport().milestones.list(filter),
    create: (input) => resolveTransport().milestones.create(input),
    update: (input) => resolveTransport().milestones.update(input),
    delete: (id) => resolveTransport().milestones.delete(id),
  },
  categories: {
    list: () => resolveTransport().categories.list(),
    create: (input) => resolveTransport().categories.create(input),
    update: (input) => resolveTransport().categories.update(input),
    delete: (id) => resolveTransport().categories.delete(id),
  },
  notes: {
    list: (filter) => resolveTransport().notes.list(filter),
    create: (input) => resolveTransport().notes.create(input),
    update: (input) => resolveTransport().notes.update(input),
    delete: (id) => resolveTransport().notes.delete(id),
  },
  schedules: {
    list: (filter) => resolveTransport().schedules.list(filter),
    create: (input) => resolveTransport().schedules.create(input),
    update: (input) => resolveTransport().schedules.update(input),
    delete: (id) => resolveTransport().schedules.delete(id),
  },
  dashboard: {
    getSummary: (input) => resolveTransport().dashboard.getSummary(input),
  },
  settings: {
    get: () => resolveTransport().settings.get(),
    update: (input) => resolveTransport().settings.update(input),
    openDataDir: () => resolveTransport().settings.openDataDir(),
  },
  backup: {
    export: (input) => resolveTransport().backup.export(input),
    import: (input) => resolveTransport().backup.import(input),
  },
  git: {
    getStatus: (input) => resolveTransport().git.getStatus(input),
  },
  dailyPlan: {
    get: (input) => resolveTransport().dailyPlan.get(input),
    addTask: (input) => resolveTransport().dailyPlan.addTask(input),
    updateItem: (input) => resolveTransport().dailyPlan.updateItem(input),
    reorder: (input) => resolveTransport().dailyPlan.reorder(input),
    removeItem: (id) => resolveTransport().dailyPlan.removeItem(id),
  },
  externalApps: {
    list: () => resolveTransport().externalApps.list(),
    create: (input) => resolveTransport().externalApps.create(input),
    delete: (id) => resolveTransport().externalApps.delete(id),
    pickExecutable: () => resolveTransport().externalApps.pickExecutable(),
    open: (input) => resolveTransport().externalApps.open(input),
  },
  app: {
    onQuickAccessOpen: (callback) => resolveTransport().app.onQuickAccessOpen(callback),
  },
};
