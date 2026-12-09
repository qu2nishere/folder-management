# Plan 03 — Phase 3: Dashboard, Calendar, Schedules & Project Notes

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress-phase-3.md](./progress-phase-3.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 5.1, 5.2, 5.5, 6, 8, 9, 10, 12, 13, 14, 15) | [DECISIONS.md](../../DECISIONS.md) | [Phase 2 Progress](./progress-phase-2.md)  
> **Nhánh Git dự kiến**:
> - `feat/phase3-dashboard-calendar-notes` (chia atomic commits theo từng lớp: `shared`, `db`, `services`, `ipc`, `renderer/notes`, `renderer/calendar`, `renderer/dashboard`, `tests`, `docs`)

---

## 1. Mục tiêu

Hoàn thiện bức tranh tổng thể về công việc và thời gian cho người dùng (**Phase 3**), đảm bảo **dữ liệu đồng nhất tuyệt đối giữa Dashboard, Projects, Tasks, Resources và Calendar**:

> **Mở app thấy ngay Dashboard tổng quan (Active projects, Today, Overdue, Done, Quick Access tài nguyên ghim, Upcoming deadlines) → Click bất kỳ card/mục nào nhảy đúng màn hình đã lọc → Xem lịch tháng (Calendar) tổng hợp trực tiếp deadline Task, Milestone và Lịch cá nhân (Schedules) mà không nhân bản dữ liệu → Viết & lưu Ghi chú (Notes) ngay trong từng Project.**

### Ngoài phạm vi của Plan này
- Backup/Restore SQLite, Settings đầy đủ và đóng gói Windows installer (thuộc Phase 4).
- Nhắc việc OS notification / recurring schedule (câu hỏi mở hậu MVP).
- Kanban board, Command Palette Quick Access toàn cục, Workspace launcher (thuộc Phase 5).

---

## 2. Xác nhận nhanh phạm vi trước khi triển khai

Các mặc định bám sát PDD v0.1 (sẽ áp dụng nếu bạn không có điều chỉnh thêm):
- [ ] **Màn hình mặc định khi mở app**: Chuyển sang **Dashboard** (đúng bố cục PDD mục 6: `Dashboard / Projects / Tasks / Resources / Calendar`), giữ nút tạo nhanh trên Topbar.
- [ ] **Lịch tháng (Calendar)**: Tổng hợp 3 nguồn ngay trên 1 lưới tháng: (1) `tasks.due_date` (không tạo bản sao Schedule), (2) `milestones.due_date`, (3) `schedules` có giờ (`start_at`/`end_at` lưu UTC, hiển thị theo múi giờ địa phương).
- [ ] **Ghi chú (Notes)**: Trình soạn thảo văn bản thuần / markdown cơ bản gắn theo từng dự án trong tab **Ghi chú** của Project Detail (kèm lưu ý bảo mật PDD mục 12: không dùng để lưu mật khẩu/token).

---

## 3. Thiết kế dữ liệu — Migration `003_notes_schedules.sql`

Tạo [src/main/database/migrations/003_notes_schedules.sql](../../../src/main/database/migrations/003_notes_schedules.sql) tuân thủ `DATA-002` và `DEC-008` (`UUID` `TEXT PRIMARY KEY`, ISO 8601 UTC timestamps, `deleted_at`, `PRAGMA foreign_keys = ON`):

### 3.1 Bảng `notes`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `project_id` | `TEXT NOT NULL` | `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE` |
| `title` | `TEXT NOT NULL` | `CHECK(length(trim(title)) > 0)` |
| `content` | `TEXT NOT NULL` | Mặc định `''` |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

### 3.2 Bảng `schedules`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `project_id` | `TEXT` | Nullable (`FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`) |
| `title` | `TEXT NOT NULL` | `CHECK(length(trim(title)) > 0)` |
| `description` | `TEXT` | Nullable |
| `start_at` | `TEXT NOT NULL` | ISO 8601 UTC (có giờ) |
| `end_at` | `TEXT NOT NULL` | ISO 8601 UTC, `CHECK(end_at > start_at)` |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

### 3.3 Indexes
- `idx_notes_project_id ON notes(project_id)`
- `idx_schedules_start_at ON schedules(start_at)`
- `idx_schedules_project_id ON schedules(project_id)`

---

## 4. Hợp đồng IPC (IPC Contract) cho Phase 3

Giữ đúng tên kênh trong PDD mục 10, đi qua `registerSecureHandler` + Zod + `ApiResult<T>`:

| Channel | Input chính | Mục đích |
|---|---|---|
| `notes:list` | `{ projectId, search? }` | Lấy danh sách ghi chú của dự án (sắp xếp `updated_at DESC`) |
| `notes:create` | `{ projectId, title, content? }` | Tạo ghi chú mới trong dự án |
| `notes:update` | `{ id, title?, content? }` | Cập nhật tiêu đề / nội dung ghi chú |
| `notes:delete` | `{ id }` | Xóa ghi chú |
| `schedules:list` | `{ from?, to?, projectId? }` | Lấy lịch cá nhân giao nhau với khoảng thời gian `[from, to]` (ISO UTC) hoặc toàn bộ |
| `schedules:create` | `{ projectId?, title, description?, startAt, endAt }` | Tạo sự kiện lịch (validate `endAt > startAt`) |
| `schedules:update` | `{ id, projectId?, title?, description?, startAt?, endAt? }` | Cập nhật sự kiện lịch (validate `endAt > startAt`) |
| `schedules:delete` | `{ id }` | Xóa sự kiện lịch |
| `dashboard:getSummary` | `{ localToday?, upcomingDays? }` | Tổng hợp đồng nhất số liệu & danh sách hiển thị cho Dashboard |
| `milestones:list` *(mở rộng)* | `{ projectId? }` | Cho phép `projectId` tùy chọn để Calendar tải tất cả milestones có `dueDate` trong 1 lần gọi |

### Cấu trúc trả về của `dashboard:getSummary`
```ts
interface DashboardSummary {
  counts: {
    activeProjects: number;   // projects.status === 'IN_PROGRESS'
    todayTasks: number;       // tasks due_date === localToday && open
    overdueTasks: number;     // tasks due_date < localToday && open
    completedTasks: number;   // tasks status === 'DONE'
  };
  recentProjects: Project[];          // tối đa 6 dự án gần nhất (ưu tiên IN_PROGRESS / pinned) kèm progress
  todayTasks: Task[];                 // task hôm nay (open)
  overdueTasks: Task[];               // task quá hạn (open)
  upcomingDeadlines: UpcomingDeadlineItem[]; // gộp task + milestone trong N ngày tới (mặc định 14 ngày)
  upcomingSchedules: Schedule[];      // sự kiện cá nhân sắp diễn ra từ hiện tại đến N ngày tới
  quickAccessResources: Resource[];   // tài nguyên đã ghim (ưu tiên) + mới cập nhật gần đây (tối đa 8)
}
```

---

## 5. Pure Domain Helpers cho Calendar & Thời gian (`src/shared/domain/`)

Tạo `src/shared/domain/calendar.ts` (không import Node/Electron, kiểm thử được độc lập):
1. **`buildMonthGrid(year, monthIndex)`**:
   - Tạo ma trận 35 hoặc 42 ô ngày (`YYYY-MM-DD`, bắt đầu từ Thứ 2 hoặc Chủ nhật — chuẩn Việt Nam: **Thứ 2 → Chủ nhật**) kèm cờ `inCurrentMonth`, `isToday`.
2. **`toLocalDateKey(isoUtc)`**:
   - Chuyển timestamp UTC của `Schedule.startAt` sang khóa ngày địa phương `YYYY-MM-DD` để gắn đúng ô trên lịch tháng dù lệch múi giờ (`UTC+7`, v.v.).
3. **`formatLocalTimeRange(startAtIso, endAtIso)`**:
   - Định dạng giờ địa phương dễ đọc (vd `09:00 – 10:30`).
4. **`aggregateCalendarEvents({ tasks, milestones, schedules })`**:
   - Gom 3 nguồn thành danh sách `CalendarEvent` thống nhất theo từng ngày `YYYY-MM-DD` (`kind: 'TASK' | 'MILESTONE' | 'SCHEDULE'`) — đảm bảo **không bao giờ tạo bản sao Schedule cho mỗi Task**.

---

## 6. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Shared Types, Calendar Helpers, Schemas & IPC Contracts
- Mở rộng `src/shared/types/domain.ts`: thêm `Note`, `Schedule`, `UpcomingDeadlineItem`, `DashboardSummary`, `CalendarEvent`.
- Tạo `src/shared/domain/calendar.ts` (grid tháng Thứ 2→Chủ nhật, quy đổi múi giờ địa phương, gộp sự kiện).
- Tạo `src/shared/schemas/note.schema.ts`, `schedule.schema.ts`, `dashboard.schema.ts`; cho phép `projectId` optional trong `milestoneListFilterSchema`.
- Mở rộng `src/shared/contracts/ipc.ts` thêm 9 kênh IPC mới và cập nhật `ProjectHubApi`.
- **Commit dự kiến**: `feat(shared): add note, schedule, dashboard types, schemas, and calendar helpers`

### Bước 2 — Migration `003` & Repositories (`Note`, `Schedule`, `Milestone`)
- Tạo `src/main/database/migrations/003_notes_schedules.sql`.
- Tạo `src/main/repositories/note.repository.ts` và `schedule.repository.ts`.
- Mở rộng `MilestoneRepository` thêm `listAll()` (khi `projectId` không truyền vào) để phục vụ Calendar và Dashboard upcoming deadlines.
- **Commit dự kiến**: `feat(db): add migration 003 for notes and schedules with repositories`

### Bước 3 — Services (`NoteService`, `ScheduleService`, `DashboardService`) & IPC/Preload Wiring
- Tạo `NoteService` (kiểm tra `projectId` tồn tại khi tạo ghi chú).
- Tạo `ScheduleService` (kiểm tra `endAt > startAt` và `projectId` tồn tại nếu được chọn; truy vấn khoảng thời gian giao nhau `[from, to]`).
- Tạo `DashboardService`: tổng hợp `counts`, `recentProjects`, `todayTasks`, `overdueTasks`, `upcomingDeadlines`, `upcomingSchedules`, `quickAccessResources` từ đúng các repository gốc (đảm bảo đồng nhất 100%).
- Đăng ký `notes.ipc.ts`, `schedules.ipc.ts`, `dashboard.ipc.ts` trong `src/main/ipc/` & `src/main/index.ts`; cập nhật `src/preload/api/*` và `src/renderer/lib/dataClient.ts`.
- **Commit dự kiến**: `feat(main): implement note, schedule, and dashboard services with ipc and preload`

### Bước 4 — Project Notes UI (`src/renderer/features/notes/`)
- Xây dựng `NoteListPanel.tsx` & `NoteEditorModal.tsx` (tạo, xem, sửa, xóa ghi chú; tìm kiếm nhanh theo tiêu đề/nội dung; ghi chú bảo mật nhỏ không lưu mật khẩu/token).
- Tích hợp tab **Ghi chú (Notes)** vào `ProjectDetailView.tsx` (hoàn thiện trọn bộ 5 tab Project Detail theo PDD mục 5.2: **Tổng quan**, **Công việc**, **Milestones**, **Tài nguyên**, **Ghi chú**).
- **Commit dự kiến**: `feat(notes): build project notes panel and integrate into project detail`

### Bước 5 — Calendar Month View & Schedule UI (`src/renderer/features/calendar/`)
- Xây dựng `ScheduleFormModal.tsx`: tạo/sửa sự kiện cá nhân (tiêu đề, mô tả, project tùy chọn, ngày + giờ bắt đầu/kết thúc theo giờ địa phương → chuyển sang ISO UTC khi lưu, validate `endAt > startAt`).
- Xây dựng `CalendarView.tsx`:
  - Thanh điều hướng tháng (`Tháng trước / Hôm nay / Tháng sau`), bộ lọc ẩn/hiện theo nguồn (`Task`, `Milestone`, `Lịch cá nhân`), nút `+ Thêm lịch`.
  - Lưới lịch tháng (`T2 → CN`), mỗi ô ngày hiển thị badge sự kiện phân biệt rõ bằng **icon + text + màu** (không phụ thuộc màu duy nhất), bấm `+` hoặc ngày để xem chi tiết ngày / tạo lịch nhanh.
  - Click sự kiện:
    - **Task** → mở `TaskDetailModal` (xem Task Context, mở resource, sửa task).
    - **Milestone** → mở Project Detail tại tab Milestones.
    - **Schedule** → mở `ScheduleFormModal` để sửa hoặc xóa.
- **Commit dự kiến**: `feat(calendar): build month calendar view and personal schedule management`

### Bước 6 — Dashboard UI & Điều hướng đồng nhất (`src/renderer/features/dashboard/` & `App.tsx`)
- Xây dựng `DashboardView.tsx` bám sát bố cục PDD mục 6:
  - **Hàng 4 KPI cards clickable**:
    - Dự án đang hoạt động → nhảy sang `Projects` lọc `IN_PROGRESS`
    - Task hôm nay → nhảy sang `Tasks` tab `TODAY`
    - Task quá hạn → nhảy sang `Tasks` tab `OVERDUE`
    - Task hoàn thành → nhảy sang `Tasks` tab `COMPLETED`
  - **Cột trái**: *Dự án đang thực hiện / gần đây* (kèm ProgressBar, click mở Project Detail) + *Quick Access* (tài nguyên đã ghim/gần đây, bấm **Mở** trực tiếp 1 click).
  - **Cột phải**: *Công việc hôm nay & quá hạn* (cho phép tick `DONE` trực tiếp và tự làm mới toàn bộ số liệu Dashboard!) + *Hạn sắp tới & Lịch ngắn hạn* (click mở chi tiết nguồn hoặc nhảy sang Calendar).
- Cập nhật `Sidebar.tsx` theo đủ 5 mục điều hướng chính (`Dashboard`, `Projects`, `Tasks`, `Resources`, `Calendar`) + Pinned projects + Theme toggle; đặt `Dashboard` là màn hình mặc định và hỗ trợ điều hướng có truyền sẵn bộ lọc ban đầu (`initialTaskView`, `initialProjectStatus`, `initialProjectTab`).
- **Commit dự kiến**: `feat(dashboard): build dashboard summary view and cross-screen filtered navigation`

### Bước 7 — Kiểm thử Unit, Integration, E2E & Cập nhật Progress
- **Unit tests (`tests/unit/calendar-and-notes.test.ts`)**:
  - `buildMonthGrid` (đủ tuần, đánh dấu ngày trong tháng & hôm nay).
  - `toLocalDateKey` / `aggregateCalendarEvents` (chuyển đổi UTC → ngày địa phương đúng ở ranh giới ngày, không nhân bản task thành schedule).
  - Zod schemas cho `Note` và `Schedule` (chặn `endAt <= startAt`, tiêu đề rỗng).
- **Integration tests (`tests/integration/dashboard-calendar-notes-sqlite.test.ts`)**:
  - Chạy migration `001 → 002 → 003` trên DB tạm.
  - Notes CRUD + cascade xóa khi xóa Project.
  - Schedules CRUD (gắn project và cá nhân độc lập), chặn `endAt <= startAt`, lọc theo khoảng thời gian, cascade khi xóa Project.
  - `DashboardService.getSummary()`: kiểm tra tính đồng nhất tuyệt đối giữa số liệu Dashboard khi thêm/hoàn thành/hủy task, ghim resource, thêm schedule.
- **E2E tests (`tests/e2e/dashboard-calendar-notes.e2e.mjs`) + rà soát 2 bộ E2E cũ**:
  - Cập nhật nhẹ `project-resource.e2e.mjs` & `tasks-workflow.e2e.mjs` để điều hướng từ màn hình mặc định Dashboard sang Projects (xác minh không vỡ bất kỳ luồng cũ nào).
  - Thêm `tasks + notes + calendar + dashboard` E2E: tạo Project → tạo Note trong Project → tạo Task hôm nay & Milestone & Schedule → mở Calendar kiểm tra đủ 3 loại sự kiện hiển thị đúng ngày → mở Dashboard kiểm tra KPI cards khớp số liệu, click card nhảy đúng bộ lọc, tick hoàn thành task ngay trên Dashboard và thấy số liệu cập nhật tức thì + tồn tại sau restart!
- Cập nhật `docs/PROGRESS.md` và tạo `docs/plan/2026-12-09/progress-phase-3.md`.
- **Commit dự kiến**: `test(phase3): add unit, integration, and e2e tests for dashboard, calendar, and notes`

---

## 7. Tiêu chí hoàn thành (Definition of Done)

- [x] Migration `003_notes_schedules.sql` chạy mượt trên cả DB mới lẫn DB có sẵn dữ liệu Phase 0–2.
- [x] Tạo, sửa, tìm kiếm, xóa Ghi chú (Notes) trong tab Ghi chú của Project Detail; xóa Project cascade sạch notes.
- [x] Tạo, sửa, xóa Lịch cá nhân (Schedules) có giờ (`start_at`/`end_at` lưu UTC, hiển thị giờ địa phương, chặn `end_at <= start_at`).
- [x] Calendar Month View hiển thị chính xác cả Task deadline, Milestone deadline và Schedule cá nhân mà không tạo bản sao Schedule cho mỗi Task; click mở đúng nguồn.
- [x] Dashboard hiển thị đúng 4 KPI cards (Active projects, Today, Overdue, Completed), dự án gần đây kèm progress, Quick Access tài nguyên mở được 1 click, task hôm nay/quá hạn tick xong được ngay và đồng bộ số liệu lập tức.
- [x] Click các KPI card trên Dashboard điều hướng đúng đến màn hình Projects/Tasks với bộ lọc tương ứng đã được áp dụng.
- [x] `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration` và toàn bộ 3 bộ `npm run test:e2e` đều pass 100%.
