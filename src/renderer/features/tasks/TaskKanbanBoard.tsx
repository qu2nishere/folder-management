import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Paperclip,
  Pencil,
  Trash2,
} from 'lucide-react';
import { TaskPriorityBadge } from '@renderer/components/ui/StatusBadge';
import { TASK_STATUS_LABELS } from '@renderer/lib/format';
import { isTaskOverdue } from '@shared/domain';
import {
  TASK_STATUSES,
  type Category,
  type Milestone,
  type Project,
  type Task,
  type TaskStatus,
} from '@shared/types';

interface TaskKanbanBoardProps {
  tasks: Task[];
  localToday: string;
  fixedProjectId?: string;
  showCancelled: boolean;
  projectMap: Map<string, Project>;
  milestoneMap: Map<string, Milestone>;
  categoryMap: Map<string, Category>;
  onChangeStatus: (task: Task, nextStatus: TaskStatus) => void;
  onOpenDetail: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

const COLUMN_DOT: Record<TaskStatus, string> = {
  TODO: 'bg-slate-400',
  IN_PROGRESS: 'bg-blue-500',
  BLOCKED: 'bg-amber-500',
  DONE: 'bg-emerald-500',
  CANCELLED: 'bg-slate-300 dark:bg-slate-600',
};

export function TaskKanbanBoard({
  tasks,
  localToday,
  fixedProjectId,
  showCancelled,
  projectMap,
  milestoneMap,
  categoryMap,
  onChangeStatus,
  onOpenDetail,
  onEditTask,
  onDeleteTask,
}: TaskKanbanBoardProps) {
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const columns: TaskStatus[] = showCancelled
    ? ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED']
    : ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE'];

  return (
    <div
      className={`grid grid-cols-1 gap-3 ${
        showCancelled ? 'xl:grid-cols-5 md:grid-cols-2' : 'xl:grid-cols-4 md:grid-cols-2'
      }`}
      data-testid="task-kanban-board"
    >
      {columns.map((columnStatus) => {
        const colTasks = tasks.filter((t) => t.status === columnStatus);
        const isOver = dragOverColumn === columnStatus;

        return (
          <section
            key={columnStatus}
            data-testid={`kanban-col-${columnStatus}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverColumn !== columnStatus) {
                setDragOverColumn(columnStatus);
              }
            }}
            onDragLeave={() => {
              if (dragOverColumn === columnStatus) {
                setDragOverColumn(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              const droppedId =
                e.dataTransfer.getData('text/plain') || draggingTaskId;
              setDragOverColumn(null);
              setDraggingTaskId(null);
              if (!droppedId) return;
              const task = tasks.find((t) => t.id === droppedId);
              if (task && task.status !== columnStatus) {
                onChangeStatus(task, columnStatus);
              }
            }}
            className={`flex min-h-[340px] flex-col rounded-2xl border bg-cozy-cream/65 p-3 transition-colors dark:bg-[#1E2622]/80 ${
              isOver
                ? 'border-cozy-sage ring-2 ring-cozy-sage/30'
                : 'border-cozy-sand/90 dark:border-slate-800'
            }`}
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLUMN_DOT[columnStatus]}`}
                />
                <h3 className="text-xs font-bold tracking-wider text-cozy-forest uppercase dark:text-cozy-cream">
                  {TASK_STATUS_LABELS[columnStatus]}
                </h3>
              </div>
              <span className="rounded-sm border border-cozy-sand/80 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {colTasks.length}
              </span>
            </header>

            <div className="flex-1 space-y-2.5">
              {colTasks.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-cozy-sand text-center text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Kéo thả công việc vào đây
                </div>
              ) : (
                colTasks.map((task) => {
                  const overdue = isTaskOverdue(task, localToday);
                  const project = task.projectId
                    ? projectMap.get(task.projectId)
                    : null;
                  const milestone = task.milestoneId
                    ? milestoneMap.get(task.milestoneId)
                    : null;
                  const category = task.categoryId
                    ? categoryMap.get(task.categoryId)
                    : null;

                  return (
                    <article
                      key={task.id}
                      draggable
                      data-testid={`kanban-card-${task.id}`}
                      onDragStart={(e) => {
                        setDraggingTaskId(task.id);
                        e.dataTransfer.setData('text/plain', task.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggingTaskId(null);
                        setDragOverColumn(null);
                      }}
                      className={`cursor-grab rounded-xl border bg-white p-3.5 shadow-2xs transition-all duration-150 hover:shadow-sm active:cursor-grabbing dark:bg-slate-900 ${
                        overdue
                          ? 'border-red-200/90 dark:border-red-900/70'
                          : 'border-cozy-sand/90 hover:border-cozy-sage/80 dark:border-slate-800 dark:hover:border-cozy-sage/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(task.id)}
                          className={`text-left text-xs font-semibold hover:text-blue-600 dark:hover:text-blue-400 ${
                            task.status === 'DONE' || task.status === 'CANCELLED'
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`Sửa ${task.title}`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task)}
                            aria-label={`Xóa ${task.title}`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <TaskPriorityBadge priority={task.priority} />
                        {overdue && (
                          <span className="inline-flex items-center gap-0.5 rounded-sm border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            <span>Quá hạn</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {!fixedProjectId &&
                          (project ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {project.name}
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                              Cá nhân
                            </span>
                          ))}

                        {milestone && (
                          <span className="rounded-md border border-cozy-gold/35 bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800 dark:border-cozy-gold/30 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                            {milestone.name}
                          </span>
                        )}

                        {category && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: category.color ?? '#2563eb' }}
                            />
                            {category.name}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-cozy-sand/60 pt-2.5 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                overdue ? 'font-semibold text-red-600 dark:text-red-400' : ''
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                          )}
                          {(task.resourceCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-blue-600 dark:text-cozy-sage">
                              <Paperclip className="h-3 w-3" />
                              {task.resourceCount}
                            </span>
                          )}
                        </div>

                        <select
                          aria-label={`Chuyển trạng thái ${task.title}`}
                          value={task.status}
                          onChange={(e) =>
                            onChangeStatus(task, e.target.value as TaskStatus)
                          }
                          className="rounded-lg border border-cozy-sand/90 bg-cozy-cream/70 px-2 py-0.5 text-[11px] font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-800 dark:text-cozy-cream"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {TASK_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
