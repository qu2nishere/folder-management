# Progress Report — Phase 3: Dashboard, Calendar, Schedules & Project Notes

> **Ngày hoàn thành**: 2026-12-09  
> **Plan tham chiếu**: [phase-3-dashboard-calendar-notes.md](./phase-3-dashboard-calendar-notes.md)  
> **Trạng thái**: Hoàn thành toàn bộ triển khai & kiểm thử tự động (Unit + SQLite Integration + 3/3 Playwright Electron E2E suites)

---

## 1. Quy tắc & kiến trúc đã chốt & triển khai

- **Màn hình mặc định**: Chuyển sang **Dashboard** theo đúng bố cục PDD mục 6 (`Dashboard / Projects / Tasks / Resources / Calendar` + Pinned Projects).
- **Đồng nhất dữ liệu (Single Source of Truth)**:
  - `DashboardService.getSummary()` tổng hợp trực tiếp từ các repository gốc (`projects`, `tasks`, `milestones`, `resources`, `schedules`) — mọi cập nhật từ bất kỳ màn hình nào đều phản ánh ngay trên Dashboard.
  - Calendar Month View tổng hợp trực tiếp `tasks.due_date`, `milestones.due_date` và `schedules` — **không** tạo bản sao Schedule cho mỗi Task.
- **Múi giờ & Ràng buộc lịch**:
  - `schedules.start_at` / `end_at` lưu chuẩn **ISO 8601 UTC**, hiển thị theo **múi giờ địa phương**, ràng buộc cả Zod lẫn SQLite `CHECK(end_at > start_at)`.
  - Xóa `project` cascade sạch `notes` và `schedules` gắn project, nhưng giữ nguyên lịch cá nhân độc lập (`project_id IS NULL`) và tuyệt đối không xóa file thật trên ổ đĩa (`DATA-001`).

---

## 2. Những hạng mục đã thực hiện

### 2.1 Shared Types, Calendar Domain Helpers, Schemas & IPC Contracts (`src/shared/`)
- [src/shared/types/domain.ts](../../../src/shared/types/domain.ts): thêm `Note`, `Schedule`, `UpcomingDeadlineItem`, `DashboardSummary`, `CalendarEvent`, `CalendarEventKind`.
- [src/shared/domain/calendar.ts](../../../src/shared/domain/calendar.ts): `buildMonthGrid()` (lưới Thứ 2 → Chủ nhật), `addDaysIso()`, `toLocalDateKey()`, `formatLocalTimeRange()`, `aggregateCalendarEvents()`.
- [src/shared/schemas/note.schema.ts](../../../src/shared/schemas/note.schema.ts), [schedule.schema.ts](../../../src/shared/schemas/schedule.schema.ts), [dashboard.schema.ts](../../../src/shared/schemas/dashboard.schema.ts), và mở rộng `milestoneListFilterSchema` hỗ trợ `projectId` tùy chọn.
- [src/shared/contracts/ipc.ts](../../../src/shared/contracts/ipc.ts): thêm 9 kênh IPC (`notes:*`, `schedules:*`, `dashboard:getSummary`) và mở rộng `ProjectHubApi`.

### 2.2 Migration `003`, Repositories, Services, IPC & Preload (`src/main/`, `src/preload/`)
- [src/main/database/migrations/003_notes_schedules.sql](../../../src/main/database/migrations/003_notes_schedules.sql): bảng `notes` và `schedules` dùng `UUID` + `deleted_at` (`DEC-008`), indexes `idx_notes_project_id`, `idx_schedules_start_at`, `idx_schedules_project_id`.
- Repositories: [note.repository.ts](../../../src/main/repositories/note.repository.ts), [schedule.repository.ts](../../../src/main/repositories/schedule.repository.ts), mở rộng `MilestoneRepository.listAll()`.
- Services: [note.service.ts](../../../src/main/services/note.service.ts), [schedule.service.ts](../../../src/main/services/schedule.service.ts), [dashboard.service.ts](../../../src/main/services/dashboard.service.ts).
- IPC & Preload: `notes.ipc.ts`, `schedules.ipc.ts`, `dashboard.ipc.ts`, `src/preload/api/notes.ts`, `schedules.ts`, `dashboard.ts`, và cập nhật [dataClient.ts](../../../src/renderer/lib/dataClient.ts).

### 2.3 Giao diện React + Tailwind (`src/renderer/`)
- **Project Notes**: [NoteListPanel.tsx](../../../src/renderer/features/notes/NoteListPanel.tsx) & [NoteEditorModal.tsx](../../../src/renderer/features/notes/NoteEditorModal.tsx) gắn vào tab thứ 5 (**Ghi chú**) của [ProjectDetailView.tsx](../../../src/renderer/features/projects/ProjectDetailView.tsx).
- **Calendar & Personal Schedules**: [CalendarView.tsx](../../../src/renderer/features/calendar/CalendarView.tsx) & [ScheduleFormModal.tsx](../../../src/renderer/features/calendar/ScheduleFormModal.tsx) (Month view `T2 → CN`, lọc theo nguồn Task/Milestone/Lịch cá nhân, thêm lịch theo ngày, click sự kiện mở đúng nguồn).
- **Dashboard & Điều hướng chéo**: [DashboardView.tsx](../../../src/renderer/features/dashboard/DashboardView.tsx), [Sidebar.tsx](../../../src/renderer/components/layout/Sidebar.tsx) và [App.tsx](../../../src/renderer/app/App.tsx) (4 KPI cards bấm nhảy thẳng sang Projects/Tasks đã lọc, dự án gần đây kèm progress, Quick Access mở tài nguyên 1 click, task hôm nay/quá hạn tick xong ngay trên Dashboard, hạn sắp tới & lịch 14 ngày).

---

## 3. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** |
| Unit Tests (Security, Validation, Task Domain, Calendar & Notes) | `npm run test:unit` | **PASS** (**20/20** tests trên 3 files) |
| Integration Tests (SQLite thật: Phase 1 + Phase 2 + Phase 3 migration `001→002→003`, Dashboard consistency, cascade) | `npm run test:integration` | **PASS** (**6/6** suites trên 3 files) |
| E2E Tests (Playwright Electron thật: `dashboard-calendar-notes.e2e.mjs`, `project-resource.e2e.mjs`, `tasks-workflow.e2e.mjs`) | `npm run test:e2e` | **PASS** (**3/3** suites, không regression) |

---

## 4. Bước tiếp theo (Phase 4 — MVP Release)
- Lập plan cho **Phase 4 — MVP Release**: Settings screen (theme, thư mục dữ liệu, backup/restore SQLite an toàn bằng SQLite backup API + rollback khi restore lỗi), kiểm thử backup/restore integration, và cấu hình `electron-builder` đóng gói Windows installer.
