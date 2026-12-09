import type {
  MilestoneRepository,
  ProjectRepository,
  ResourceRepository,
  ScheduleRepository,
  TaskRepository,
} from '@main/repositories';
import { addDaysIso, getLocalTodayIso } from '@shared/domain';
import {
  dashboardSummaryInputSchema,
  type DashboardSummaryInput,
} from '@shared/schemas';
import type { DashboardSummary, UpcomingDeadlineItem } from '@shared/types';

export class DashboardService {
  constructor(
    private readonly projectRepo: ProjectRepository,
    private readonly taskRepo: TaskRepository,
    private readonly milestoneRepo: MilestoneRepository,
    private readonly resourceRepo: ResourceRepository,
    private readonly scheduleRepo: ScheduleRepository,
  ) {}

  getSummary(rawInput?: DashboardSummaryInput): DashboardSummary {
    const input = dashboardSummaryInputSchema.parse(rawInput);
    const localToday = input.localToday ?? getLocalTodayIso();
    const upcomingLimitDate = addDaysIso(localToday, input.upcomingDays);

    const activeProjectsList = this.projectRepo.list({
      includeArchived: false,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    });

    const activeProjectsCount = activeProjectsList.filter(
      (p) => p.status === 'IN_PROGRESS',
    ).length;

    const recentProjects = [...activeProjectsList]
      .sort((a, b) => {
        const aInProgress = a.status === 'IN_PROGRESS' ? 1 : 0;
        const bInProgress = b.status === 'IN_PROGRESS' ? 1 : 0;
        if (aInProgress !== bInProgress) return bInProgress - aInProgress;
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .slice(0, 6);

    const todayTasks = this.taskRepo.list({ view: 'TODAY' }, localToday);
    const overdueTasks = this.taskRepo.list({ view: 'OVERDUE' }, localToday);
    const completedTasks = this.taskRepo.list({ view: 'COMPLETED' }, localToday);
    const upcomingTasks = this.taskRepo.list({ view: 'UPCOMING' }, localToday);

    const milestones = this.milestoneRepo.listAll();
    const upcomingDeadlines: UpcomingDeadlineItem[] = [];

    for (const task of [...todayTasks, ...upcomingTasks]) {
      if (
        task.dueDate &&
        task.dueDate >= localToday &&
        task.dueDate <= upcomingLimitDate
      ) {
        upcomingDeadlines.push({
          kind: 'TASK',
          id: task.id,
          title: task.title,
          dueDate: task.dueDate,
          projectId: task.projectId,
          status: task.status,
          priority: task.priority,
        });
      }
    }

    for (const milestone of milestones) {
      if (
        milestone.status !== 'COMPLETED' &&
        milestone.dueDate &&
        milestone.dueDate >= localToday &&
        milestone.dueDate <= upcomingLimitDate
      ) {
        upcomingDeadlines.push({
          kind: 'MILESTONE',
          id: milestone.id,
          title: milestone.name,
          dueDate: milestone.dueDate,
          projectId: milestone.projectId,
          status: milestone.status,
        });
      }
    }

    upcomingDeadlines.sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return a.kind === 'MILESTONE' && b.kind === 'TASK' ? -1 : 1;
    });

    const [y, m, d] = localToday.split('-').map(Number);
    const rangeStart = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
    const rangeEnd = new Date(
      y,
      m - 1,
      d + input.upcomingDays,
      23,
      59,
      59,
      999,
    ).toISOString();

    const upcomingSchedules = this.scheduleRepo
      .list({ from: rangeStart, to: rangeEnd })
      .slice(0, 8);

    const quickAccessResources = this.resourceRepo.list({}).slice(0, 8);

    return {
      counts: {
        activeProjects: activeProjectsCount,
        todayTasks: todayTasks.length,
        overdueTasks: overdueTasks.length,
        completedTasks: completedTasks.length,
      },
      recentProjects,
      todayTasks,
      overdueTasks,
      upcomingDeadlines: upcomingDeadlines.slice(0, 10),
      upcomingSchedules,
      quickAccessResources,
    };
  }
}
