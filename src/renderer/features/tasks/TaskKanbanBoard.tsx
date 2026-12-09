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

const COLUMN_ACCENT: Record<TaskStatus, string> = {
  TODO: 'border-t-slate-400',
  IN_PROGRESS: 'border-t-blue-500',
  BLOCKED: 'border-t-amber-500',
  DONE: 'border-t-emerald-500',
  CANCELLED: 'border-t-slate-300',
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
            className={`flex min-h-[320px] flex-col rounded-xl border border-t-4 bg-slate-100/70 p-2.5 transition dark:bg-slate-900/70 ${
              COLUMN_ACCENT[columnStatus]
            } ${
              isOver
                ? 'border-blue-500 ring-2 ring-blue-500/30'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <header className="mb-2.5 flex items-center justify-between px-1">
              <h3 className="text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-200">
                {TASK_STATUS_LABELS[columnStatus]}
              </h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-2xs dark:bg-slate-800 dark:text-slate-300">
                {colTasks.length}
              </span>
            </header>

            <div className="flex-1 space-y-2">
              {colTasks.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300/80 text-center text-[11px] text-slate-400 dark:border-slate-700 dark:text-slate-500">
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
                      className={`cursor-grab rounded-xl border bg-white p-3 shadow-2xs transition active:cursor-grabbing dark:bg-slate-900 ${
                        overdue
                          ? 'border-red-200 dark:border-red-900/70'
                          : 'border-slate-200 hover:border-blue-300 dark:border-slate-800 dark:hover:border-blue-800'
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
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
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
                          <span className="rounded bg-violet-50 px-1.5 py-0.5 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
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

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                overdue ? 'font-medium text-red-600 dark:text-red-400' : ''
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                          )}
                          {(task.resourceCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400">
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
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
