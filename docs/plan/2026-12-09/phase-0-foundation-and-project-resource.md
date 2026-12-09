# Plan 01 — Phase 0 (Foundation) & Vertical Slice đầu tiên: Project → Resource → Open Explorer

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress.md](./progress.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 4, 5.2, 5.4, 7, 9, 10, 13, 14) | [DECISIONS.md](../../DECISIONS.md) (`DEC-001` → `DEC-008`)  
> **Nhánh Git dự kiến**:
> - `feat/phase0-electron-foundation` (Bước 1–3)
> - `feat/project-crud-root-folder` (Bước 4)
> - `feat/resource-link-open-explorer` (Bước 5–6)

---

## 1. Mục tiêu

Hoàn thành nền tảng ứng dụng desktop an toàn (**Phase 0**) và **vertical slice giá trị cốt lõi đầu tiên** (**Phase 1**):

> **Tạo một Project → gắn Root Folder & thêm tài nguyên (Folder / File / URL) → mở trực tiếp trong Windows Explorer / ứng dụng mặc định / trình duyệt → kiểm tra & relink khi đường dẫn bị di chuyển.**

Ưu tiên luồng end-to-end hoạt động thật trên Windows trước khi phát triển Tasks, Calendar hay Dashboard.

### Ngoài phạm vi của Plan này
- Task CRUD, Milestones, Calendar, Notes, Dashboard summary (thuộc Phase 2–3).
- Backup/Restore & Windows installer (thuộc Phase 4).
- Login, cloud sync, mobile app (chỉ chuẩn bị sẵn `UUID`, `deleted_at` và interface API trừu tượng theo `DEC-008`).

---

## 2. Điều kiện tiên quyết cần chốt trước khi code

Trước khi tạo `package.json`, cần xác nhận nhanh với người dùng từ [DECISIONS.md](../../DECISIONS.md):
- [x] Stack đề xuất: **Electron + React + TypeScript + Vite + `better-sqlite3` + Zod + Vitest + Playwright** (`DEC-002` → `DEC-006`).
- [x] Styling: **Tailwind CSS** (`DEC-004`).
- [x] Khóa chính DB dùng **`UUID` (`TEXT`)** và hỗ trợ `deleted_at` theo `DEC-008`.

---

## 3. Thiết kế dữ liệu cho Vertical Slice đầu tiên

Migration đầu tiên (`src/main/database/migrations/001_initial_projects_resources.sql`) bật `PRAGMA foreign_keys = ON` và tạo 2 bảng cốt lõi (cùng bảng `schema_migrations`):

### Bảng `projects`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUIDv4 / UUIDv7 (theo `DEC-008`) |
| `name` | `TEXT NOT NULL` | `CHECK(length(trim(name)) > 0)` |
| `description` | `TEXT` | Nullable |
| `status` | `TEXT NOT NULL` | `CHECK(status IN ('PLANNED','IN_PROGRESS','ON_HOLD','COMPLETED','ARCHIVED'))`, mặc định `'PLANNED'` |
| `root_path` | `TEXT` | Nullable (đường dẫn thư mục gốc trên Windows) |
| `color` | `TEXT` | Nullable |
| `is_pinned` | `INTEGER NOT NULL` | `CHECK(is_pinned IN (0, 1))`, mặc định `0` |
| `start_date` | `TEXT` | `YYYY-MM-DD`, nullable |
| `due_date` | `TEXT` | `YYYY-MM-DD`, nullable, `due_date >= start_date` nếu cả hai có giá trị |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable (soft-delete theo `DEC-008`) |

### Bảng `resources`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `project_id` | `TEXT NOT NULL` | `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE` |
| `name` | `TEXT NOT NULL` | `CHECK(length(trim(name)) > 0)` |
| `type` | `TEXT NOT NULL` | `CHECK(type IN ('FOLDER','FILE','WORKSPACE','GIT_LOCAL','URL'))` |
| `target` | `TEXT NOT NULL` | `CHECK(length(trim(target)) > 0)` (local path hoặc URL HTTP/HTTPS) |
| `description` | `TEXT` | Nullable |
| `is_pinned` | `INTEGER NOT NULL` | `CHECK(is_pinned IN (0, 1))`, mặc định `0` |
| `availability` | `TEXT NOT NULL` | `CHECK(availability IN ('UNKNOWN','AVAILABLE','MISSING','INACCESSIBLE'))`, mặc định `'UNKNOWN'` |
| `last_checked_at` | `TEXT` | ISO 8601 UTC, nullable |
| `device_id` | `TEXT` | Nullable (metadata thiết bị nguồn cho local resource theo `DEC-008`) |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `deleted_at` | `TEXT` | ISO 8601 UTC, nullable |

**Index cần tạo**: `idx_resources_project_id ON resources(project_id)`.

---

## 4. Hợp đồng IPC (IPC Contract) cho Phase 0–1

Mọi kênh trả về envelope thống nhất định nghĩa trong `src/shared/contracts/`:
```ts
type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

| Channel | Input chính | Mục đích |
|---|---|---|
| `projects:list` | `{ search?, status?, includeArchived?, sortBy? }` | Lấy danh sách project |
| `projects:get` | `{ id }` | Xem chi tiết project |
| `projects:create` | `{ name, description?, status?, rootPath?, color?, startDate?, dueDate? }` | Tạo project mới |
| `projects:update` | `{ id, ...fields }` | Cập nhật / ghim project |
| `projects:archive` | `{ id }` | Lưu trữ project (ẩn khỏi danh sách mặc định) |
| `projects:delete` | `{ id }` | Xóa project (KHÔNG xóa folder/file thật) |
| `projects:openRootFolder` | `{ id }` | Mở `root_path` của project trong Explorer |
| `resources:list` | `{ projectId, type?, availability? }` | Danh sách resource của project |
| `resources:create` | `{ projectId, name, type, target, description? }` | Thêm liên kết tài nguyên |
| `resources:update` | `{ id, name?, target?, description?, isPinned? }` | Sửa / relink / ghim resource |
| `resources:delete` | `{ id }` | Bỏ liên kết resource (KHÔNG xóa file gốc) |
| `resources:pick` | `{ mode: 'file' \| 'folder' }` | Mở `dialog.showOpenDialog()` trả đường dẫn |
| `resources:open` | `{ id }` | Mở resource theo ID (kiểm tra lại trước khi mở) |
| `resources:reveal` | `{ id }` | Mở Explorer trỏ tới item (`shell.showItemInFolder`) |
| `resources:check` | `{ id }` hoặc `{ projectId }` | Kiểm tra tồn tại (`AVAILABLE`/`MISSING`/`INACCESSIBLE`) |

---

## 5. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Scaffold dự án Electron + React + TypeScript + Vite (`Phase 0`)
- Khởi tạo `package.json`, `tsconfig.json`, cấu hình Vite + Electron build/dev và scripts (`dev`, `build`, `typecheck`, `lint`, `test`).
- Thiết lập cửa sổ Electron trong `src/main/app/` với cấu hình bảo mật chuẩn (`SEC-001`):
  - `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
  - Kích thước tối thiểu `1024x640`.
  - Chặn `will-navigate` và `setWindowOpenHandler` trong `src/main/security/`.
- Thiết lập `src/preload/index.ts` dùng `contextBridge.exposeInMainWorld('api', ...)` chỉ expose typed API.
- **Commit dự kiến**: `chore(app): scaffold electron react typescript vite workspace`

### Bước 2 — Tầng Shared Contracts & Schemas (`Phase 0`)
- Tạo enums và domain types trong `src/shared/types/` (`ProjectStatus`, `ResourceType`, `ResourceAvailability`, `Project`, `Resource`).
- Tạo constants bảo mật trong `src/shared/constants/` (allowed URL schemes `http:`, `https:`; blocklist extension nguy hiểm `.exe`, `.bat`, `.cmd`, `.com`, `.msi`, `.ps1`, `.vbs`, `.js`, `.jse`, `.wsf`, `.scr`, `.lnk`, `.reg`).
- Tạo Zod validation schemas trong `src/shared/schemas/` cho Project và Resource (kiểm tra tên không rỗng, `due_date >= start_date`, URL hợp lệ).
- Tạo IPC channel constants & `ApiResult<T>` trong `src/shared/contracts/`.
- **Commit dự kiến**: `feat(shared): define project and resource types, contracts, and zod schemas`

### Bước 3 — SQLite Database & Migration Runner (`Phase 0`)
- Tạo `src/main/database/` quản lý kết nối `better-sqlite3` lưu tại `app.getPath('userData')` (không lưu trong thư mục cài đặt), luôn bật `PRAGMA foreign_keys = ON` và `PRAGMA journal_mode = WAL`.
- Viết migration runner có bảng `schema_migrations` chạy tuần tự trong transaction.
- Tạo `src/main/database/migrations/001_initial_projects_resources.sql`.
- Viết integration test với DB tạm để kiểm chứng migration, foreign keys, cascade delete và giữ dữ liệu sau khi đóng/mở lại DB.
- **Commit dự kiến**: `feat(db): add sqlite connection manager and initial project/resource migration`

### Bước 4 — Backend & UI cho Project CRUD + Root Folder (`Phase 1a`)
- **Main Process**:
  - `src/main/repositories/project.repository.ts`: CRUD, filter/search/sort, pin, archive.
  - `src/main/services/project.service.ts`: validate quy tắc nghiệp vụ, transaction.
  - `src/main/ipc/projects.ipc.ts`: đăng ký handler + kiểm tra sender + chuẩn hóa lỗi (không lộ stack trace).
- **Renderer**:
  - Tạo App Shell (`src/renderer/app/`, `src/renderer/components/layout/`): Sidebar cố định (Projects, Pinned section), Topbar (Search + nút `+ New Project`).
  - Tạo lớp bọc API tại `src/renderer/lib/` (`dataClient` interface bao quanh `window.api` theo `DEC-008`).
  - Tạo `src/renderer/features/projects/`:
    - Danh sách Project (Grid/List, tìm kiếm, lọc trạng thái, ghim, archive, xác nhận xóa có cảnh báo không xóa file thật).
    - Modal Tạo/Sửa Project tích hợp chọn Root Folder qua `resources:pick`.
    - Trang **Project Detail** (Header: tên, trạng thái, nút **Open Root Folder**, vùng tab Overview & Resources).
- **Commit dự kiến**:
  - `feat(projects): implement project repository, service, and ipc handlers`
  - `feat(projects): build app layout, project list, crud modal, and detail header`

### Bước 5 — Resource Management & OS Adapters (`Phase 1b`)
- **Adapters (`src/main/adapters/`)**:
  - `filesystem/`: hàm `pickPath('file' | 'folder')` dùng `dialog.showOpenDialog()`, hàm `checkPathAvailability(path, expectedType)` phân biệt rõ `AVAILABLE`, `MISSING` (`ENOENT`), `INACCESSIBLE` (`EACCES`/`EPERM`), `UNKNOWN`.
  - `shell/`:
    - `openLocalPath(path)`: kiểm tra lại tồn tại + kiểm tra extension không thuộc danh sách nguy hiểm → gọi `shell.openPath()` (chuỗi rỗng = thành công).
    - `revealInExplorer(path)`: gọi `shell.showItemInFolder()`.
    - `openExternalUrl(url)`: chỉ cho phép `http://` và `https://` hợp lệ → gọi `shell.openExternal()`.
- **Main Process**:
  - `src/main/repositories/resource.repository.ts`
  - `src/main/services/resource.service.ts` (luồng mở theo ID: tải từ DB → kiểm tra loại & an toàn → kiểm tra tồn tại thực tế → cập nhật `availability` + `last_checked_at` → mở bằng adapter).
  - `src/main/ipc/resources.ipc.ts`
- **Renderer (`src/renderer/features/resources/`)**:
  - Danh sách Resource trong Project Detail (lọc theo loại, trạng thái tồn tại).
  - Thêm Resource: chọn Folder/File bằng picker hoặc nhập URL.
  - Hành động trên từng item: **Open**, **Reveal in Explorer**, **Copy path**, **Pin**, **Edit**, **Unlink** (xác nhận, nhấn mạnh không xóa file gốc).
  - Trạng thái lỗi đường dẫn (`MISSING` / `INACCESSIBLE`): hiển thị rõ bằng icon + text (không chỉ dùng màu sắc) kèm nút **Relink** để chọn lại đường dẫn mới.
- **Commit dự kiến**:
  - `feat(adapters): add filesystem availability checker and safe electron shell adapter`
  - `feat(resources): implement resource service, ipc handlers, and relink flow`
  - `feat(resources): build resource list, picker form, and missing-path relink ui`

### Bước 6 — Kiểm thử & Xác minh Vertical Slice
- **Unit tests (`tests/unit/`)**:
  - Zod schema validation cho Project & Resource (tên rỗng, ngày sai thứ tự, URL sai scheme).
  - Security helper: chặn `.exe`, `.bat`, `.ps1`, `.lnk`, `javascript:`, `file://` URL.
  - Path availability mapping (`ENOENT` → `MISSING`, `EACCES` → `INACCESSIBLE`).
- **Integration tests (`tests/integration/`)**:
  - SQLite thật trên file tạm: tạo/sửa/archive/xóa Project, cascade xóa `resources` liên quan, kiểm tra dữ liệu còn nguyên sau khi reopen DB.
  - Edge cases: đường dẫn có ký tự Unicode (tiếng Việt) và khoảng trắng.
- **E2E / Smoke test (`tests/e2e/`)**:
  - Playwright cho Electron: khởi chạy app → tạo project → gắn folder/URL → kiểm tra IPC từ nguồn không hợp lệ bị từ chối → restart app xác nhận dữ liệu vẫn còn (mock OS shell trong CI).
  - Smoke test thủ công trên Windows: bấm **Open Root Folder** / **Open** / **Reveal in Explorer**, đổi tên folder thật để xác nhận báo `MISSING` và **Relink** thành công, xác nhận xóa resource không xóa file thật.
- **Commit dự kiến**: `test(phase1): add unit, integration, and e2e tests for project and resource slice`

---

## 6. Tiêu chí hoàn thành (Definition of Done)

- [x] App khởi chạy trên Windows không cần server ngoài, kích thước tối thiểu `1024x640`, không lỗi console.
- [x] Tạo, sửa, ghim, archive, xóa Project thành công; dữ liệu vẫn còn sau khi tắt và mở lại ứng dụng.
- [x] Chọn Root Folder và bấm **Open Root Folder** hoạt động qua IPC/adapter (cần smoke test thủ công mở Explorer thật).
- [x] Thêm được Folder, File, URL vào Project; thao tác Open, Reveal in Explorer, Copy Path hoạt động đúng loại.
- [x] Khi đổi tên/di chuyển folder hoặc file gốc, ứng dụng báo trạng thái `MISSING` rõ ràng và cho phép **Relink** lại vị trí mới.
- [x] Xóa Resource hoặc Project **không** tác động tới bất kỳ file/folder gốc nào trên ổ đĩa.
- [x] URL không phải `http`/`https` và file thực thi nguy hiểm bị chặn an toàn ở Main Process.
- [x] Toàn bộ unit, integration & E2E tests đều pass; `docs/PROGRESS.md` và `docs/plan/2026-12-09/progress.md` được cập nhật đầy đủ kết quả kiểm thử.
