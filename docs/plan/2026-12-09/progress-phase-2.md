# Progress Report — Phase 2: Task Management, Milestones, Categories & Task Context

> **Ngày hoàn thành**: 2026-12-09  
> **Plan tham chiếu**: [phase-2-task-management.md](./phase-2-task-management.md)  
> **Trạng thái**: Hoàn thành toàn bộ triển khai & kiểm thử tự động (Unit + SQLite Integration + Playwright Electron E2E)

---

## 1. Quy tắc nghiệp vụ đã chốt & triển khai

- **Task gắn Project & Task độc lập**: Hỗ trợ đầy đủ cả task gắn với Project lẫn task cá nhân độc lập (`project_id = NULL`). Theo PDD MVP, task độc lập không gắn milestone hoặc resource.
- **Công thức tiến độ (Progress)**: `DONE / (tổng task có status != 'CANCELLED') × 100` (làm tròn nguyên). Nếu không có task hợp lệ → hiển thị `0% • Chưa có task`. Khi đạt `100%`, trạng thái Project **không** tự động đổi sang `COMPLETED`.
- **Bộ lọc thời gian theo ngày địa phương (`YYYY-MM-DD`)**:
  - `TODAY`: `due_date === localToday` và chưa `DONE`/`CANCELLED`.
  - `OVERDUE`: `due_date < localToday` và chưa `DONE`/`CANCELLED` (task không có deadline không bao giờ bị tính overdue).
  - `UPCOMING`: `due_date > localToday` và chưa `DONE`/`CANCELLED`.
  - `COMPLETED`: `status === 'DONE'`.
- **`completed_at` tự động**: Đặt ISO 8601 UTC khi chuyển sang `DONE`, giữ nguyên nếu đã `DONE`, xóa về `NULL` khi mở lại task.
- **Ràng buộc toàn vẹn & `DATA-001`**:
  - `milestone` và `task_resources` bắt buộc cùng `project_id` với task.
  - Xóa `milestone` / `category` → `ON DELETE SET NULL` trên `tasks` (không xóa task).
  - Xóa `project` / `task` → cascade sạch trong DB, tuyệt đối không xóa file/folder gốc trên đĩa.

---

## 2. Những hạng mục đã thực hiện

### 2.1 Shared Domain, Schemas & Contracts (`src/shared/` — không import Node/Electron)
- [src/shared/types/domain.ts](../../../src/shared/types/domain.ts): thêm `Task`, `TaskDetail`, `Milestone`, `Category`, `ProgressSummary`, `TASK_STATUSES`, `TASK_PRIORITIES`, `MILESTONE_STATUSES`, `TASK_VIEWS`, và bổ sung `progress?: ProgressSummary` cho `Project`.
- [src/shared/domain/progress.ts](../../../src/shared/domain/progress.ts) & [src/shared/domain/taskRules.ts](../../../src/shared/domain/taskRules.ts): hàm thuần dùng chung (`calculateProgress`, `calculateProgressFromCounts`, `getLocalTodayIso`, `isTaskToday`, `isTaskOverdue`, `isTaskUpcoming`, `matchesTaskView`, `resolveCompletedAt`).
- [src/shared/schemas/task.schema.ts](../../../src/shared/schemas/task.schema.ts), [milestone.schema.ts](../../../src/shared/schemas/milestone.schema.ts), [category.schema.ts](../../../src/shared/schemas/category.schema.ts), [common.ts](../../../src/shared/schemas/common.ts).
- [src/shared/contracts/ipc.ts](../../../src/shared/contracts/ipc.ts): bổ sung 15 kênh IPC (`tasks:*`, `milestones:*`, `categories:*`, `resources:attachToTask`, `resources:detachFromTask`) và mở rộng `ProjectHubApi`.

### 2.2 Database Migration `002` & Backend Services (`src/main/`, `src/preload/`)
- [src/main/database/migrations/002_tasks_milestones_categories.sql](../../../src/main/database/migrations/002_tasks_milestones_categories.sql): tạo 4 bảng `milestones`, `categories`, `tasks`, `task_resources` dùng `UUID` + `deleted_at`, unique index không phân biệt hoa/thường cho `categories`, cùng đủ 5 indexes theo PDD mục 9.
- Cập nhật [project.repository.ts](../../../src/main/repositories/project.repository.ts) tính `progress` cho mọi project.
- Thêm [category.repository.ts](../../../src/main/repositories/category.repository.ts), [milestone.repository.ts](../../../src/main/repositories/milestone.repository.ts), [task.repository.ts](../../../src/main/repositories/task.repository.ts).
- Thêm [category.service.ts](../../../src/main/services/category.service.ts), [milestone.service.ts](../../../src/main/services/milestone.service.ts), [task.service.ts](../../../src/main/services/task.service.ts) (validate quan hệ cùng `project_id` và quản lý `task_resources` trong transaction).
- Đăng ký đầy đủ IPC handlers (`tasks.ipc.ts`, `milestones.ipc.ts`, `categories.ipc.ts`, cập nhật `resources.ipc.ts`) qua `registerSecureHandler` và expose typed API qua `src/preload/api/*` + `src/renderer/lib/dataClient.ts`.

### 2.3 Giao diện React + Tailwind (`src/renderer/`)
- Mở rộng [StatusBadge.tsx](../../../src/renderer/components/ui/StatusBadge.tsx) thêm `TaskStatusBadge`, `TaskPriorityBadge`, `MilestoneStatusBadge` (icon + text) và `ProgressBar`.
- **Tasks & Task Context**:
  - [TaskListPanel.tsx](../../../src/renderer/features/tasks/TaskListPanel.tsx): tab lọc nhanh `Tất cả / Hôm nay / Sắp tới / Quá hạn / Hoàn thành` có bộ đếm, lọc theo dự án / việc cá nhân / milestone / danh mục / trạng thái / độ ưu tiên, tick hoàn thành nhanh.
  - [TaskFormModal.tsx](../../../src/renderer/features/tasks/TaskFormModal.tsx): tạo/sửa task, chọn milestone theo dự án, gắn sẵn nhiều resource làm Task Context.
  - [TaskDetailModal.tsx](../../../src/renderer/features/tasks/TaskDetailModal.tsx): xem chi tiết task, gắn/gỡ và **Mở / Explorer** trực tiếp các resource trong Task Context.
  - [CategoryManagerModal.tsx](../../../src/renderer/features/tasks/CategoryManagerModal.tsx): CRUD danh mục kèm màu và đếm số task đang dùng.
- **Milestones & Project Progress**:
  - [MilestoneListPanel.tsx](../../../src/renderer/features/milestones/MilestoneListPanel.tsx) & [MilestoneFormModal.tsx](../../../src/renderer/features/milestones/MilestoneFormModal.tsx).
  - Cập nhật [Sidebar.tsx](../../../src/renderer/components/layout/Sidebar.tsx) (mục **Công việc (Tasks)**), [ProjectListView.tsx](../../../src/renderer/features/projects/ProjectListView.tsx) (thanh Progress), [ProjectDetailView.tsx](../../../src/renderer/features/projects/ProjectDetailView.tsx) (Progress trên Header + thêm tab **Công việc** và **Milestones**), và [App.tsx](../../../src/renderer/app/App.tsx).

---

## 3. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** |
| Unit Tests (Security + Validation + Progress + Date Filters + `completed_at`) | `npm run test:unit` | **PASS** (15/15 tests trên 2 files) |
| Integration Tests (SQLite thật: Phase 1 + Phase 2 migration `001→002`, ràng buộc cùng project, `SET NULL`, progress, non-destructive cascade) | `npm run test:integration` | **PASS** (4/4 suites trên 2 files) |
| E2E Tests (Playwright Electron thật: `project-resource.e2e.mjs` + `tasks-workflow.e2e.mjs`) | `npm run test:e2e` | **PASS** (2/2 suites, mock OS shell bằng `PROJECT_HUB_E2E_MOCK_OS=1`) |

---

## 4. Bước tiếp theo (Phase 3)
- Lập plan cho **Phase 3 — Dashboard & Calendar** (Dashboard summary cards + Today/Overdue/Recent Projects/Quick Access, Calendar month view gộp deadline task + milestone + `schedules`, và `notes` cho dự án).
