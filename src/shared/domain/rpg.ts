import type { Category, Task, TaskPriority } from '@shared/types';
import { toLocalDateKey } from './calendar';

export const XP_PER_LEVEL = 200;
export const XP_PER_SKILL_LEVEL = 100;

export const XP_BY_PRIORITY: Record<TaskPriority, number> = {
  LOW: 15,
  MEDIUM: 20,
  HIGH: 30,
  URGENT: 40,
};

export interface DefaultSkillSeed {
  name: string;
  color: string;
}

export const DEFAULT_RPG_SKILLS: DefaultSkillSeed[] = [
  { name: 'Programming', color: '#5A7E5E' },
  { name: 'Japanese', color: '#C49A6C' },
  { name: 'Digital Art', color: '#86A789' },
  { name: '3D Modeling', color: '#7D6B5D' },
  { name: 'Health', color: '#668F6B' },
];

export interface SkillProgress {
  id: string;
  name: string;
  color: string;
  xp: number;
  level: number;
  xpInLevel: number;
  xpForNext: number;
  progressPercent: number;
  completedCount: number;
  totalCount: number;
}

export interface RpgProfile {
  totalXp: number;
  dailyXpEarned: number;
  level: number;
  rankTitle: string;
  xpInCurrentLevel: number;
  xpForNextLevel: number;
  levelProgressPercent: number;
  completedQuestsCount: number;
  skills: SkillProgress[];
}

export function getTaskXpReward(priority: TaskPriority): number {
  return XP_BY_PRIORITY[priority] ?? 20;
}

export function getRankTitleForLevel(level: number): string {
  if (level >= 30) return 'Legend';
  if (level >= 20) return 'Guild Master';
  if (level >= 15) return 'Pathfinder';
  if (level >= 10) return 'Adventurer';
  if (level >= 6) return 'Explorer';
  if (level >= 3) return 'Apprentice';
  return 'Novice';
}

export function calculateRpgProfile(
  tasks: Task[],
  categories: Category[],
  localToday: string,
): RpgProfile {
  let totalXp = 0;
  let dailyXpEarned = 0;
  let completedQuestsCount = 0;

  const skillStats = new Map<
    string,
    { xp: number; completedCount: number; totalCount: number }
  >();

  for (const cat of categories) {
    skillStats.set(cat.id, { xp: 0, completedCount: 0, totalCount: 0 });
  }

  for (const task of tasks) {
    if (task.status === 'CANCELLED') continue;

    if (task.categoryId && skillStats.has(task.categoryId)) {
      const entry = skillStats.get(task.categoryId)!;
      entry.totalCount += 1;
    }

    if (task.status === 'DONE') {
      const reward = getTaskXpReward(task.priority);
      totalXp += reward;
      completedQuestsCount += 1;

      const completedDay = task.completedAt
        ? toLocalDateKey(task.completedAt)
        : toLocalDateKey(task.updatedAt);
      if (completedDay === localToday) {
        dailyXpEarned += reward;
      }

      if (task.categoryId && skillStats.has(task.categoryId)) {
        const entry = skillStats.get(task.categoryId)!;
        entry.xp += reward;
        entry.completedCount += 1;
      }
    }
  }

  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpInCurrentLevel = totalXp % XP_PER_LEVEL;
  const levelProgressPercent = Math.round(
    (xpInCurrentLevel / XP_PER_LEVEL) * 100,
  );

  const skills: SkillProgress[] = categories
    .map((cat) => {
      const stat = skillStats.get(cat.id) ?? {
        xp: 0,
        completedCount: 0,
        totalCount: 0,
      };
      const skillLevel = Math.floor(stat.xp / XP_PER_SKILL_LEVEL) + 1;
      const xpInLevel = stat.xp % XP_PER_SKILL_LEVEL;
      const progressPercent = Math.round(
        (xpInLevel / XP_PER_SKILL_LEVEL) * 100,
      );
      return {
        id: cat.id,
        name: cat.name,
        color: cat.color ?? '#86A789',
        xp: stat.xp,
        level: skillLevel,
        xpInLevel,
        xpForNext: XP_PER_SKILL_LEVEL,
        progressPercent,
        completedCount: stat.completedCount,
        totalCount: stat.totalCount,
      };
    })
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));

  return {
    totalXp,
    dailyXpEarned,
    level,
    rankTitle: getRankTitleForLevel(level),
    xpInCurrentLevel,
    xpForNextLevel: XP_PER_LEVEL,
    levelProgressPercent,
    completedQuestsCount,
    skills,
  };
}
