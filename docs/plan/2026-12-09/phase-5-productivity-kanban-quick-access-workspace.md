# Plan 05 — Phase 5: Productivity (Kanban, Quick Access, Global Shortcut & Workspace Launcher)

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress-phase-5.md](./progress-phase-5.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 5.2, 5.3, 7.3, 13, 16) | [DECISIONS.md](../../DECISIONS.md) | [Phase 4 Progress](./progress-phase-4.md)  
> **Nhánh Git dự kiến**:
> - `feat/phase5-productivity` (chia atomic commits theo từng hạng mục: `shared`, `db`, `workspace-launcher`, `global-shortcut`, `kanban`, `quick-access`, `tests`, `docs`)

---

## 1. Mục tiêu

Nâng cao tốc độ thao tác hằng ngày cho người dùng desktop (**Phase 5 — Productivity**) mà vẫn giữ trọn ranh giới bảo mật Electron (`SEC-001`) và nguyên tắc an toàn tài nguyên (`DATA-001`):

> **Quản lý công việc trực quan hơn với Kanban Board (kéo thả đổi trạng thái) → Tìm & mở tức thì Project / Resource / Task bằng Quick Access Command Palette → Gọi nhanh ứng dụng từ bất kỳ đâu trên Windows bằng Global Shortcut (có phát hiện & báo xung đột phím tắt) → Mở đồng thời cả nhóm tài nguyên của dự án bằng Project Workspace Launcher (có hộp thoại chọn + xác nhận, lỗi 1 tài nguyên không chặn các tài nguyên còn lại).**

### Ngoài phạm vi của Plan này
- Git Integration read-only (`GIT_LOCAL` branch/dirty status), Daily Planning và Relative Path (thuộc Phase 6).
- Tùy biến cột Kanban động hoặc Swimlanes phức tạp (giữ đúng 4 cột trạng thái chính `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE` + tùy chọn hiển thị `CANCELLED`).

---

## 2. Xác nhận nhanh phạm vi trước khi triển khai

- [ ] **Phím tắt toàn cục mặc định (Global Shortcut)**: Đề xuất `CommandOrControl+Shift+Space` (hoặc `CommandOrControl+Alt+P` — ít đụng VS Code/trình duyệt hơn `Ctrl+Shift+P`), có thể bật/tắt và đổi ngay trong **Settings**.
- [ ] **Giới hạn mở hàng loạt (Workspace Launcher)**: Tối đa **15 tài nguyên/lần** để tránh vô tình mở quá nhiều cửa sổ cùng lúc; nhớ sẵn lựa chọn tài nguyên thuộc workspace của từng project trong DB (`005_workspace_selection.sql`).
- [ ] **Phím tắt trong app**: `Ctrl+K` mở **Quick Access Command Palette** (tìm nhanh Project, Resource, Task và mở ngay bằng phím `Enter`).

---

## 3. Thiết kế dữ liệu & Kiến trúc bổ sung

### 3.1 Migration `005_workspace_selection.sql`
Thêm cột `in_workspace` vào bảng `resources` để ghi nhớ những tài nguyên nào người dùng thường mở trong **Project Workspace** của mỗi dự án (an toàn cho DB cũ theo `DATA-002`):
```sql
ALTER TABLE resources
  ADD COLUMN in_workspace INTEGER NOT NULL DEFAULT 1 CHECK(in_workspace IN (0, 1));
```
- Bảng `settings` (đã có từ Migration `004`) bổ sung các khóa cấu hình:
  - `global_shortcut`: chuỗi Electron accelerator (vd `'CommandOrControl+Alt+P'`, rỗng `''` nếu tắt).
  - `global_shortcut_enabled`: `'true' | 'false'`.

### 3.2 Pure Domain Helpers (`src/shared/domain/`)
1. **`shortcut.ts`**:
   - `validateAccelerator(accelerator: string)`: kiểm tra cú pháp Electron accelerator hợp lệ (bắt buộc có ít nhất 1 phím modifier như `CommandOrControl`/`Ctrl`/`Alt`/`Shift` + 1 phím chính hợp lệ, không rỗng, không ký tự lạ).
   - `formatAcceleratorForDisplay(accelerator: string)`: hiển thị gọn cho Windows (`CommandOrControl` → `Ctrl`).
2. **`quickAccess.ts`**:
   - `searchQuickAccess({ query, projects, resources, tasks, limit })`: chấm điểm & lọc nhanh không phân biệt dấu/hoa thường, ưu tiên dự án & tài nguyên đã ghim, trả về danh sách kết quả gộp theo nhóm `PROJECT` / `RESOURCE` / `TASK`.

---

## 4. Hợp đồng IPC (IPC Contract) cho Phase 5

| Channel | Input | Output / Mục đích |
|---|---|---|
| `resources:openBatch` | `{ projectId, resourceIds: string[], includeRootFolder?: boolean, saveSelection?: boolean }` | Mở từng tài nguyên đã chọn độc lập (tối đa 15 mục); lỗi ở 1 mục không chặn các mục còn lại; trả `{ total, succeeded: [...], failed: [{ id, name, code, message }] }` |
| `settings:get` *(mở rộng)* | *(none)* | Bổ sung `globalShortcut`, `globalShortcutEnabled`, `globalShortcutStatus: 'REGISTERED' \| 'DISABLED' \| 'CONFLICT' \| 'INVALID'` |
| `settings:update` *(mở rộng)* | `{ theme?, globalShortcut?, globalShortcutEnabled? }` | Validate & đăng ký lại Global Shortcut; nếu bị phần mềm khác chiếm → không làm mất phím cũ (hoặc báo `CONFLICT` rõ ràng) |
| `app:quickAccessTriggered` *(Main → Renderer event)* | *(one-way event)* | Preload expose `window.api.app.onQuickAccessOpen(cb)` trả hàm `unsubscribe`; không lộ `ipcRenderer` thô (`SEC-001`) |

---

## 5. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Shared Types, Schemas, Contracts & Helpers (`src/shared/`)
- Mở rộng `src/shared/types/domain.ts`:
  - `Resource.inWorkspace?: boolean`
  - `WorkspaceBatchOpenResult` (`total`, `succeeded`, `failed`)
  - `GlobalShortcutStatus = 'REGISTERED' | 'DISABLED' | 'CONFLICT' | 'INVALID'`
  - Mở rộng `AppSettings` thêm `globalShortcut`, `globalShortcutEnabled`, `globalShortcutStatus`.
- Tạo `src/shared/domain/shortcut.ts` & `src/shared/domain/quickAccess.ts`.
- Mở rộng `src/shared/schemas/resource.schema.ts` (`openBatchResourcesSchema` giới hạn 1..15 IDs) và `settings.schema.ts` (validate `globalShortcut` & `globalShortcutEnabled`).
- Cập nhật `src/shared/contracts/ipc.ts` thêm `RESOURCES_OPEN_BATCH`, `APP_QUICK_ACCESS_TRIGGERED` và `app.onQuickAccessOpen` trong `ProjectHubApi`.
- **Commit dự kiến**: `feat(shared): add workspace batch, shortcut validation, and quick access helpers`

### Bước 2 — Migration `005` & Project Workspace Launcher Backend (`src/main/`)
- Tạo `src/main/database/migrations/005_workspace_selection.sql`.
- Cập nhật `ResourceRepository` map/update cột `in_workspace` (`setWorkspaceSelection(projectId, selectedIds)` trong transaction).
- Bổ sung `ResourceService.openBatch(input)`:
  - Kiểm tra `projectId` tồn tại, mọi `resourceId` đều thuộc cùng `projectId`.
  - Nếu `saveSelection: true`, lưu trạng thái `in_workspace` cho các resource của project.
  - Nếu `includeRootFolder: true` và project có `rootPath`: thử mở `rootPath` (kiểm tra tồn tại trước, lỗi ghi vào `failed[]`, không dừng vòng lặp).
  - Duyệt từng resource: gọi lại đúng luồng an toàn của `this.open(resourceId)` trong `try/catch` riêng — đảm bảo **100% kiểm tra bảo mật + kiểm tra tồn tại chạy lại** và **lỗi 1 mục không chặn các mục còn lại**.
- Đăng ký kênh `resources:openBatch` trong `resources.ipc.ts`, `src/preload/api/resources.ts`, `dataClient.ts`.
- **Commit dự kiến**: `feat(workspace): add migration 005 and fault-tolerant batch resource launcher`

### Bước 3 — Global Shortcut Manager & Conflict Handling (`src/main/adapters/shortcut/` & `SettingsService`)
- Tạo `src/main/adapters/shortcut/index.ts` bọc Electron `globalShortcut` sau interface `GlobalShortcutAdapter` (dễ mock trong unit/integration test!):
  - `register(accelerator, onTrigger): boolean`
  - `unregister(accelerator): void`
  - `unregisterAll(): void`
- Cập nhật `SettingsService`:
  - Khởi tạo & đồng bộ `globalShortcut` khi app ready (`initializeShortcut(onTrigger)`).
  - Khi người dùng đổi shortcut hoặc bật/tắt trong `settings:update`:
    - Validate bằng `validateAccelerator`.
    - Hủy shortcut cũ → thử đăng ký shortcut mới.
    - Nếu `register()` trả về `false` (xung đột với phần mềm khác trên Windows) → tự động đăng ký lại shortcut cũ (nếu có) và trả lỗi `CONFLICT` với thông báo rõ ràng để UI cảnh báo!
  - Đăng ký `app.on('will-quit', () => shortcutAdapter.unregisterAll())`.
  - Khi shortcut kích hoạt: `if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.webContents.send('app:quickAccessTriggered')`.
- Cập nhật `src/preload/index.ts` & `src/renderer/lib/dataClient.ts` expose `app.onQuickAccessOpen(cb)`.
- **Commit dự kiến**: `feat(shortcut): add global shortcut manager with conflict detection and recovery`

### Bước 4 — Kanban Board cho Tasks (`src/renderer/features/tasks/TaskKanbanBoard.tsx`)
- Tạo `TaskKanbanBoard.tsx`:
  - 4 cột chính: **Cần làm (`TODO`)**, **Đang làm (`IN_PROGRESS`)**, **Bị chặn (`BLOCKED`)**, **Hoàn thành (`DONE`)**, kèm toggle *"Hiện cột Đã hủy (`CANCELLED`)"*.
  - Kéo thả card (HTML5 drag & drop) giữa các cột để đổi `status` ngay lập tức + menu/select chuyển cột nhanh trên card (thân thiện bàn phím & E2E).
  - Mỗi card hiển thị: tiêu đề (click mở `TaskDetailModal` & Task Context), badge Priority, badge Quá hạn (icon + text), tên Project/Category, số lượng tài nguyên gắn kèm, deadline.
- Cập nhật `TaskListPanel.tsx`:
  - Thêm nút chuyển **Danh sách (List)** ↔ **Bảng (Kanban)** ngay trên thanh công cụ (dùng được ở cả màn hình Tasks lẫn tab Tasks trong Project Detail!).
  - Đổi trạng thái trên Kanban tự động làm mới Progress của Project/Milestone và Dashboard.
- **Commit dự kiến**: `feat(tasks): add drag-and-drop kanban board view alongside list view`

### Bước 5 — Quick Access Command Palette (`src/renderer/features/quick-access/QuickAccessPalette.tsx`)
- Xây dựng `QuickAccessPalette.tsx` (modal tìm kiếm nhanh phong cách desktop productivity):
  - Kích hoạt bằng `Ctrl+K` trong ứng dụng, nút **Quick Access** trên Topbar, hoặc Global Shortcut từ ngoài app.
  - Tải nhanh Projects, Resources, Tasks; lọc realtime bằng `searchQuickAccess`.
  - Điều hướng bàn phím `↑` / `↓` / `Enter` / `Esc`:
    - Chọn **Project** → mở thẳng Project Detail (có nút phụ mở nhanh `Root Folder`).
    - Chọn **Resource** → mở ngay bằng `dataClient.resources.open(id)` (hiển thị toast thành công hoặc báo lỗi missing path).
    - Chọn **Task** → mở `TaskDetailModal`.
- Cập nhật `Topbar.tsx` (hiển thị gợi ý `Ctrl+K` / nút mở Quick Access) và `App.tsx` (lắng nghe `dataClient.app.onQuickAccessOpen`).
- **Commit dự kiến**: `feat(quick-access): build keyboard-driven command palette for projects, resources, and tasks`

### Bước 6 — Project Workspace Launcher UI & Settings Shortcut UI
- Tạo `WorkspaceLauncherModal.tsx` trong `src/renderer/features/resources/`:
  - Danh sách checkbox chọn tài nguyên (kèm trạng thái `AVAILABLE` / `MISSING`, mặc định tick các tài nguyên có `inWorkspace === true && availability !== 'MISSING'`, cộng checkbox tùy chọn mở `Root Folder`).
  - Nút **Chọn tất cả / Bỏ chọn tất cả** và checkbox *"Lưu lựa chọn này làm mặc định cho dự án"*.
  - Nút xác nhận **Mở N tài nguyên** → hiển thị kết quả rõ ràng (ví dụ: *"Đã mở 3/4 tài nguyên; 1 tài nguyên lỗi: [tên + lý do]"*).
- Thêm nút **Open Workspace** lên Header của `ProjectDetailView.tsx` (kế bên `Open Root Folder`, đúng PDD mục 5.2!).
- Mở rộng `SettingsView.tsx` thêm mục **Phím tắt toàn cục (Global Shortcut)**:
  - Bật/tắt Global Shortcut.
  - Ô nhập / chọn nhanh phím tắt (kèm vài preset an toàn như `Ctrl+Alt+P`, `Ctrl+Shift+Space`, `Ctrl+Alt+K`), hiển thị trạng thái hiện tại (`Đã kích hoạt` / `Đã tắt` / `Xung đột phím tắt`) rõ ràng bằng icon + text.
- **Commit dự kiến**: `feat(workspace): add project workspace launcher modal and global shortcut settings ui`

### Bước 7 — Kiểm thử Unit, Integration, E2E & Cập nhật Progress
- **Unit tests (`tests/unit/productivity.test.ts`)**:
  - `validateAccelerator`: chấp nhận `CommandOrControl+Alt+P`, `Ctrl+Shift+Space`; từ chối phím đơn `A`, rỗng, modifier không hợp lệ.
  - `searchQuickAccess`: ưu tiên pinned, khớp tên/đường dẫn/mô tả không phân biệt hoa thường.
- **Integration tests (`tests/integration/workspace-shortcut-sqlite.test.ts`)**:
  - Chạy migration `001 → 005` trên DB tạm.
  - `ResourceService.openBatch`: mở hỗn hợp gồm 1 Folder hợp lệ + 1 URL hợp lệ + 1 Folder bị xóa (`MISSING`) → xác minh 2 mục hợp lệ **vẫn mở thành công** và mục lỗi được báo riêng trong `failed[]` (lỗi 1 mục không chặn mục còn lại!), đồng thời lưu `in_workspace` đúng vào DB.
  - `ResourceService.openBatch`: từ chối resource thuộc project khác hoặc vượt quá giới hạn 15 mục.
  - `SettingsService` + mocked `GlobalShortcutAdapter`:
    - Đăng ký thành công → trạng thái `REGISTERED`, lưu bền vững trong SQLite.
    - Giả lập xung đột (`register()` trả `false`) → trả `CONFLICT`, tự khôi phục phím tắt cũ không làm hỏng cài đặt hiện tại!
- **E2E tests (`tests/e2e/productivity.e2e.mjs`)**:
  - Tạo Project + 2 Resources (1 hợp lệ, 1 folder sau đó đổi tên thành `MISSING`) + 2 Tasks.
  - Chuyển sang **Kanban View** → chuyển card Task từ `TODO` sang `DONE` → xác minh card nhảy sang cột `Hoàn thành` và Progress của Project cập nhật ngay.
  - Nhấn `Ctrl+K` mở **Quick Access Command Palette** → gõ tên resource → bấm `Enter` → xác minh toast mở thành công.
  - Mở **Project Detail → Open Workspace** → chọn cả 2 resource (1 hợp lệ + 1 missing) → xác nhận mở → xác minh hiển thị báo cáo kết quả thành công 1 / lỗi 1.
  - Vào **Settings** → kiểm tra phần cấu hình Global Shortcut, đổi/bật tắt và xác nhận lưu bền vững sau restart!
- Cập nhật `docs/PROGRESS.md` và tạo `docs/plan/2026-12-09/progress-phase-5.md`.
- **Commit dự kiến**: `test(phase5): add unit, integration, and e2e tests for kanban, quick access, shortcut, and workspace`

---

## 6. Tiêu chí hoàn thành (Definition of Done)

- [x] Migration `005_workspace_selection.sql` chạy sạch trên DB mới và DB đã có dữ liệu Phase 0–4.
- [x] **Kanban Board** hiển thị đủ các cột trạng thái, đổi trạng thái bằng kéo thả hoặc nút chuyển nhanh, đồng bộ ngay `completed_at` & Progress.
- [x] **Quick Access Command Palette** (`Ctrl+K`) tìm nhanh Project / Resource / Task và mở trực tiếp bằng bàn phím.
- [x] **Global Shortcut** đăng ký/hủy sạch sẽ ở Main Process, lưu trong SQLite `settings`, phát hiện và báo lỗi rõ ràng khi bị xung đột phím tắt mà không làm hỏng cài đặt cũ.
- [x] **Project Workspace Launcher** hiển thị danh sách chọn & xác nhận trước khi mở nhiều tài nguyên; lỗi ở 1 tài nguyên không ngăn các tài nguyên còn lại tiếp tục mở.
- [x] Toàn bộ `typecheck`, `build`, `test:unit`, `test:integration` và 5/5 bộ `test:e2e` đều pass 100%.
