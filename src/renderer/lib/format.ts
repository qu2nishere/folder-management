import type {
  MilestoneStatus,
  ProjectStatus,
  ResourceAvailability,
  ResourceType,
  TaskPriority,
  TaskStatus,
  TaskView,
} from '@shared/types';

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNED: 'Dự kiến',
  IN_PROGRESS: 'Đang thực hiện',
  ON_HOLD: 'Tạm dừng',
  COMPLETED: 'Hoàn thành',
  ARCHIVED: 'Đã lưu trữ',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'Cần làm',
  IN_PROGRESS: 'Đang làm',
  BLOCKED: 'Bị chặn',
  DONE: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
};

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  PLANNED: 'Dự kiến',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
};

export const TASK_VIEW_LABELS: Record<TaskView, string> = {
  ALL: 'Tất cả',
  TODAY: 'Hôm nay',
  UPCOMING: 'Sắp tới',
  OVERDUE: 'Quá hạn',
  COMPLETED: 'Hoàn thành',
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  FOLDER: 'Thư mục',
  FILE: 'Tệp tin',
  WORKSPACE: 'Workspace',
  GIT_LOCAL: 'Git Local',
  URL: 'Liên kết URL',
};

export const RESOURCE_AVAILABILITY_LABELS: Record<ResourceAvailability, string> = {
  AVAILABLE: 'Sẵn sàng',
  MISSING: 'Không tìm thấy',
  INACCESSIBLE: 'Không truy cập được',
  UNKNOWN: 'Chưa kiểm tra',
};

export function extractBaseName(targetPath: string): string {
  const cleaned = targetPath.trim().replace(/[\\/]+$/, '');
  if (!cleaned) return '';
  const idx = Math.max(cleaned.lastIndexOf('/'), cleaned.lastIndexOf('\\'));
  return idx >= 0 ? cleaned.slice(idx + 1) : cleaned;
}

export function formatLocalDateTime(isoUtc: string | null): string {
  if (!isoUtc) return '—';
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
