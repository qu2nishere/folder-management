# Progress Report — Phase 5: Productivity (Kanban, Quick Access, Global Shortcut & Workspace Launcher)

> **Ngày hoàn thành**: 2026-12-09  
> **Plan tham chiếu**: [phase-5-productivity-kanban-quick-access-workspace.md](./phase-5-productivity-kanban-quick-access-workspace.md)  
> **Trạng thái**: Hoàn thành toàn bộ triển khai & kiểm thử tự động (Unit + SQLite Integration + 5/5 Playwright Electron E2E suites)

---

## 1. Những hạng mục đã thực hiện

### 1.1 Migration `005` & Project Workspace Launcher chịu lỗi độc lập
- [src/main/database/migrations/005_workspace_selection.sql](../../../src/main/database/migrations/005_workspace_selection.sql): bổ sung cột `in_workspace` (`0`/`1`, mặc định `1`) vào `resources` để ghi nhớ lựa chọn nhóm tài nguyên của từng dự án.
- [ResourceRepository](../../../src/main/repositories/resource.repository.ts) & [ResourceService.openBatch()](../../../src/main/services/resource.service.ts):
  - Giới hạn tối đa 15 tài nguyên/lần (`MAX_WORKSPACE_BATCH_OPEN` trong `@shared/constants`), kiểm tra mọi tài nguyên thuộc đúng `projectId`.
  - Mở độc lập từng mục qua đúng luồng kiểm tra bảo mật & kiểm tra đường dẫn của `open()`; **lỗi ở 1 tài nguyên (vd `MISSING`) tuyệt đối không ngăn các tài nguyên còn lại tiếp tục mở**.
- [WorkspaceLauncherModal.tsx](../../../src/renderer/features/resources/WorkspaceLauncherModal.tsx) & nút **Open Workspace** trên Header của [ProjectDetailView.tsx](../../../src/renderer/features/projects/ProjectDetailView.tsx): hiển thị danh sách chọn, xác nhận, tùy chọn mở kèm `Root Folder`, lưu lựa chọn mặc định và báo cáo chi tiết số mục thành công / lỗi.

### 1.2 Kanban Board cho Tasks
- [TaskKanbanBoard.tsx](../../../src/renderer/features/tasks/TaskKanbanBoard.tsx) & [TaskListPanel.tsx](../../../src/renderer/features/tasks/TaskListPanel.tsx):
  - Nút chuyển đổi trực tiếp giữa **List** và **Kanban** (dùng được ở cả màn hình Tasks và tab Công việc của Project Detail).
  - 4 cột trạng thái chính (`TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`) + tùy chọn bật cột `CANCELLED`, hỗ trợ kéo thả (HTML5 Drag & Drop) và menu chuyển cột nhanh, tự động đồng bộ `completed_at` và Progress bar của Project/Milestone.

### 1.3 Quick Access Command Palette (`Ctrl+K`)
- [quickAccess.ts](../../../src/shared/domain/quickAccess.ts): tìm kiếm không phân biệt dấu tiếng Việt/hoa thường, ưu tiên dự án & tài nguyên đã ghim, loại bỏ dự án đã lưu trữ.
- [QuickAccessPalette.tsx](../../../src/renderer/features/quick-access/QuickAccessPalette.tsx) & [Topbar.tsx](../../../src/renderer/components/layout/Topbar.tsx): mở bằng `Ctrl+K`, nút **Quick Access** trên Topbar hoặc Global Shortcut; hỗ trợ `↑`/`↓`/`Enter`/`Esc` để mở ngay Project Detail, chạy thẳng Resource trong OS shell, hoặc mở Task Detail/Context.

### 1.4 Global Shortcut & Xử lý xung đột phím tắt
- [shortcut.ts](../../../src/shared/domain/shortcut.ts) (`validateAccelerator`, `formatAcceleratorForDisplay`, `SHORTCUT_PRESETS`) & [src/main/adapters/shortcut/index.ts](../../../src/main/adapters/shortcut/index.ts).
- [SettingsService](../../../src/main/services/settings.service.ts) & [src/main/index.ts](../../../src/main/index.ts):
  - Lưu bền vững `global_shortcut` và `global_shortcut_enabled` trong bảng `settings` (mặc định `CommandOrControl+Alt+P`).
  - Khi phát hiện xung đột phím tắt với phần mềm khác (`register()` trả về `false`) → **tự động khôi phục lại phím tắt hợp lệ trước đó** và trả lỗi `CONFLICT` rõ ràng cho người dùng chọn tổ hợp khác.
  - Hủy đăng ký toàn bộ phím tắt trên `will-quit`; khi kích hoạt từ ngoài app sẽ `restore + show + focus` cửa sổ và gửi sự kiện `app:quickAccessTriggered` qua Preload an toàn (`window.api.app.onQuickAccessOpen`).
- Bổ sung khu vực cấu hình **Phím tắt toàn cục** (bật/tắt, nhập tổ hợp, preset gợi ý, badge trạng thái) vào [SettingsView.tsx](../../../src/renderer/features/settings/SettingsView.tsx).

---

## 2. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** (bundle renderer tối ưu `424.67 kB`, không kéo `zod`) |
| Unit Tests (Security, Task Domain, Calendar, Productivity/Shortcut/QuickAccess) | `npm run test:unit` | **PASS** (**24/24** tests trên 4 files) |
| Integration Tests (SQLite thật: migration `001→005`, Workspace batch chịu lỗi độc lập, Global Shortcut conflict recovery) | `npm run test:integration` | **PASS** (**11/11** tests trên 5 files) |
| E2E Tests (Playwright Electron thật: cả 5 bộ Phase 1 → Phase 5) | `npm run test:e2e` | **PASS** (**5/5** suites) |

---

## 3. Bước tiếp theo (Phase 6 — Integrations)
- **Git Integration (read-only)** cho `GIT_LOCAL` (branch & dirty status, không commit/push, không shell interpolation, có timeout), **Daily Planning** và **Relative Path** theo Project Root Folder.
