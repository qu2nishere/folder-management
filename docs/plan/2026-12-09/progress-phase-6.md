# Progress Report — Phase 6: Integrations (Git Read-Only, Daily Planning & Relative Path)

> **Ngày hoàn thành**: 2026-12-09  
> **Plan tham chiếu**: [phase-6-integrations-git-daily-planning-relative-path.md](./phase-6-integrations-git-daily-planning-relative-path.md)  
> **Trạng thái**: Hoàn thành toàn bộ triển khai & kiểm thử tự động (Unit + SQLite Integration + 6/6 Playwright Electron E2E suites)

---

## 1. Những hạng mục đã thực hiện

### 1.1 Migration `006` & Relative Path theo Project Root Folder
- [src/main/database/migrations/006_daily_plans_and_relative_path.sql](../../../src/main/database/migrations/006_daily_plans_and_relative_path.sql):
  - Bổ sung cột `is_relative` (`0`/`1`, mặc định `0`) vào bảng `resources`.
  - Tạo bảng `daily_plan_items` (`id` UUID, `plan_date`, `task_id` FK cascade, `position`, `note`, `created_at`, `updated_at`, `UNIQUE(plan_date, task_id)`) và index `idx_daily_plan_date`.
- [src/main/adapters/filesystem/relativePath.ts](../../../src/main/adapters/filesystem/relativePath.ts):
  - `computeRelativePathIfInside(targetPath, rootPath)`: tính đường dẫn tương đối chuẩn hóa dạng `/` nếu tài nguyên nằm bên trong `project.rootPath`, từ chối đường dẫn nằm ngoài hoặc khác ổ đĩa.
  - `resolveStoredResourceTarget(...)`: giải quyết `resolvedTarget` theo `project.rootPath` và **chặn path traversal (`..`)** ném `UNSAFE_TARGET`.
- [ResourceRepository](../../../src/main/repositories/resource.repository.ts) & [ResourceService](../../../src/main/services/resource.service.ts):
  - Trả kèm `isRelative` và `resolvedTarget` trên toàn bộ thao tác `list`, `check`, `open`, `reveal`, `openBatch`.
  - Bổ sung `convertProjectResourcesToRelative(projectId)` để chuyển hàng loạt các tài nguyên cục bộ nằm trong `project.rootPath` sang dạng tương đối.
  - Khi người dùng di chuyển cả thư mục dự án sang vị trí mới và cập nhật `project.rootPath`, toàn bộ tài nguyên `isRelative = true` tự động trỏ đúng sang vị trí mới mà không phải relink từng mục.

### 1.2 Git Integration (Read-Only)
- [src/shared/domain/git.ts](../../../src/shared/domain/git.ts): hàm thuần `parseGitPorcelainStatus()` phân tích output `git status --porcelain=v1 --branch` (branch, ahead/behind, detached HEAD, repo chưa có commit, số file thay đổi & untracked).
- [src/main/adapters/git/index.ts](../../../src/main/adapters/git/index.ts) & [GitService](../../../src/main/services/git.service.ts):
  - Chỉ sử dụng `execFile('git', ['status', '--porcelain=v1', '--branch'], { cwd, timeout: 4000, windowsHide: true })` — **tuyệt đối không có `shell: true`**, không thực hiện bất kỳ thao tác ghi nào (`add`/`commit`/`push`/`pull`/`checkout`).
  - Xử lý an toàn mọi trường hợp: `OK`, `NOT_A_REPO`, `GIT_UNAVAILABLE`, `PATH_MISSING`, `TIMEOUT`, `ERROR`.
  - Chỉ kiểm tra theo yêu cầu hoặc khi vào chi tiết dự án (không quét tự động toàn ổ đĩa).
- [GitStatusBadge.tsx](../../../src/renderer/components/ui/GitStatusBadge.tsx), [ProjectDetailView.tsx](../../../src/renderer/features/projects/ProjectDetailView.tsx) & [ResourceListPanel.tsx](../../../src/renderer/features/resources/ResourceListPanel.tsx): hiển thị branch, trạng thái `Clean / Dirty`, ahead/behind và nút làm mới trực tiếp trên Project Header (khi `rootPath` là repo Git) và trên từng resource `GIT_LOCAL`.

### 1.3 Daily Planning (Kế hoạch ngày chỉnh sửa được)
- [DailyPlanRepository](../../../src/main/repositories/dailyPlan.repository.ts) & [DailyPlanService](../../../src/main/services/dailyPlan.service.ts):
  - Tổng hợp danh sách ưu tiên của ngày được chọn (`items`) kèm thanh tiến độ hoàn thành trong ngày, và danh sách đề xuất (`candidates`: task `OVERDUE`, `TODAY` và task mở ưu tiên cao chưa nằm trong kế hoạch).
  - Hỗ trợ thêm, gỡ, sắp xếp lại thứ tự ưu tiên trong 1 transaction (`reorder`), lưu ghi chú ngắn cho ngày và tick hoàn thành task — **tuyệt đối không tự thay đổi `tasks.due_date` gốc**.
- [DailyPlanningView.tsx](../../../src/renderer/features/daily-planning/DailyPlanningView.tsx), [Sidebar.tsx](../../../src/renderer/components/layout/Sidebar.tsx) & [DashboardView.tsx](../../../src/renderer/features/dashboard/DashboardView.tsx):
  - Mục **Kế hoạch ngày (Daily Plan)** trên Sidebar và nút lối tắt **Lập Kế hoạch ngày** trên Dashboard.
  - Chọn ngày, nút **Thêm Hôm nay & Quá hạn**, sắp xếp `↑`/`↓`, lưu ghi chú inline, tick hoàn thành và mở `TaskDetailModal` (Task Context) ngay trong kế hoạch ngày.

### 1.4 Relative Path UI
- [ResourceFormModal.tsx](../../../src/renderer/features/resources/ResourceFormModal.tsx): checkbox **"Lưu đường dẫn tương đối theo Root Folder"** cho các resource cục bộ khi dự án có `rootPath`.
- [ResourceListPanel.tsx](../../../src/renderer/features/resources/ResourceListPanel.tsx): badge `Relative`, nút **Chuyển sang Relative Path** hàng loạt và sao chép đúng đường dẫn đầy đủ `resolvedTarget`.

---

## 2. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** (bundle renderer `445.40 kB`, không kéo `zod`) |
| Unit Tests (Security, Task Domain, Calendar, Productivity, Git Parser & Relative Path) | `npm run test:unit` | **PASS** (**30/30** tests trên 5 files) |
| Integration Tests (SQLite thật: migration `001→006`, Git repo thật read-only, di chuyển thư mục dự án với Relative Path, Daily Planning) | `npm run test:integration` | **PASS** (**14/14** tests trên 6 files) |
| E2E Tests (Playwright Electron thật: toàn bộ 6 bộ Phase 1 → Phase 6) | `npm run test:e2e` | **PASS** (**6/6** suites) |

---

## 3. Hạng mục còn lại / Khuyến nghị sau Phase 6
- Toàn bộ Roadmap **Phase 0 → Phase 6** trong [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) đã hoàn tất.
- Có thể chạy `npm.cmd run dist:win` bất cứ lúc nào để đóng gói lại bản cài đặt Windows `.exe` mới nhất bao gồm đầy đủ tính năng Phase 5 & Phase 6.
- Các bước kiểm thử thủ công trên Windows thật (mở Windows Explorer thật, bấm Global Shortcut từ ngoài cửa sổ ứng dụng, cài thử `.exe` trên máy Windows sạch) để người dùng tự xác minh trực tiếp.
