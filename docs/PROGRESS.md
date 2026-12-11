# Project Hub — Tiến độ phát triển (PROGRESS)

> Tài liệu tham chiếu: [PROJECT_HUB_PDD_v0.1.md](../PROJECT_HUB_PDD_v0.1.md)  
> Cập nhật lần cuối: 11/12/2026

## Trạng thái tổng quan

- [x] Xác định concept và nhóm tính năng (PDD v0.1).
- [x] Soạn thiết kế sơ bộ và roadmap.
- [x] Tạo cấu trúc thư mục dự án và tài liệu theo dõi (`README.md`, `AGENTS.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`).
- [x] Xác nhận stack kỹ thuật và phạm vi MVP (`DEC-002` → `DEC-008` trong [DECISIONS.md](./DECISIONS.md)).
- [x] Khởi tạo repository, `package.json` và môi trường phát triển.
- [x] Triển khai **Phase 0 (Foundation)** và **Phase 1 (Project & Resource vertical slice)**.
- [x] Triển khai **Phase 2 (Task Management, Milestones, Categories & Task Context)**.
- [x] Triển khai **Phase 3 (Dashboard, Calendar, Schedules & Project Notes)**.
- [x] Triển khai **Phase 4 — MVP Release (Settings, Backup/Restore có rollback & Windows NSIS Installer)**.
- [x] Triển khai **Phase 5 — Productivity (Kanban, Quick Access `Ctrl+K`, Global Shortcut & Workspace Launcher)**.
- [x] Triển khai **Phase 6 — Integrations (Git Read-Only, Daily Planning & Relative Path)** — hoàn tất toàn bộ Roadmap PDD v0.1.

## Roadmap theo Phase

| Phase | Phạm vi chính | Điều kiện hoàn thành | Trạng thái |
|---|---|---|---|
| **Phase 0 — Foundation** | Scaffold Electron/React/TS/Vite/Tailwind, SQLite + migrations (UUID), IPC an toàn, layout chính | App chạy, DB tồn tại sau restart, IPC chặn sender/payload sai | **Hoàn thành** |
| **Phase 1 — Project & Resource** | Project CRUD, root folder, Resource CRUD, file/folder picker, open/reveal/check/relink | Tạo project và mở folder/file; xử lý missing path & relink; không xóa file gốc | **Hoàn thành (chờ smoke test thủ công Explorer thật)** |
| **Phase 2 — Task Management** | Task CRUD, category, priority, deadline, Task Context, milestone, progress | Lọc Today/Upcoming/Overdue đúng, progress chính xác, ràng buộc cùng project | **Hoàn thành** |
| **Phase 3 — Dashboard & Calendar** | Dashboard summary, Today/Overdue, Calendar month view, schedules, notes | Dữ liệu đồng nhất giữa Dashboard, Projects, Tasks, Calendar | **Hoàn thành** |
| **Phase 4 — MVP Release** | Backup/restore an toàn, light/dark/system theme, unit/integration/E2E tests, Windows installer | Cài và chạy trên Windows sạch, không mất dữ liệu | **Hoàn thành (chờ cài thử `.exe` trên máy Windows sạch)** |
| **Phase 5 — Productivity** | Kanban, Quick Access (command palette), global shortcut, workspace launcher | Mở nhanh tài nguyên, xử lý shortcut conflict | **Hoàn thành** |
| **Phase 6 — Integrations** | Git read-only (branch/dirty), daily planning, relative path | Git read-only không commit/push; kế hoạch ngày chỉnh sửa được | **Hoàn thành** |

## Nhật ký phiên làm việc

### 11/12/2026 (Phiên 13) — Cải tiến `TaskDetailModal`: Thư mục gốc mặc định, Mở bằng App & Header Actions
- **Kế hoạch**: [docs/plan/2026-12-11/task-detail-root-resource-and-actions.md](./plan/2026-12-11/task-detail-root-resource-and-actions.md)
- **Nhánh**: `feat/task-detail-root-resource-and-actions`
- **Đã làm**:
  - Mở rộng `src/renderer/components/ui/Modal.tsx` hỗ trợ `headerActions`, `headerSubtitle`, `titleClassName` và `disableEscape` để đặt cụm nút thao tác ngang hàng tiêu đề và kéo sát cụm badge ngay dưới tiêu đề modal.
  - Cập nhật `src/renderer/features/tasks/TaskDetailModal.tsx`:
    - Tăng cỡ chữ tiêu đề công việc (`text-xl font-bold leading-snug tracking-tight`) và đưa cụm badge (`Trạng thái`, `Độ ưu tiên`, `Dự án`, `Cột mốc`, `Danh mục`) lên sát ngay bên dưới tiêu đề trong header.
    - Đưa nút **Chỉnh sửa** (chỉ hiển thị icon cây bút `Pencil`) lên ngang hàng với tiêu đề và bổ sung nút **Xóa công việc** (chỉ hiển thị icon thùng rác `Trash2`) ngay bên cạnh, kèm hộp thoại xác nhận `ConfirmDialog` đảm bảo `DATA-001`.
    - Cho phép chọn `[Thư mục gốc mặc định]` (`project.rootPath`) như một tài nguyên để gắn vào công việc ngay cả khi dự án chưa đăng ký tài nguyên nào (tự động tạo tài nguyên loại `FOLDER` và gắn vào task).
    - Hỗ trợ **liên kết nhiều tài nguyên** trực tiếp từ `TaskDetailModal`: thêm nút **`+ Thêm tài nguyên`** (mở `ResourceFormModal` và tự động gắn tài nguyên vừa tạo vào task) cùng chế độ **`Chọn nhiều`** (checkbox list gắn hàng loạt khi có từ 2 tài nguyên chưa gắn trở lên).
    - Tích hợp cụm nút tách **`Mở bằng <logo ứng dụng> | ▾`** ngay trên từng dòng tài nguyên cục bộ gắn trong `TaskDetailModal` (nhớ ứng dụng ưu tiên theo dự án + mở `OpenWithAppModal` để đổi ứng dụng).
  - Cập nhật `src/renderer/features/tasks/TaskFormModal.tsx` bổ sung tùy chọn checkbox `Thư mục gốc mặc định (<tên dự án>)` ngay khi tạo mới công việc trong dự án chưa có tài nguyên thư mục gốc.
  - Mở rộng bộ kiểm thử Playwright Electron E2E (`tests/e2e/open-with-app.e2e.mjs`) xác minh toàn bộ luồng gắn thư mục gốc mặc định, mở tài nguyên task bằng ứng dụng ngoài, và xóa task từ nút thùng rác trên header mà không ảnh hưởng thư mục thật trên ổ đĩa.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (43/43 tests trên 8 files)
  - `npm run test:integration`: **PASS** (15/15 tests trên 7 files)
  - `npm run test:e2e`: **PASS** (8/8 Playwright Electron E2E suites)
  - `impeccable detect src/renderer/`: **PASS** (0 anti-patterns)
  - Đã xác minh trực quan ảnh chụp `TaskDetailModal` trước và sau khi gắn thư mục gốc mặc định.

### 10/12/2026 (Phiên 12) — Mở thư mục / tệp dự án bằng ứng dụng tùy chọn (`Open with App`)
- **Kế hoạch**: [docs/plan/2026-12-10/open-project-with-external-app.md](./plan/2026-12-10/open-project-with-external-app.md)
- **Nhánh**: `feat/open-with-external-app`
- **Đã làm**:
  - Thêm migration `007_external_apps.sql` (bảng `external_apps` dùng `UUID` + `deleted_at` theo `DEC-008`), Zod schemas (`src/shared/schemas/externalApp.schema.ts`), và 5 kênh IPC mới (`externalApps:list`, `create`, `delete`, `pickExecutable`, `open`).
  - Xây dựng `src/main/adapters/launcher/index.ts` tự động nhận diện các IDE/Editor/Terminal đã cài trên Windows (Antigravity, Antigravity IDE, VS Code, Cursor, Windsurf, Android Studio, IntelliJ IDEA, PyCharm, WebStorm, Rider, GoLand, Sublime Text, Notepad++, Windows Terminal, Blender, Notepad) và khởi chạy an toàn bằng `spawn(exePath, args, { shell: false, detached: true })` (chỉ chấp nhận `.exe`, không nội suy shell, tự truyền `-d <folder>` cho `wt.exe`).
  - Xây dựng `ExternalAppRepository`, `ExternalAppService`, IPC handler, Preload API và `dataClient.externalApps`.
  - Tạo hộp thoại `OpenWithAppModal.tsx` và nút tách **`Mở bằng <logo ứng dụng> | ▾`** trên header `ProjectDetailView.tsx` cùng nút **`Mở bằng <logo>`** trên từng dòng tài nguyên cục bộ trong `ResourceListPanel.tsx`; trích xuất trực tiếp icon `.exe` thật bằng Electron `app.getFileIcon`, lưu ứng dụng ưu tiên theo từng dự án để bấm 1 lần mở ngay, và hỗ trợ chuyển mục tiêu hoặc thêm/gỡ file `.exe` tùy chọn trong SQLite.
  - Bổ sung đầy đủ Unit test (`tests/unit/external-apps.test.ts`), SQLite Integration test (`tests/integration/external-apps-sqlite.test.ts`) và Playwright Electron E2E test (`tests/e2e/open-with-app.e2e.mjs`).
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (43/43 tests trên 8 files)
  - `npm run test:integration`: **PASS** (15/15 tests trên 7 files)
  - `npm run test:e2e`: **PASS** (8/8 Playwright Electron E2E suites)
  - `impeccable detect src/renderer/`: **PASS** (0 anti-patterns)
  - Lưu ý: smoke test mở ứng dụng thật (VS Code / Antigravity / Android Studio / Windows Terminal) trên desktop Windows để người dùng xác minh trực tiếp (E2E tự động chạy ở chế độ `PROJECT_HUB_E2E_MOCK_OS=1` sau khi qua đủ bước kiểm tra file `.exe` và đường dẫn thật).

### 09/12/2026 (Phiên 11) — Đóng gói lại bộ cài Windows `.exe` & Tích hợp tìm kiếm Taskbar Windows
- **Nhánh**: `build/windows-exe-taskbar-search`
- **Đã làm**:
  - Bổ sung `app.setAppUserModelId('com.projecthub.desktop')` trong `src/main/index.ts` (khớp `appId` trong `electron-builder.yml`) để Windows Taskbar, Start Menu và thanh tìm kiếm nhận diện chuẩn ứng dụng **Project Hub**.
  - Đóng gói lại bản cài đặt mới nhất `release/Project-Hub-Setup-0.1.0.exe` (chứa toàn bộ Phase 0 → Phase 6, Cozy RPG, Rich Text, i18n và UI góc vuông mới nhất).
  - Cài đặt ứng dụng trên máy Windows và xác minh shortcut Start Menu + `Get-StartApps` để tìm nhanh từ thanh tìm kiếm Taskbar.
  - Gỡ bỏ hiển thị mô tả thô (HTML) trên thẻ dự án trong `ProjectListView.tsx` cho gọn và đóng gói/cài đặt lại bộ cài `.exe` mới nhất.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run test:unit`: **PASS** (38/38)
  - `npm run test:integration`: **PASS** (14/14)
  - `npm run dist:win`: **PASS** (`release/Project-Hub-Setup-0.1.0.exe`)

### 09/12/2026 (Phiên 10) — Tinh chỉnh giao diện toàn ứng dụng (Impeccable UI Polish, giữ nguyên Cozy Workspace + RPG Theme)
- **Kế hoạch**: [docs/plan/2026-12-09/ui-polish-cozy-workspace.md](./plan/2026-12-09/ui-polish-cozy-workspace.md)
- **Nhánh**: `feat/ui-polish-cozy-workspace`
- **Đã làm**:
  - Tinh chỉnh nền tảng CSS trong `src/renderer/styles/globals.css`: tăng tương phản nút chính Sage và chữ phụ Dark mode đạt chuẩn WCAG AA, đồng bộ `accent-color` (hết checkbox cam mặc định trên Windows), `::selection`, `caret-color`, `:focus-visible`, và sửa anti-pattern `side-tab` ở `.cozy-rich-editor blockquote`.
  - Mở rộng chiều rộng mặc định `Sidebar.tsx` (`252px` → `264px`) để dòng phụ đề không bị cắt `...`, làm dịu viền 2 cụm điều hướng, chuẩn hóa chiều cao `h-9` trên `Topbar.tsx` và thêm `tabular-nums` cho số liệu/tiến độ (`StatusBadge.tsx`).
  - Tinh gọn bố cục Hero Banner, thẻ KPI và lịch cá nhân trong `DashboardView.tsx` (hiển thị trọn tiêu đề sự kiện, tăng độ tương phản Dark mode); sửa lỗi rớt dòng nút `Thêm hôm nay & quá hạn` và bỏ đếm tiến độ lặp ở `DailyPlanningView.tsx`.
  - Xử lý anti-pattern `border-t-4` trên góc bo cột Kanban (`TaskKanbanBoard.tsx`) bằng chấm trạng thái ở tiêu đề cột; đồng bộ màu `Cột mốc` (Cozy Gold) và `Lịch cá nhân` (Misty Botanical Slate) thay cho tím/xanh lơ lệch theme trên `CalendarView.tsx`, `TaskKanbanBoard.tsx`, `TaskListPanel.tsx` và `ResourceListPanel.tsx`.
  - Loại bỏ nút `+ Thêm công việc` / `+ Thêm lịch` bị trùng ngay dưới Topbar ở màn hình cấp cao nhất, Việt hóa nút `Context` → `Chi tiết`, và bổ sung biểu tượng + dấu tick chọn đồng nhất trong `SettingsView.tsx`.
  - Chuyển hệ thống hình khối toàn ứng dụng từ bo tròn lớn (`rounded-xl`/`2xl`/`full`) sang **góc vuông sắc nét hài hòa** (`--radius-*: 2px`, thanh tiến độ/scrollbar `0px`, chuyển toàn bộ badge/pill/khung icon sang góc vuông `rounded-sm`, chỉ giữ hình tròn nhỏ cho chấm màu phân loại & nút tick hoàn thành).
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS** (renderer bundle `507.85 kB`)
  - `npm run test:unit`: **PASS** (38/38 tests trên 7 files)
  - `npm run test:integration`: **PASS** (14/14 tests trên 6 files)
  - `npm run test:e2e`: **PASS** (7/7 Playwright Electron E2E suites)
  - `impeccable detect src/renderer/`: **PASS** (0 anti-patterns found)
  - Kiểm tra trực quan 10 ảnh chụp màn hình thật (Light & Dark mode) trước và sau khi tinh chỉnh.

### 09/12/2026 (Phiên 9) — Mô tả Markdown cho Dự án/Công việc, Hộp thoại Công việc rộng rãi & Cài đặt Ngôn ngữ (vi/en)
- **Kế hoạch**: [docs/plan/2026-12-09/markdown-description-and-i18n.md](./plan/2026-12-09/markdown-description-and-i18n.md)
- **Đã làm**:
  - Thêm bộ phân tích & hiển thị Markdown thuần React an toàn (`src/shared/domain/markdown.ts`, `MarkdownView.tsx`, `MarkdownEditor.tsx`) hỗ trợ tiêu đề, danh sách/checklist, in đậm/nghiêng, code block, bảng, blockquote và liên kết `http`/`https` (không dùng `dangerouslySetInnerHTML`); nâng giới hạn mô tả dự án & công việc lên 50.000 ký tự và giữ nguyên thụt dòng khi dán file `.md`.
  - Bổ sung tab **Mô tả** ở vị trí đầu tiên (mặc định khi mở dự án) trong `ProjectDetailView.tsx` kèm trình chỉnh sửa Markdown trực tiếp (`Viết` / `Chia đôi` / `Xem trước`).
  - Mở rộng `TaskFormModal.tsx` (`max-w-4xl`), `ProjectFormModal.tsx` (`max-w-3xl`), `TaskDetailModal.tsx` (`max-w-3xl`) và `Modal.tsx` (cuộn mượt `max-h-[90vh]`) để dán nguyên file `.md` thoáng mắt và hiển thị đúng định dạng.
  - Xây dựng hệ thống đa ngôn ngữ `src/renderer/lib/i18n.tsx` (`vi` / `en`), bỏ toàn bộ đóng mở ngoặc tiếng Anh khi ở chế độ Tiếng Việt, bổ sung mục cài đặt **Ngôn ngữ** trong `SettingsView.tsx` lưu bền vững vào SQLite `settings`.
  - Sắp xếp lại bố cục phần đầu `ProjectDetailView.tsx` theo wireframe 3 hàng gọn gàng (Hàng 1: Nút quay lại + Tên dự án + Trạng thái ↔ Thanh chức năng Ghim/Sửa/Lưu trữ/Xóa; Hàng 2: Thanh đường dẫn + nút sao chép ↔ Mở thư mục gốc / Mở không gian làm việc; Hàng 3: Thanh tab ↔ Thanh tiến độ gọn).
  - Loại bỏ tab `Thông tin` trùng lặp và bỏ icon cạnh tab `Mô tả`; nâng cấp ô mô tả thành trình soạn thảo WYSIWYG (`RichTextEditor.tsx`, `RichTextView.tsx`, `richText.ts`) giữ nguyên định dạng bảng/in đậm/danh sách khi dán trực tiếp (lọc XSS an toàn không dùng `dangerouslySetInnerHTML`) và tách riêng nút **`Thêm tệp .md`** để nhập và định dạng file Markdown.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS** (renderer bundle `493.79 kB`)
  - `npm run test:unit`: **PASS** (37/37 tests trên 7 files)
  - `npm run test:integration`: **PASS** (14/14 tests trên 6 files)
  - `npm run test:e2e`: **PASS** (7/7 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 8) — Giao diện Cozy Workspace + RPG & Sidebar 2 cụm co giãn
- **Kế hoạch**: [docs/plan/2026-12-09/cozy-rpg-theme-and-resizable-sidebar.md](./plan/2026-12-09/cozy-rpg-theme-and-resizable-sidebar.md)
- **Đã làm**:
  - Áp dụng bảng màu **Cozy Workspace + RPG** (`Cream #F5F1E8`, `Sand #DCD5C6`, `Sage #86A789`, `Gold #C49A6C`, `Forest #303B35`) đồng bộ toàn ứng dụng trong `src/renderer/styles/globals.css` cho cả Light & Dark mode.
  - Thêm mô-đun thuần `src/shared/domain/rpg.ts` tính **Level, Rank, XP, Daily XP earned và Skill Tree** từ dữ liệu task & category thật trong SQLite (không đổi schema DB).
  - Thiết kế lại `Sidebar.tsx`: tách rõ thành **2 cụm** (`Tổng quan & Lịch` và `Không gian làm việc`), bổ sung **thanh kéo co giãn trái/phải** (`188px–400px` + chế độ thu gọn icon `72px`, double-click đặt lại mặc định, lưu trong `localStorage`) và căn chữ gọn 1 dòng không bị gãy hàng.
  - Nâng cấp `DashboardView.tsx` & `DailyPlanningView.tsx` với Hero Banner **Life Adventure — Every day is a new quest.**, thẻ `Level / XP`, **Daily Quests (+XP)**, **Skill Tree** (kèm nút khởi tạo nhanh 5 kỹ năng mẫu) và `Daily XP earned`.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS** (renderer bundle `461.77 kB`)
  - `npm run test:unit`: **PASS** (33/33 tests trên 6 files)
  - `npm run test:integration`: **PASS** (14/14 tests trên 6 files)
  - `npm run test:e2e`: **PASS** (7/7 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 7) — Hoàn tất Phase 6 (Integrations: Git Read-Only, Daily Planning & Relative Path)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress-phase-6.md](./plan/2026-12-09/progress-phase-6.md)
- **Đã làm**:
  - Thêm migration `006_daily_plans_and_relative_path.sql` (`resources.is_relative` và bảng `daily_plan_items`), bộ helper `relativePath.ts` (chặn path traversal `..`), và chức năng chuyển hàng loạt tài nguyên trong `project.rootPath` sang đường dẫn tương đối (`resources:convertToRelative`).
  - Triển khai **Git Integration (Read-Only)** (`src/shared/domain/git.ts`, `src/main/adapters/git/index.ts`, `GitService`, `GitStatusBadge`) sử dụng `execFile('git', ['status', '--porcelain=v1', '--branch'])` không shell interpolation, timeout 4s, hiển thị branch & Clean/Dirty trên Project Detail Header và resource `GIT_LOCAL`.
  - Xây dựng màn hình **Kế hoạch ngày (Daily Planning)** (`DailyPlanRepository`, `DailyPlanService`, `DailyPlanningView`) chọn danh sách ưu tiên theo ngày, sắp xếp `↑`/`↓`, ghi chú inline, tick hoàn thành, thêm nhanh task Hôm nay & Quá hạn mà **không tự đổi `due_date` gốc**; gắn lối tắt trên Sidebar và Dashboard.
  - Viết đầy đủ Unit, SQLite Integration (gồm test Git repo thật và test di chuyển thư mục dự án với Relative Path) và Playwright Electron E2E test cho Phase 6.
- **Đang làm**: Hoàn tất toàn bộ **Phase 0 → Phase 6** theo [PROJECT_HUB_PDD_v0.1.md](../PROJECT_HUB_PDD_v0.1.md).
- **Blockers / Lưu ý chưa xác minh tự động**:
  - Smoke test thủ công trên Windows thật (mở Windows Explorer thật, thử Global Shortcut từ ngoài app, và chạy lại `npm.cmd run dist:win` để đóng gói bản cài đặt `.exe` mới nhất chứa Phase 5 & Phase 6).
- **Next steps**:
  1. Chạy `npm.cmd run dist:win` nếu muốn xuất bộ cài `Project-Hub-Setup-0.1.0.exe` mới nhất gồm đủ Phase 0 → Phase 6.
  2. (Tùy chọn tương lai theo `DEC-008`) Mở rộng đồng bộ đa thiết bị / Web / Mobile trên nền UUID + `deleted_at` + `dataClient` đã chuẩn bị sẵn.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (30/30 tests trên 5 files)
  - `npm run test:integration`: **PASS** (14/14 SQLite integration tests trên 6 files)
  - `npm run test:e2e`: **PASS** (6/6 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 6) — Triển khai Phase 5 (Productivity)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress-phase-5.md](./plan/2026-12-09/progress-phase-5.md)
- **Đã làm**:
  - Thêm migration `005_workspace_selection.sql` (`in_workspace`), `ResourceService.openBatch()` mở nhiều tài nguyên độc lập chịu lỗi (tối đa 15 mục), và `WorkspaceLauncherModal` gắn vào nút `Open Workspace` trên Project Detail.
  - Xây dựng **Kanban Board** (`TaskKanbanBoard.tsx`) hỗ trợ kéo thả & chuyển cột nhanh bên cạnh List View.
  - Xây dựng **Quick Access Command Palette** (`Ctrl+K`, tìm kiếm không phân biệt dấu tiếng Việt cho Project/Resource/Task, mở thẳng tài nguyên bằng `Enter`).
  - Triển khai **Global Shortcut** (`src/main/adapters/shortcut/`, `SettingsService`, `will-quit` cleanup, phát hiện & phục hồi xung đột phím tắt) kèm giao diện cấu hình trong Settings.
- **Đang làm**: Hoàn tất Phase 5; sẵn sàng chuyển sang Phase 6 (Integrations) hoặc rebuild bản Windows installer mới.
- **Blockers**: Không có (smoke test phím tắt toàn cục thật trên Windows & Explorer thật để người dùng xác minh thủ công).
- **Next steps**:
  1. Lập plan và triển khai **Phase 6 — Integrations** (Git read-only, Daily Planning, Relative Path).
  2. Chạy lại `npm.cmd run dist:win` khi cần xuất bộ cài Windows mới nhất chứa đủ tính năng.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS** (renderer bundle `424.67 kB`)
  - `npm run test:unit`: **PASS** (24/24 tests)
  - `npm run test:integration`: **PASS** (11/11 SQLite integration tests)
  - `npm run test:e2e`: **PASS** (5/5 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 5) — Hoàn tất Phase 4 (MVP Release: Settings, Backup/Restore & Windows Installer)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress-phase-4.md](./plan/2026-12-09/progress-phase-4.md)
- **Đã làm**:
  - Thêm migration `004_settings.sql`, lớp `DatabaseContext` hỗ trợ live reconnect cho toàn bộ 8 repositories, và `SettingsRepository`.
  - Triển khai Backup/Restore SQLite an toàn (`src/main/adapters/backup/`): export bằng SQLite Online Backup API (`db.backup()`), restore 6 bước có kiểm tra toàn vẹn/schema trước, tự tạo bản `pre-restore`, đóng/xóa WAL cũ/mở lại và tự động rollback nếu có lỗi.
  - Xây dựng màn hình **Settings** (Theme `light`/`dark`/`system` lưu SQLite, mở thư mục dữ liệu `userData`, xuất/khôi phục backup kèm cảnh báo quyền riêng tư).
  - Cấu hình `electron-builder.yml`, tạo icon Windows `build/icon.ico`, và đóng gói thành công `release/Project-Hub-Setup-0.1.0.exe` (109.7 MB) kèm smoke test chạy thật `release/win-unpacked/Project Hub.exe`.
- **Đang làm**: Hoàn tất toàn bộ phạm vi **MVP (Phase 0 → Phase 4)**.
- **Blockers / Lưu ý chưa xác minh tự động**:
  - Smoke test thủ công mở Windows Explorer thật (`Open Root Folder` / `Explorer`) và cài thử `release/Project-Hub-Setup-0.1.0.exe` trên một máy Windows sạch không có môi trường dev.
- **Next steps**:
  1. Kiểm thử thủ công bản cài đặt `release/Project-Hub-Setup-0.1.0.exe` trên Windows.
  2. Nếu muốn tiếp tục hậu MVP: lập kế hoạch **Phase 5 — Productivity** (Kanban, Quick Access Command Palette, global shortcut, workspace launcher).
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (20/20 tests)
  - `npm run test:integration`: **PASS** (9/9 SQLite integration tests, gồm corrupt backup & rollback)
  - `npm run test:e2e`: **PASS** (4/4 Playwright Electron E2E suites)
  - `npm run dist:win` + packaged `.exe` smoke test: **PASS** (`Project-Hub-Setup-0.1.0.exe` 109.7 MB)

### 09/12/2026 (Phiên 4) — Triển khai Phase 3 (Dashboard, Calendar, Schedules & Project Notes)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress-phase-3.md](./plan/2026-12-09/progress-phase-3.md)
- **Đã làm**:
  - Thêm migration `003_notes_schedules.sql` (2 bảng `notes`, `schedules` với `UUID`, `deleted_at`, `CHECK(end_at > start_at)` và indexes).
  - Thêm calendar domain helpers (`src/shared/domain/calendar.ts`), Zod schemas, và 9 kênh IPC mới (`notes:*`, `schedules:*`, `dashboard:getSummary`) cùng mở rộng `milestones:list`.
  - Triển khai `NoteService`, `ScheduleService`, `DashboardService` tổng hợp dữ liệu trực tiếp từ nguồn gốc (không nhân bản task thành schedule).
  - Xây dựng tab **Ghi chú (Notes)** trong Project Detail, màn hình **Calendar (Month View)** tổng hợp 3 nguồn sự kiện + CRUD lịch cá nhân, và màn hình **Dashboard** mặc định với 4 KPI cards bấm nhảy thẳng sang màn hình đã lọc, Quick Access mở tài nguyên 1 click và tick hoàn thành task trực tiếp.
- **Đang làm**: Hoàn tất Phase 3; sẵn sàng lập plan cho **Phase 4 — MVP Release**.
- **Blockers**: Không có (smoke test mở Explorer thật trên Windows để người dùng xác minh trực tiếp bằng `npm.cmd run dev`).
- **Next steps**:
  1. Lập kế hoạch và triển khai **Phase 4 — MVP Release** (Settings, Backup/Restore SQLite an toàn có rollback, kiểm thử backup/restore, và `electron-builder` Windows installer).
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (20/20 tests)
  - `npm run test:integration`: **PASS** (6/6 SQLite integration suites)
  - `npm run test:e2e`: **PASS** (3/3 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 3) — Triển khai Phase 2 (Tasks, Milestones, Categories & Task Context)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress-phase-2.md](./plan/2026-12-09/progress-phase-2.md)
- **Đã làm**:
  - Thêm migration `002_tasks_milestones_categories.sql` (4 bảng `milestones`, `categories`, `tasks`, `task_resources` với `UUID`, `deleted_at`, indexes và FK constraints).
  - Thêm pure domain helpers (`src/shared/domain/`), Zod schemas, và 15 kênh IPC mới (`tasks:*`, `milestones:*`, `categories:*`, `resources:attachToTask`/`detachFromTask`).
  - Triển khai đầy đủ Repositories, Services (validate cùng project trong transaction, tự quản lý `completed_at`, lọc ngày địa phương Today/Upcoming/Overdue/Completed), IPC handlers, Preload API và `dataClient`.
  - Xây dựng màn hình **Tasks**, **Category Manager**, **Task Context Modal** (mở tài nguyên trực tiếp từ task), **Milestones Panel** và **Progress Bar** trên Project Card & Project Detail Header.
- **Đang làm**: Hoàn tất Phase 2; sẵn sàng lập plan cho Phase 3 (Dashboard & Calendar).
- **Blockers**: Không có (smoke test mở Explorer thật trên Windows vẫn để người dùng kiểm tra thủ công bằng `npm.cmd run dev`).
- **Next steps**:
  1. Lập kế hoạch và triển khai **Phase 3 — Dashboard, Calendar, Schedules & Notes**.
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (15/15 tests)
  - `npm run test:integration`: **PASS** (4/4 SQLite integration suites)
  - `npm run test:e2e`: **PASS** (2/2 Playwright Electron E2E suites)

### 09/12/2026 (Phiên 2) — Triển khai Phase 0 & Phase 1 (Project → Resource → Open Explorer)
- **Chi tiết đầy đủ**: [docs/plan/2026-12-09/progress.md](./plan/2026-12-09/progress.md)
- **Đã làm**:
  - Chốt `DEC-002` → `DEC-008` (Tailwind CSS, Electron 40.10.6, React 19, TypeScript, Vite 8, `better-sqlite3` 13.2.0, Zod 4, Vitest 5, Playwright Electron, `UUID` + `deleted_at` + `device_id`).
  - Scaffold đầy đủ build pipeline (`esbuild` bundle main/preload hỗ trợ `sandbox: true`, Vite + Tailwind v4 cho renderer).
  - Triển khai tầng `src/shared/` (types, security constants, Zod schemas, 15 IPC contracts), SQLite connection + migration `001_initial_projects_resources.sql`.
  - Triển khai bảo mật `SEC-001` (sender validation, window navigation guards, chặn URL scheme ngoài `http`/`https` và chặn file thực thi nguy hiểm) và nguyên tắc `DATA-001` (không xóa file gốc).
  - Triển khai đầy đủ Project CRUD, Root Folder, Project Detail, Resource CRUD/Picker/Open/Reveal/Copy/Pin/Check/Relink UI kèm light/dark theme.
  - Viết và chạy pass toàn bộ Unit, Integration (SQLite thật) và Electron E2E tests.
- **Đang làm**: Hoàn tất Phase 0–1; chuẩn bị sang Phase 2.
- **Blockers / Lưu ý chưa xác minh tự động**:
  - Smoke test mở Windows Explorer & file/URL thật trên desktop Windows cần người dùng xác minh trực tiếp bằng `npm run dev` (E2E hiện dùng `PROJECT_HUB_E2E_MOCK_OS=1` sau khi đã chạy đủ bước kiểm tra bảo mật và filesystem thật).
- **Next steps**:
  1. Smoke test thủ công `npm run dev` trên Windows (chọn folder thật, bấm `Open Root Folder`, `Explorer`, đổi tên folder và thử `Relink`).
  2. Lập kế hoạch và triển khai **Phase 2 — Task Management** (`tasks`, `milestones`, `categories`, `task_resources`).
- **Test results**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run build`: **PASS**
  - `npm run test:unit`: **PASS** (8/8 tests)
  - `npm run test:integration`: **PASS** (2/2 SQLite integration tests)
  - `npm run test:e2e`: **PASS** (Playwright Electron E2E full flow)

### 09/12/2026 (Phiên 1) — Khởi tạo cấu trúc thư mục & kế hoạch
- **Đã làm**:
  - Đọc `PROJECT_HUB_PDD_v0.1.md` và thiết lập cây thư mục đầy đủ cho `src/main`, `src/preload`, `src/renderer`, `src/shared`, `tests`, `docs`, `build`, `scripts`.
  - Tạo `README.md`, `.gitignore`, `AGENTS.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` (kèm `DEC-008`), và kế hoạch đầu tiên tại `docs/plan/2026-12-09/phase-0-foundation-and-project-resource.md`.
