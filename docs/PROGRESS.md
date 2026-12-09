# Project Hub — Tiến độ phát triển (PROGRESS)

> Tài liệu tham chiếu: [PROJECT_HUB_PDD_v0.1.md](../PROJECT_HUB_PDD_v0.1.md)  
> Cập nhật lần cuối: 09/12/2026

## Trạng thái tổng quan

- [x] Xác định concept và nhóm tính năng (PDD v0.1).
- [x] Soạn thiết kế sơ bộ và roadmap.
- [x] Tạo cấu trúc thư mục dự án và tài liệu theo dõi (`README.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`).
- [ ] Xác nhận stack kỹ thuật và phạm vi MVP (xem [DECISIONS.md](./DECISIONS.md)).
- [ ] Khởi tạo repository, `package.json` và môi trường phát triển.
- [ ] Triển khai Phase 0.

## Roadmap theo Phase

| Phase | Phạm vi chính | Điều kiện hoàn thành | Trạng thái |
|---|---|---|---|
| **Phase 0 — Foundation** | Scaffold Electron/React/TS/Vite, SQLite + migrations, IPC an toàn, layout chính | App chạy, DB tồn tại sau restart, IPC chặn sender/payload sai | Chưa bắt đầu |
| **Phase 1 — Project & Resource** | Project CRUD, root folder, Resource CRUD, file/folder picker, open/reveal/check/relink | Tạo project và mở folder/file thật trên Windows; xử lý missing path | Chưa bắt đầu |
| **Phase 2 — Task Management** | Task CRUD, category, priority, deadline, Task Context, milestone, progress | Lọc Today/Upcoming/Overdue đúng, progress chính xác, ràng buộc cùng project | Chưa bắt đầu |
| **Phase 3 — Dashboard & Calendar** | Dashboard summary, Today/Overdue, Calendar month view, schedules, notes | Dữ liệu đồng nhất giữa Dashboard, Projects, Tasks, Calendar | Chưa bắt đầu |
| **Phase 4 — MVP Release** | Backup/restore an toàn, light/dark theme, unit/integration/E2E tests, Windows installer | Cài và chạy trên Windows sạch, không mất dữ liệu | Chưa bắt đầu |
| **Phase 5 — Productivity** | Kanban, Quick Access (command palette), global shortcut, workspace launcher | Mở nhanh tài nguyên, xử lý shortcut conflict | Chưa bắt đầu |
| **Phase 6 — Integrations** | Git read-only (branch/dirty), daily planning, relative path | Git read-only không commit/push; kế hoạch ngày chỉnh sửa được | Chưa bắt đầu |

## Nhật ký phiên làm việc

### 09/12/2026 — Khởi tạo cấu trúc thư mục
- **Đã làm**:
  - Đọc `PROJECT_HUB_PDD_v0.1.md` và thiết lập cây thư mục đầy đủ cho `src/main`, `src/preload`, `src/renderer`, `src/shared`, `tests`, `docs`, `build`, `scripts`.
  - Tạo `README.md`, `.gitignore`, `AGENTS.md` (quy trình AI agent, quy ước tạo nhánh & commit), `docs/PROGRESS.md`, `docs/DECISIONS.md` (kèm `DEC-008` chuẩn bị cho sync/mobile).
  - Tạo kế hoạch triển khai đầu tiên tại `docs/plan/2026-12-09/phase-0-foundation-and-project-resource.md`.
- **Đang làm**: Chờ xác nhận các quyết định kỹ thuật mở trước khi scaffold code Phase 0.
- **Blockers**: Chưa chốt một số lựa chọn trong PDD mục 17 (styling, phạm vi task độc lập, v.v.).
- **Next steps**:
  1. Chốt stack đề xuất và phạm vi MVP trong `docs/DECISIONS.md`.
  2. Khởi tạo dự án Electron + React + TypeScript + Vite (`package.json`, `tsconfig.json`).
  3. Bắt đầu Phase 0 (SQLite connection, migration đầu tiên, preload/IPC security boundary).
- **Test results**: Chưa có source code để chạy kiểm thử.
