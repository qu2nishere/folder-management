import type {
  Project,
  QuickAccessItem,
  Resource,
  Task,
} from '../types/domain';

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

function scoreMatch(
  queryNorm: string,
  primary: string,
  secondary: string,
  pinnedBoost: number,
): number {
  if (!queryNorm) {
    return 10 + pinnedBoost;
  }

  const pNorm = normalizeSearchText(primary);
  const sNorm = normalizeSearchText(secondary);

  if (pNorm === queryNorm) return 100 + pinnedBoost;
  if (pNorm.startsWith(queryNorm)) return 80 + pinnedBoost;
  if (pNorm.includes(queryNorm)) return 60 + pinnedBoost;
  if (sNorm.includes(queryNorm)) return 35 + pinnedBoost;
  return 0;
}

export function searchQuickAccess(params: {
  query: string;
  projects: ReadonlyArray<Project>;
  resources: ReadonlyArray<Resource>;
  tasks: ReadonlyArray<Task>;
  limit?: number;
}): QuickAccessItem[] {
  const { query, projects, resources, tasks, limit = 18 } = params;
  const queryNorm = normalizeSearchText(query);

  const projectNames = new Map<string, string>();
  for (const p of projects) {
    projectNames.set(p.id, p.name);
  }

  const items: QuickAccessItem[] = [];

  for (const project of projects) {
    if (project.status === 'ARCHIVED') continue;
    const score = scoreMatch(
      queryNorm,
      project.name,
      `${project.description ?? ''} ${project.rootPath ?? ''}`,
      project.isPinned ? 15 : 5,
    );
    if (score > 0) {
      items.push({
        kind: 'PROJECT',
        id: project.id,
        title: project.name,
        subtitle: project.rootPath ?? project.description ?? 'Dự án',
        projectId: project.id,
        isPinned: project.isPinned,
        score,
      });
    }
  }

  for (const resource of resources) {
    const projectName = projectNames.get(resource.projectId) ?? '';
    const score = scoreMatch(
      queryNorm,
      resource.name,
      `${resource.target} ${projectName} ${resource.description ?? ''}`,
      resource.isPinned ? 18 : 6,
    );
    if (score > 0) {
      items.push({
        kind: 'RESOURCE',
        id: resource.id,
        title: resource.name,
        subtitle: projectName ? `${projectName} • ${resource.target}` : resource.target,
        projectId: resource.projectId,
        isPinned: resource.isPinned,
        resourceType: resource.type,
        availability: resource.availability,
        score,
      });
    }
  }

  for (const task of tasks) {
    if (task.status === 'CANCELLED') continue;
    const projectName = task.projectId ? projectNames.get(task.projectId) ?? '' : 'Cá nhân';
    const score = scoreMatch(
      queryNorm,
      task.title,
      `${task.description ?? ''} ${projectName}`,
      task.status === 'DONE' ? 0 : 4,
    );
    if (score > 0) {
      items.push({
        kind: 'TASK',
        id: task.id,
        title: task.title,
        subtitle: task.dueDate ? `${projectName} • Hạn ${task.dueDate}` : projectName,
        projectId: task.projectId,
        taskStatus: task.status,
        score,
      });
    }
  }

  items.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title);
  });

  return items.slice(0, limit);
}
