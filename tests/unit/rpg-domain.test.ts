import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RPG_SKILLS,
  XP_PER_LEVEL,
  calculateRpgProfile,
  getRankTitleForLevel,
  getTaskXpReward,
} from '@shared/domain';
import type { Category, Task } from '@shared/types';

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: 'task-1',
    projectId: null,
    milestoneId: null,
    categoryId: null,
    title: 'Sample Quest',
    description: null,
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    completedAt: null,
    createdAt: '2026-12-09T02:00:00.000Z',
    updatedAt: '2026-12-09T02:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('Cozy RPG Progression Domain', () => {
  it('assigns expected XP rewards by task priority', () => {
    expect(getTaskXpReward('LOW')).toBe(15);
    expect(getTaskXpReward('MEDIUM')).toBe(20);
    expect(getTaskXpReward('HIGH')).toBe(30);
    expect(getTaskXpReward('URGENT')).toBe(40);
  });

  it('computes level, rank, daily XP, and skill tree progress from real tasks', () => {
    const categories: Category[] = [
      {
        id: 'cat-prog',
        name: 'Programming',
        color: '#5A7E5E',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        deletedAt: null,
      },
      {
        id: 'cat-jp',
        name: 'Japanese',
        color: '#C49A6C',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        deletedAt: null,
      },
    ];

    const tasks: Task[] = [
      // Done today -> +30 XP (Programming)
      makeTask({
        id: 't1',
        categoryId: 'cat-prog',
        priority: 'HIGH',
        status: 'DONE',
        completedAt: '2026-12-09T04:00:00.000Z',
      }),
      // Done earlier day -> +40 XP (Programming), not in today's daily XP
      makeTask({
        id: 't2',
        categoryId: 'cat-prog',
        priority: 'URGENT',
        status: 'DONE',
        completedAt: '2026-12-08T04:00:00.000Z',
      }),
      // Done today -> +20 XP (Japanese)
      makeTask({
        id: 't3',
        categoryId: 'cat-jp',
        priority: 'MEDIUM',
        status: 'DONE',
        completedAt: '2026-12-09T05:00:00.000Z',
      }),
      // Open task -> no XP yet
      makeTask({
        id: 't4',
        categoryId: 'cat-prog',
        priority: 'HIGH',
        status: 'TODO',
      }),
      // Cancelled task -> ignored
      makeTask({
        id: 't5',
        categoryId: 'cat-prog',
        priority: 'URGENT',
        status: 'CANCELLED',
      }),
    ];

    const profile = calculateRpgProfile(tasks, categories, '2026-12-09');
    expect(profile.totalXp).toBe(90);
    expect(profile.dailyXpEarned).toBe(50);
    expect(profile.level).toBe(1);
    expect(profile.rankTitle).toBe('Novice');
    expect(profile.xpInCurrentLevel).toBe(90);
    expect(profile.xpForNextLevel).toBe(XP_PER_LEVEL);
    expect(profile.completedQuestsCount).toBe(3);

    expect(profile.skills[0].name).toBe('Programming');
    expect(profile.skills[0].xp).toBe(70);
    expect(profile.skills[0].completedCount).toBe(2);
    expect(profile.skills[0].totalCount).toBe(3);

    expect(profile.skills[1].name).toBe('Japanese');
    expect(profile.skills[1].xp).toBe(20);
  });

  it('scales rank titles across levels and exposes 5 default RPG skills', () => {
    expect(getRankTitleForLevel(1)).toBe('Novice');
    expect(getRankTitleForLevel(4)).toBe('Apprentice');
    expect(getRankTitleForLevel(7)).toBe('Explorer');
    expect(getRankTitleForLevel(12)).toBe('Adventurer');
    expect(getRankTitleForLevel(22)).toBe('Guild Master');
    expect(getRankTitleForLevel(35)).toBe('Legend');
    expect(DEFAULT_RPG_SKILLS.map((s) => s.name)).toEqual([
      'Programming',
      'Japanese',
      'Digital Art',
      '3D Modeling',
      'Health',
    ]);
  });
});
