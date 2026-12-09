export const PROJECT_STATUSES = [
  'PLANNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'ARCHIVED',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const RESOURCE_TYPES = [
  'FOLDER',
  'FILE',
  'WORKSPACE',
  'GIT_LOCAL',
  'URL',
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_AVAILABILITIES = [
  'UNKNOWN',
  'AVAILABLE',
  'MISSING',
  'INACCESSIBLE',
] as const;

export type ResourceAvailability = (typeof RESOURCE_AVAILABILITIES)[number];

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  rootPath: string | null;
  color: string | null;
  isPinned: boolean;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  resourceCount?: number;
}

export interface Resource {
  id: string;
  projectId: string;
  name: string;
  type: ResourceType;
  target: string;
  description: string | null;
  isPinned: boolean;
  availability: ResourceAvailability;
  lastCheckedAt: string | null;
  deviceId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
