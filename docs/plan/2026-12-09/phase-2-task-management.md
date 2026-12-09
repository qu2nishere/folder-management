# Plan 02 — Phase 2: Task Management, Milestones, Categories & Task Context

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress-phase-2.md](./progress-phase-2.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 5.2, 5.3, 8, 9, 10, 13, 14, 15) | [DECISIONS.md](../../DECISIONS.md) | [Phase 0–1 Progress](./progress.md)  
> **Nhánh Git dự kiến**:
> - `feat/phase2-tasks-db-contracts` (Bước 1–2)
> - `feat/phase2-tasks-milestones-categories-backend` (Bước 3–4)
> - `feat/phase2-tasks-ui-and-context` (Bước 5–6)
> - `test/phase2-tasks-verification` (Bước 7 — hoặc gộp atomic commit theo từng nhánh chức năng)

---

## 1. Mục tiêu

Hoàn thiện hệ thống quản lý công việc cốt lõi của MVP (**Phase 2**) và nối liền với **Projects** & **Resources** đã làm ở Phase 0–1:

> **Tạo & quản lý Tasks (gắn Project hoặc Task độc lập cá nhân), Milestones, Categories → Lọc chính xác Today / Upcoming / Overdue / Completed → Gắn nhiều Resource làm Task Context để mở thẳng tài nguyên từ task → Tính tiến độ (`progress`) chính xác cho từng Project và Milestone.**

### Ngoài phạm vi của Plan này
- Kanban board (thuộc Phase 5).
- Dashboard summary, Calendar month view, Schedules, Notes (thuộc Phase 3).
- Subtask, recurring task, time tracking, tag nhiều-nhiều (đang là câu hỏi mở hậu MVP ở `DECISIONS.md`).
- Task độc lập gắn resource ngoài project (mặc định PDD MVP: chưa hỗ trợ; chỉ bật nếu người dùng đổi quyết định ở Mục 2).

---

## 2. Xác nhận phạm vi trước khi triển khai

Các quy tắc mặc định theo PDD v0.1 (sẽ giữ nguyên trừ khi bạn muốn điều chỉnh):
- [ ] **Task độc lập & Resource**: Task không thuộc project (`project_id = NULL`) được hỗ trợ để quản lý việc cá nhân, nhưng **chưa** gắn `milestone` hoặc `resource` ở MVP.
- [ ] **Tính tiến độ (Progress)**: `DONE / (tổng task có status != 'CANCELLED') × 100` (làm tròn nguyên). Nếu không có task hợp lệ → hiển thị `0%` kèm nhãn `"Chưa có task"`. Không tự chuyển Project sang `COMPLETED` khi progress đạt `100%`.
- [ ] **Preset Categories ban đầu**: Có thể seed sẵn 4–5 category mẫu tùy chọn (hoặc để trống + cho người dùng tự tạo nhanh ngay trong form Task / mục quản lý Category).

---

## 3. Thiết kế dữ liệu — Migration `002_tasks_milestones_categories.sql`

Tạo file [src/main/database/migrations/002_tasks_milestones_categories.sql](../../../src/main/database/migrations/002_tasks_milestones_categories.sql) tuân thủ `DATA-002` và `DEC-008` (khóa chính `UUID` `TEXT`, `created_at`/`updated_at` ISO 8601 UTC, `deleted_at` nullable, `PRAGMA foreign_keys = ON`):

### 3.1 Bảng `milestones`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `project_id` | `TEXT NOT NULL` | `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE` |
| `name` | `TEXT NOT NULL` | `CHECK(length(trim(name)) > 0)` |
| `description` | `TEXT` | Nullable |
| `status` | `TEXT NOT NULL` | `CHECK(status IN ('PLANNED','IN_PROGRESS','COMPLETED'))`, mặc định `'PLANNED'` |
| `due_date` | `TEXT` | `YYYY-MM-DD`, nullable |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

### 3.2 Bảng `categories`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `name` | `TEXT NOT NULL` | `CHECK(length(trim(name)) > 0)` + unique không phân biệt hoa thường (`UNIQUE INDEX ON categories(LOWER(name)) WHERE deleted_at IS NULL`) |
| `color` | `TEXT` | Nullable (hex color) |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

### 3.3 Bảng `tasks`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `project_id` | `TEXT` | Nullable (`FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`) |
| `milestone_id` | `TEXT` | Nullable (`FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL`) |
| `category_id` | `TEXT` | Nullable (`FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL`) |
| `title` | `TEXT NOT NULL` | `CHECK(length(trim(title)) > 0)` |
| `description` | `TEXT` | Nullable |
| `status` | `TEXT NOT NULL` | `CHECK(status IN ('TODO','IN_PROGRESS','BLOCKED','DONE','CANCELLED'))`, mặc định `'TODO'` |
| `priority` | `TEXT NOT NULL` | `CHECK(priority IN ('LOW','MEDIUM','HIGH','URGENT'))`, mặc định `'MEDIUM'` |
| `due_date` | `TEXT` | `YYYY-MM-DD` (ngày địa phương không có giờ), nullable |
| `completed_at` | `TEXT` | ISO 8601 UTC, tự đặt khi `DONE`, xóa về `NULL` khi rời `DONE` |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

### 3.4 Bảng nối `task_resources` (Task Context)
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `task_id` | `TEXT NOT NULL` | `FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE` |
| `resource_id` | `TEXT NOT NULL` | `FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE` |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| *(Composite PK)* | `PRIMARY KEY (task_id, resource_id)` | Không trùng lặp cặp task-resource |

### 3.5 Indexes & Ràng buộc toàn vẹn
- Indexes theo PDD mục 9:
  - `idx_tasks_project_status ON tasks(project_id, status)`
  - `idx_tasks_due_status ON tasks(due_date, status)`
  - `idx_tasks_milestone_id ON tasks(milestone_id)`
  - `idx_milestones_project_id ON milestones(project_id)`
  - `idx_task_resources_resource_id ON task_resources(resource_id)`
- Kiểm tra quan hệ trong **service transaction** (và có thể bổ sung trigger nếu cần):
  1. Nếu `task.milestone_id != NULL`: `task.project_id` bắt buộc khác `NULL` và `milestone.project_id === task.project_id`.
  2. Khi gắn `task_resources(task_id, resource_id)`: `task.project_id` bắt buộc khác `NULL` và `resource.project_id === task.project_id`.
  3. Nếu cập nhật đổi `project_id` của task (hoặc gỡ khỏi project): kiểm tra hoặc tự động tách `milestone_id` và `task_resources` thuộc project cũ trong cùng 1 transaction (hoặc yêu cầu xác nhận rõ ràng).
  4. Xóa `milestone` / `category` → `ON DELETE SET NULL` trên `tasks` (không xóa task). Xóa `project` → cascade xóa `milestones`, `tasks`, `resources`, `task_resources` trong DB, **không bao giờ** xóa file thật trên đĩa (`DATA-001`).

---

## 4. Hợp đồng IPC (IPC Contract) cho Phase 2

Mọi kênh tiếp tục đi qua `registerSecureHandler` (xác thực sender + Zod validation + `ApiResult<T>`):

| Channel | Input chính | Mục đích |
|---|---|---|
| `tasks:list` | `{ view?: 'ALL'\|'TODAY'\|'UPCOMING'\|'OVERDUE'\|'COMPLETED', projectId?, standaloneOnly?, milestoneId?, categoryId?, status?, priority?, search?, sortBy?, sortOrder?, localToday? }` | Lấy danh sách task đã lọc (kèm đếm `resourceCount` / thông tin category & milestone) |
| `tasks:get` | `{ id }` | Lấy chi tiết task kèm danh sách `resources` đang gắn (Task Context) |
| `tasks:create` | `{ title, description?, projectId?, milestoneId?, categoryId?, status?, priority?, dueDate?, resourceIds? }` | Tạo task mới (có thể gắn sẵn resource hợp lệ trong cùng transaction) |
| `tasks:update` | `{ id, title?, description?, projectId?, milestoneId?, categoryId?, status?, priority?, dueDate? }` | Cập nhật task, tự quản lý `completed_at` |
| `tasks:delete` | `{ id }` | Xóa task (cascade `task_resources`, không xóa resource gốc) |
| `milestones:list` | `{ projectId }` | Lấy danh sách milestone của project kèm thống kê tiến độ (`doneTasks`, `totalValidTasks`, `progressPercent`) |
| `milestones:create` | `{ projectId, name, description?, status?, dueDate? }` | Tạo milestone trong project |
| `milestones:update` | `{ id, name?, description?, status?, dueDate? }` | Cập nhật milestone |
| `milestones:delete` | `{ id }` | Xóa milestone (`SET NULL` trên task liên quan) |
| `categories:list` | `{}` | Lấy toàn bộ category kèm số lượng task đang dùng |
| `categories:create` | `{ name, color? }` | Tạo category mới (báo lỗi `CONFLICT` nếu trùng tên) |
| `categories:update` | `{ id, name?, color? }` | Sửa tên/màu category |
| `categories:delete` | `{ id }` | Xóa category (`SET NULL` trên task liên quan) |
| `resources:attachToTask` | `{ taskId, resourceId }` | Gắn resource vào Task Context (kiểm tra cùng `project_id`) |
| `resources:detachFromTask` | `{ taskId, resourceId }` | Gỡ resource khỏi Task Context |

> **Cập nhật kèm cho `projects:list` & `projects:get`**: Bổ sung trường tính toán `progress` (`{ doneTasks, totalValidTasks, percent, hasTasks }`) trả về cùng `Project` để hiển thị thanh tiến độ chính xác trên Project Card và Project Detail Header!

---

## 5. Logic nghiệp vụ chuẩn cần tách thành hàm thuần (Pure Domain Helpers)

Đặt trong `src/shared/utils/` (hoặc `src/shared/domain/` — không import Node/Electron để cả main, renderer và unit test dùng chung 100%):

1. **`calculateProgress(tasks)`**:
   - Lọc các task có `status !== 'CANCELLED'` → `totalValidTasks`.
   - Đếm số task có `status === 'DONE'` → `doneTasks`.
   - Nếu `totalValidTasks === 0` → `{ doneTasks: 0, totalValidTasks: 0, percent: 0, hasTasks: false }`.
   - Ngược lại → `percent = Math.round((doneTasks / totalValidTasks) * 100)`, `hasTasks: true`.
2. **`getLocalTodayIso(now = new Date())`**:
   - Trả về `YYYY-MM-DD` theo múi giờ địa phương của máy người dùng (tránh lỗi lệch ngày do `toISOString()` trả UTC!).
3. **`classifyTaskDueBucket(task, localTodayIso)` / `matchesTaskView(task, view, localTodayIso)`**:
   - `TODAY`: `task.dueDate === localTodayIso` và `status` không thuộc `['DONE', 'CANCELLED']`.
   - `OVERDUE`: `task.dueDate !== null && task.dueDate < localTodayIso` và `status` không thuộc `['DONE', 'CANCELLED']`. (Task không có `dueDate` không bao giờ overdue).
   - `UPCOMING`: `task.dueDate !== null && task.dueDate > localTodayIso` và `status` không thuộc `['DONE', 'CANCELLED']`.
   - `COMPLETED`: `task.status === 'DONE'`.
4. **`resolveCompletedAt(previousStatus, nextStatus, previousCompletedAt, nowIso)`**:
   - Chuyển sang `DONE` (từ trạng thái khác): trả `nowIso`.
   - Đang `DONE` giữ nguyên `DONE`: giữ `previousCompletedAt ?? nowIso`.
   - Rời `DONE` sang trạng thái bất kỳ khác (`TODO`/`IN_PROGRESS`/`BLOCKED`/`CANCELLED`): trả `null`.

---

## 6. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Shared Types, Pure Domain Helpers, Zod Schemas & IPC Contracts
- Mở rộng `src/shared/types/domain.ts`: thêm `Task`, `TaskDetail`, `TaskStatus`, `TaskPriority`, `Milestone`, `MilestoneStatus`, `Category`, `ProgressSummary`, và cập nhật `Project` có `progress?: ProgressSummary`.
- Tạo `src/shared/domain/progress.ts` và `src/shared/domain/taskDateFilter.ts` chứa các hàm thuần ở Mục 5.
- Tạo `src/shared/schemas/task.schema.ts`, `milestone.schema.ts`, `category.schema.ts`, cập nhật `src/shared/schemas/index.ts`.
- Mở rộng `src/shared/contracts/ipc.ts` thêm 15 kênh mới và cập nhật interface `ProjectHubApi`.
- **Commit dự kiến**: `feat(shared): add task, milestone, category schemas, contracts, and progress helpers`

### Bước 2 — SQLite Migration `002` & Cập nhật Project Progress Query
- Tạo `src/main/database/migrations/002_tasks_milestones_categories.sql`.
- Cập nhật `ProjectRepository.list()` và `findById()` để tính và map trường `progress` (`doneTasks`, `totalValidTasks`, `percent`, `hasTasks`) trực tiếp từ bảng `tasks`.
- **Commit dự kiến**: `feat(db): add migration 002 for tasks, milestones, categories, and task_resources`

### Bước 3 — Repositories & Services cho Category, Milestone & Task
- Tạo `CategoryRepository` + `CategoryService` (kiểm tra trùng tên case-insensitive → `AppError('CONFLICT', ...)`).
- Tạo `MilestoneRepository` + `MilestoneService` (trả kèm `progress` của từng milestone).
- Tạo `TaskRepository` + `TaskService`:
  - Xử lý lọc `TODAY` / `UPCOMING` / `OVERDUE` / `COMPLETED` dựa trên `localToday` (mặc định tính theo giờ địa phương ở main process nếu client không truyền).
  - Xử lý `completed_at` tự động khi đổi trạng thái.
  - Validate quan hệ cùng `project_id` cho `milestone_id` và `task_resources` trong transaction.
  - Triển khai `attachResourceToTask` / `detachResourceFromTask`.
- **Commit dự kiến**: `feat(tasks): implement repositories and services for tasks, milestones, and categories`

### Bước 4 — IPC Handlers, Preload API & Renderer `dataClient`
- Tạo `src/main/ipc/tasks.ipc.ts`, `milestones.ipc.ts`, `categories.ipc.ts`, bổ sung `resources:attachToTask` & `resources:detachFromTask` vào `resources.ipc.ts`, đăng ký trong `src/main/ipc/index.ts` và `src/main/index.ts`.
- Bổ sung `src/preload/api/tasks.ts`, `milestones.ts`, `categories.ts`, cập nhật `src/preload/api/resources.ts` và `src/preload/index.ts`.
- Cập nhật `src/renderer/lib/dataClient.ts` để expose đầy đủ `tasks`, `milestones`, `categories` và `resources.attachToTask/detachFromTask`.
- **Commit dự kiến**: `feat(ipc): wire tasks, milestones, categories, and task-resource ipc and preload apis`

### Bước 5 — Giao diện Tasks, Categories & Task Context (`src/renderer/features/tasks/`)
- Cập nhật `Sidebar.tsx` thêm mục điều hướng **Công việc (Tasks)**.
- Xây dựng màn hình **Tasks List View** (`TasksView.tsx`):
  - Thanh tab lọc nhanh: **Tất cả**, **Hôm nay (Today)**, **Sắp tới (Upcoming)**, **Quá hạn (Overdue)**, **Hoàn thành (Completed)** kèm badge đếm số lượng.
  - Bộ lọc bổ sung: theo Project (bao gồm tùy chọn *"Việc cá nhân (Độc lập)"*), trạng thái, mức ưu tiên (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), Category.
  - Thao tác nhanh ngay trên dòng: tick hoàn thành (`DONE` ↔ `TODO`), đổi trạng thái, sửa, xóa, xem badge quá hạn (icon + text, không chỉ màu sắc), hiển thị số lượng Resource Context đang gắn.
- Xây dựng **TaskFormModal.tsx** (Tạo/Sửa Task):
  - Chọn Project (hoặc *Không thuộc dự án — Việc cá nhân*).
  - Khi đã chọn Project: tự tải danh sách Milestone & Resource của đúng Project đó để chọn Milestone và gắn nhiều Resource (Task Context). Khi chuyển sang Task độc lập, vô hiệu hóa & thông báo rõ chưa hỗ trợ Milestone/Resource ở MVP.
  - Chọn Priority, Status, Due Date (`YYYY-MM-DD`), Category (kèm nút tạo nhanh Category mới).
- Xây dựng **TaskDetailDrawer / Modal** (`TaskDetailPanel.tsx`):
  - Xem mô tả, thông tin deadline/completed_at, danh sách **Task Context (Resources)** cho phép **Mở (Open)** / **Reveal in Explorer** / **Gắn thêm** / **Gỡ liên kết** trực tiếp từ task!
- Xây dựng **CategoryManagerModal.tsx**: tạo, sửa tên/màu, xóa category (kèm thông báo task đang dùng sẽ không bị xóa).
- **Commit dự kiến**: `feat(tasks): build tasks list view, filters, form modal, task context, and category manager`

### Bước 6 — Tích hợp Milestones & Progress vào Project Detail (`src/renderer/features/milestones/` & `projects/`)
- Xây dựng `MilestoneListPanel.tsx` & `MilestoneFormModal.tsx` trong `src/renderer/features/milestones/`:
  - Tạo, sửa, xóa milestone (cảnh báo task thuộc milestone chỉ bị gỡ liên kết, không bị xóa).
  - Hiển thị thanh tiến độ riêng cho từng milestone (`doneTasks / totalValidTasks`, nhãn `"Chưa có task"` khi rỗng).
- Cập nhật `ProjectListView.tsx` và `ProjectDetailView.tsx`:
  - Hiển thị **Progress bar** trên Project Card và Project Detail Header (hiển thị `0% — Chưa có task` khi chưa có task hợp lệ; khi 100% vẫn giữ nguyên Project status do người dùng quản lý).
  - Bổ sung 2 tab mới trong Project Detail: **Tasks** (tái sử dụng danh sách task đã lọc sẵn theo `projectId`) và **Milestones** (bên cạnh **Tài nguyên** và **Tổng quan**).
- **Commit dự kiến**: `feat(milestones): add project milestones panel, tasks tab, and progress bars`

### Bước 7 — Kiểm thử Unit, Integration & Electron E2E
- **Unit tests (`tests/unit/task-domain.test.ts`)**:
  - `calculateProgress`: 0 task, chỉ có task `CANCELLED` (phải trả `0%` + `hasTasks: false`), hỗn hợp `DONE`/`TODO`/`CANCELLED`, 100% `DONE`.
  - `matchesTaskView` (`TODAY`, `UPCOMING`, `OVERDUE`, `COMPLETED`): task không `dueDate` không bao giờ overdue; task `DONE`/`CANCELLED` có `dueDate` quá khứ không bao giờ overdue; edge case ngày ranh giới múi giờ địa phương.
  - `resolveCompletedAt`: set khi `DONE`, clear khi mở lại.
  - Zod schema validation cho Task, Milestone, Category.
- **Integration tests (`tests/integration/tasks-milestones-sqlite.test.ts`)**:
  - Chạy migration `001` → `002` trên DB tạm.
  - Ràng buộc cùng project: từ chối gắn milestone của project B vào task của project A; từ chối gắn milestone/resource vào task độc lập; từ chối gắn resource của project B vào task của project A.
  - Xóa milestone / category → `tasks` giữ nguyên với `milestone_id = NULL` / `category_id = NULL`.
  - Xóa project → cascade sạch `tasks`, `milestones`, `task_resources`, `resources` trong DB, file gốc trên đĩa vẫn nguyên vẹn.
  - Trùng tên category (khác hoa/thường) bị từ chối với `CONFLICT`.
  - Kiểm tra `completed_at` và `Project.progress` / `Milestone.progress` cập nhật chính xác sau mỗi thao tác.
- **E2E tests (`tests/e2e/tasks-workflow.e2e.mjs`)**:
  - Khởi chạy Electron thật → tạo Project + Resource + Milestone + Category → tạo Task gắn Milestone + Resource (Task Context) + Task độc lập → lọc Today / Overdue / Completed → mở Resource ngay từ Task Context → đánh dấu `DONE` và kiểm tra thanh tiến độ Project & Milestone cập nhật đúng → restart app xác nhận dữ liệu giữ nguyên.
- Cập nhật `docs/PROGRESS.md` và tạo báo cáo tiến độ `docs/plan/2026-12-09/progress-phase-2.md` (hoặc theo ngày hoàn thành).
- **Commit dự kiến**: `test(phase2): add unit, integration, and e2e tests for tasks, milestones, and categories`

---

## 7. Tiêu chí hoàn thành (Definition of Done)

- [x] Migration `002_tasks_milestones_categories.sql` chạy sạch trên cả DB mới lẫn DB đã có dữ liệu từ Phase 0–1 (không mất dữ liệu cũ).
- [x] Tạo, sửa, đổi trạng thái, xóa được cả **Task gắn Project** và **Task độc lập**.
- [x] Quản lý đầy đủ **Milestones** theo project và **Categories** (tạo/sửa/xóa, chặn trùng tên).
- [x] Gắn/gỡ nhiều Resource vào Task (**Task Context**) và mở/reveal resource trực tiếp từ Task; chặn tuyệt đối gắn chéo project.
- [x] Bộ lọc **Today / Upcoming / Overdue / Completed** chính xác (task không deadline không bị tính overdue; task `DONE`/`CANCELLED` không tính today/overdue).
- [x] Thanh tiến độ của **Project** và **Milestone** tính chính xác theo `DONE / (tổng task != CANCELLED) × 100`, hiển thị nhãn `"Chưa có task"` khi không có task hợp lệ và không tự đổi trạng thái Project khi đạt 100%.
- [x] `completed_at` tự động cập nhật khi `DONE` và xóa khi mở lại task.
- [x] Xóa Milestone/Category chỉ `SET NULL` trên task; xóa Project/Task không bao giờ xóa file thật trên đĩa.
- [x] `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration` và `npm run test:e2e` đều pass 100%.
