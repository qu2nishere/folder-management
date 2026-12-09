# Progress Report — Phase 0 (Foundation) & Phase 1 (Project → Resource → Open Explorer)

> **Ngày thực hiện**: 2026-12-09  
> **Plan tham chiếu**: [phase-0-foundation-and-project-resource.md](./phase-0-foundation-and-project-resource.md)  
> **Trạng thái**: Hoàn thành triển khai & kiểm thử tự động (chờ smoke test thủ công mở Explorer thật trên Windows)

---

## 1. Các quyết định đã chốt (Approved)

Đã ghi nhận vào [docs/DECISIONS.md](../../DECISIONS.md):

| ID | Hạng mục | Quyết định đã chốt |
|---|---|---|
| `DEC-002` | Desktop runtime | **Electron** (`40.10.6`, tương thích sẵn `better-sqlite3` ABI 143) |
| `DEC-003` | Frontend | **React 19 + TypeScript + Vite 8** |
| `DEC-004` | Styling | **Tailwind CSS v4** (`@tailwindcss/vite`, hỗ trợ light/dark theme) |
| `DEC-005` | Database | **SQLite (`better-sqlite3` 13.2.0)** lưu tại `app.getPath('userData')`, bật `PRAGMA foreign_keys = ON` và `WAL` |
| `DEC-006` | Validation & Testing | **Zod 4 + Vitest 5 + Playwright (Electron)** |
| `DEC-007` | Packaging | **`electron-builder`** (Windows — triển khai ở Phase 4) |
| `DEC-008` | Mở rộng đăng nhập & Mobile (nền móng) | Dùng **`UUID` (`TEXT PRIMARY KEY`)**, cột **`deleted_at`** (soft-delete), **`device_id`** cho local resource, tách `src/shared/` không phụ thuộc Node/Electron và bọc `window.api` qua `src/renderer/lib/dataClient.ts` |

---

## 2. Những hạng mục đã thực hiện

### 2.1 Scaffold & Build Tooling (Phase 0)
- Khởi tạo [package.json](../../../package.json), [tsconfig.json](../../../tsconfig.json), [vite.config.ts](../../../vite.config.ts), [vitest.config.ts](../../../vitest.config.ts).
- Tạo script build & dev:
  - [scripts/build-electron.mjs](../../../scripts/build-electron.mjs): bundle `src/main/index.ts` → `dist/main/index.cjs` và `src/preload/index.ts` → `dist/preload/index.cjs` (tương thích `sandbox: true`), đồng thời copy `*.sql` migrations sang `dist/main/migrations/`.
  - [scripts/dev.mjs](../../../scripts/dev.mjs) và [scripts/start.mjs](../../../scripts/start.mjs): tự xóa biến `ELECTRON_RUN_AS_NODE` kế thừa từ terminal IDE (VS Code/Antigravity) để Electron luôn chạy đúng chế độ app.
  - [scripts/run-integration-tests.mjs](../../../scripts/run-integration-tests.mjs) và [scripts/run-e2e-tests.mjs](../../../scripts/run-e2e-tests.mjs).

### 2.2 Tầng Shared — Không import Node/Electron (`DEC-008`)
- [src/shared/types/domain.ts](../../../src/shared/types/domain.ts): `Project`, `Resource`, `PROJECT_STATUSES`, `RESOURCE_TYPES`, `RESOURCE_AVAILABILITIES`.
- [src/shared/constants/security.ts](../../../src/shared/constants/security.ts): `isAllowedHttpUrl()` (chỉ `http:`/`https:`), `isBlockedExecutablePath()` (chặn `.exe`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.lnk`, `.reg`, `.msi`, ...), bảng màu `PROJECT_COLORS`.
- [src/shared/schemas/project.schema.ts](../../../src/shared/schemas/project.schema.ts) & [src/shared/schemas/resource.schema.ts](../../../src/shared/schemas/resource.schema.ts): kiểm tra tên không rỗng, định dạng lịch `YYYY-MM-DD`, `dueDate >= startDate`, chặn URL scheme sai và file thực thi nguy hiểm.
- [src/shared/contracts/ipc.ts](../../../src/shared/contracts/ipc.ts): chuẩn hóa 15 kênh IPC và kiểu trả về `ApiResult<T> = { ok: true, data } | { ok: false, error: { code, message } }`.

### 2.3 SQLite Database & Migrations (`DATA-002`, `DEC-008`)
- [src/main/database/migrations/001_initial_projects_resources.sql](../../../src/main/database/migrations/001_initial_projects_resources.sql): bảng `projects` và `resources` dùng `UUID` (`TEXT PRIMARY KEY`), `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`, `CHECK` constraints cho enum/boolean/ngày, cùng các cột `created_at`, `updated_at`, `deleted_at`, `device_id` và indexes.
- [src/main/database/migrator.ts](../../../src/main/database/migrator.ts) & [src/main/database/connection.ts](../../../src/main/database/connection.ts): bật `PRAGMA foreign_keys = ON`, `WAL`, `busy_timeout = 5000`, chạy migration có version trong transaction qua bảng `schema_migrations`.

### 2.4 Bảo mật, Adapters, Repositories, Services & IPC (`SEC-001`, `DATA-001`)
- **Security**: [src/main/security/sender.ts](../../../src/main/security/sender.ts) (xác thực `senderFrame.url`), [src/main/security/windowGuards.ts](../../../src/main/security/windowGuards.ts) (chặn `will-navigate`, `will-redirect`, `setWindowOpenHandler`), [src/main/security/errors.ts](../../../src/main/security/errors.ts) (không lộ stack trace về renderer).
- **Window & Preload**: [src/main/app/createMainWindow.ts](../../../src/main/app/createMainWindow.ts) (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, kích thước tối thiểu `1024×640`), [src/preload/index.ts](../../../src/preload/index.ts) chỉ expose `window.api` đã typed qua `contextBridge`.
- **Adapters**:
  - [src/main/adapters/filesystem/index.ts](../../../src/main/adapters/filesystem/index.ts): `dialog.showOpenDialog()` chọn file/folder, kiểm tra đường dẫn phân biệt `AVAILABLE` / `MISSING` / `INACCESSIBLE` / `UNKNOWN`.
  - [src/main/adapters/shell/index.ts](../../../src/main/adapters/shell/index.ts): bọc `shell.openPath()`, `shell.showItemInFolder()`, `shell.openExternal()` kèm chặn file thực thi & URL ngoài `http`/`https`.
- **Repositories & Services**: [project.repository.ts](../../../src/main/repositories/project.repository.ts), [resource.repository.ts](../../../src/main/repositories/resource.repository.ts), [project.service.ts](../../../src/main/services/project.service.ts), [resource.service.ts](../../../src/main/services/resource.service.ts). Đảm bảo `DATA-001`: xóa project/resource **tuyệt đối không** xóa file/folder thật trên ổ đĩa.
- **IPC**: Đã đăng ký đầy đủ 15 kênh trong [projects.ipc.ts](../../../src/main/ipc/projects.ipc.ts) và [resources.ipc.ts](../../../src/main/ipc/resources.ipc.ts).

### 2.5 Giao diện React + Tailwind CSS (Phase 1)
- Lớp bọc API trừu tượng: [src/renderer/lib/dataClient.ts](../../../src/renderer/lib/dataClient.ts) (theo `DEC-008`).
- Layout desktop: [Sidebar.tsx](../../../src/renderer/components/layout/Sidebar.tsx) (điều hướng Projects/Resources, danh sách Pinned Projects, chuyển Light/Dark theme) và [Topbar.tsx](../../../src/renderer/components/layout/Topbar.tsx) (Search `Ctrl+K`, tạo mới `Ctrl+N`).
- **Projects**: [ProjectListView.tsx](../../../src/renderer/features/projects/ProjectListView.tsx) (Grid/List, tìm kiếm, lọc trạng thái, sắp xếp, ẩn/hiện archived, ghim, mở Root Folder, sửa/lưu trữ/xóa), [ProjectFormModal.tsx](../../../src/renderer/features/projects/ProjectFormModal.tsx) (tích hợp chọn Root Folder), [ProjectDetailView.tsx](../../../src/renderer/features/projects/ProjectDetailView.tsx) (Header có `Open Root Folder`, tab Tài nguyên & Tổng quan).
- **Resources**: [ResourceListPanel.tsx](../../../src/renderer/features/resources/ResourceListPanel.tsx) & [ResourceFormModal.tsx](../../../src/renderer/features/resources/ResourceFormModal.tsx) (5 loại `FOLDER`/`FILE`/`WORKSPACE`/`GIT_LOCAL`/`URL`, picker, Open, Reveal in Explorer, Copy path, Pin, kiểm tra toàn bộ đường dẫn, cảnh báo trạng thái bằng icon + chữ kèm nút **Relink** và ConfirmDialog cảnh báo an toàn file gốc).

---

## 3. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** (`dist/main/index.cjs`, `dist/preload/index.cjs`, `dist/renderer/*`) |
| Unit Tests (Security, Zod, Adapters) | `npm run test:unit` | **PASS** (8/8 tests) |
| Integration Tests (SQLite thật, UUID, Unicode/khoảng trắng, Missing/Relink, Cascade non-destructive) | `npm run test:integration` | **PASS** (2/2 suites) |
| E2E Tests (Playwright Electron thật: Security boundary, CRUD, Restart persistence, Missing/Relink, Non-destructive delete) | `npm run test:e2e` | **PASS** (mock OS shell qua `PROJECT_HUB_E2E_MOCK_OS=1`) |
| Smoke test mở Windows Explorer & ứng dụng mặc định thật | Chạy thủ công `npm run dev` hoặc `npm run start` | **Chưa xác minh tự động** — cần người dùng mở app và bấm thử `Open Root Folder` / `Explorer` / `Mở` trên Windows thật |

---

## 4. Bước tiếp theo (Phase 2)
1. Người dùng chạy `npm run dev` để smoke test thực tế luồng chọn/mở folder, file, URL trên Windows.
2. Lập plan mới trong `docs/plan/YYYY-MM-DD/` cho **Phase 2 — Task Management** (`tasks`, `milestones`, `categories`, `task_resources`, lọc `Today`/`Upcoming`/`Overdue` và tính tiến độ project).
