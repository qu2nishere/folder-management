# PROJECT HUB — Project Design Document

> Phiên bản: 0.1 | Trạng thái: Concept / Draft | 09/12/2026
> Tên Project Hub và các quyết định kỹ thuật bên dưới là đề xuất, chưa được người dùng xác nhận.

## 1. Tổng quan

Project Hub là ứng dụng desktop quản lý dự án và công việc cá nhân, kết hợp quản lý đường dẫn tài nguyên trên máy tính. Mục tiêu là tạo một nơi tập trung để biết cần làm gì, dự án đang ở đâu và mở ngay tài nguyên cần thiết mà không phải tìm qua nhiều thư mục.

### Mục tiêu
- Quản lý nhiều dự án đồng thời, bao gồm dự án phần mềm, game, học tập và công việc cá nhân.
- Theo dõi task, deadline, milestone và tiến độ.
- Liên kết trực tiếp folder, file, website, repository và workspace.
- Hoạt động offline, dữ liệu lưu trên máy người dùng.
- Giảm thao tác chuyển đổi giữa các công cụ.

### Ngoài phạm vi MVP
Đồng bộ cloud, tài khoản, cộng tác nhiều người, mobile app, chỉnh sửa nội dung file trực tiếp, Git write operations và AI tự động lập kế hoạch.

## 2. Định hướng sản phẩm

Ứng dụng không thay thế File Explorer, IDE hoặc công cụ Git. Resource là tham chiếu đến tài nguyên gốc, không phải bản sao. Xóa project hoặc resource trong ứng dụng không được xóa file/folder thật.

Đối tượng ban đầu: một người dùng trên Windows. Không yêu cầu internet, ngoại trừ khi mở URL hoặc dùng công cụ bên ngoài cần mạng.

## 3. Công nghệ đề xuất

| Thành phần | Công nghệ |
|---|---|
| Desktop runtime | Electron |
| UI | React + TypeScript + Vite |
| Styling | Tailwind CSS hoặc CSS Modules (chưa chốt) |
| Database | SQLite, better-sqlite3 (đề xuất) |
| Validation | Zod |
| State | React state; Zustand khi cần shared state |
| Testing | Vitest, Playwright cho Electron |
| Packaging | electron-builder |

Electron được chọn vì hỗ trợ React và thao tác hệ điều hành thuận tiện. Đổi lại, dung lượng và RAM có thể cao hơn Tauri. Cần kiểm tra tương thích native module SQLite với phiên bản Electron và rebuild khi đóng gói.

## 4. Kiến trúc

```mermaid
flowchart TD
  UI[React Renderer] --> API[Preload typed API]
  API --> IPC[IPC Handlers - Main Process]
  IPC --> S[Application Services]
  S --> R[Repositories]
  R --> DB[(SQLite)]
  S --> OS[Filesystem / Electron Shell]
  S --> G[Git adapter - later]
```

Renderer không truy cập trực tiếp Node.js, SQLite hoặc filesystem. Main process xử lý nghiệp vụ và tích hợp OS. Preload chỉ expose API cụ thể bằng contextBridge. Bật contextIsolation, sandbox và tắt nodeIntegration; kiểm tra sender, payload, quyền truy cập và URL tại IPC. Không expose API chạy lệnh shell tùy ý.

## 5. Các màn hình

### 5.1 Dashboard
- Tổng số dự án đang hoạt động, task hôm nay, task quá hạn, task hoàn thành.
- Danh sách dự án gần đây và tiến độ.
- Upcoming deadlines, Quick Access, lịch ngắn hạn.
- Click card để điều hướng đến danh sách tương ứng đã lọc.

### 5.2 Projects
- Grid/List, tìm kiếm, lọc trạng thái, sắp xếp, ghim dự án.
- Tạo, sửa, archive, xóa dự án (xác nhận trước khi xóa).
- Project Detail: Overview, Tasks, Milestones, Resources, Notes.
- Header có tên, trạng thái, tiến độ, Open Root Folder và Open Workspace (giai đoạn sau).

### 5.3 Tasks
- List view trong MVP; Kanban ở giai đoạn sau.
- Tên, mô tả, project, milestone tùy chọn, trạng thái, priority, deadline, category.
- Lọc Today, Upcoming, Overdue, Completed, theo project.
- Task độc lập không thuộc project được đề xuất để quản lý việc cá nhân.
- Task có thể liên kết nhiều resource đã tồn tại (Task Context).

### 5.4 Resources
- Danh sách tài nguyên theo project, loại và trạng thái tồn tại.
- Thêm bằng file/folder picker hoặc nhập URL; hỗ trợ copy path, open, reveal in Explorer, sửa, bỏ liên kết.
- Kiểm tra đường dẫn không còn tồn tại, cho phép chọn lại vị trí.
- Ghim tài nguyên thường dùng.

### 5.5 Calendar
- Month view, hiển thị deadline của task, milestone và sự kiện cá nhân.
- Click sự kiện mở chi tiết nguồn.
- Deadline hiển thị từ dữ liệu gốc, không tạo bản sao Schedule cho mỗi task.

### 5.6 Settings
- Theme, thư mục dữ liệu, backup/restore, tùy chọn khởi động.
- MVP chỉ cần theme và backup/restore cơ bản.

## 6. UX và bố cục

Tham khảo [Task and Project Management Dashboard — Bogdan Falin / QClay](https://dribbble.com/shots/21873297-Task-and-Project-Management-Dashboard). Đây là nguồn cảm hứng, không phải yêu cầu sao chép giao diện.

```text
+----------------+--------------------------------------------+
| PROJECT HUB    | Search...                     + New       |
| Dashboard      +--------------------------------------------+
| Projects       | Active projects | Today | Overdue | Done   |
| Tasks          +--------------------------------------------+
| Resources      | Projects in progress   | Today's tasks     |
| Calendar       | [Project card]         | [ ] Task A        |
|                | [Project card]         | [ ] Task B        |
| Pinned         +------------------------+-------------------+
| Finance App    | Quick access           | Upcoming          |
| Game Project   | Folder / File / URL    | Calendar          |
| Settings       |                        |                   |
+----------------+--------------------------------------------+
```

Định hướng desktop productivity, sidebar cố định, vùng nội dung rộng, light/dark theme, thao tác bàn phím, trạng thái loading/empty/error rõ ràng. Không phụ thuộc màu sắc duy nhất để biểu thị trạng thái. Kích thước cửa sổ tối thiểu đề xuất 1024×640; cần kiểm thử thực tế.

## 7. Resource Management — chức năng trọng tâm

### 7.1 Loại tài nguyên

| Type | Ví dụ | Hành vi mặc định |
|---|---|---|
| FOLDER | C:\\Projects\\finance-app | Mở Explorer |
| FILE | DESIGN.md, PDF, Word, Excel | Mở bằng ứng dụng mặc định |
| WORKSPACE | finance.code-workspace | Mở bằng ứng dụng đã liên kết |
| GIT_LOCAL | C:\\Projects\\finance-app | Mở folder repository |
| URL | https://github.com/... | Mở trình duyệt |

### 7.2 Ví dụ project

**Finance App — In Progress**

| Tên | Loại | Đường dẫn |
|---|---|---|
| Frontend | Folder | `C:\Projects\finance-app\frontend` |
| Backend | Folder | `C:\Projects\finance-app\backend` |
| Technical Design | File | `C:\Projects\finance-app\docs\DESIGN.md` |

### 7.3 Luồng mở tài nguyên

```mermaid
flowchart TD
 A[Click Open] --> B[IPC: open resource by ID]
 B --> C[Load resource from DB]
 C --> D{Resource type}
 D -->|URL| E[Validate HTTP/HTTPS]
 D -->|Local| F[Check path and type]
 E --> G[Open external browser]
 F -->|Valid| H[Open with Electron shell]
 F -->|Missing or inaccessible| I[Show error and relink option]
```

- Dùng `shell.openPath()` cho local path; chuỗi rỗng nghĩa là thành công, chuỗi khác rỗng là thông báo lỗi.
- Dùng `shell.showItemInFolder()` để reveal file và `shell.openExternal()` cho URL HTTP/HTTPS hợp lệ.
- Dùng `dialog.showOpenDialog()` để chọn file/folder.
- Kiểm tra path tồn tại bằng filesystem API, phân biệt missing, inaccessible và unknown.
- Không tự mở executable, script hoặc shortcut không đáng tin; MVP nên chặn các loại thực thi nguy hiểm và không hỗ trợ custom command.
- Không mở URL scheme tùy ý hoặc tự chạy shell command từ dữ liệu nhập.
- Kiểm tra lại khi người dùng mở resource; không giả định lần kiểm tra trước còn đúng.
- Có thể lưu path tương đối với project root ở giai đoạn sau để dễ di chuyển project.
- Nếu mở workspace nhiều tài nguyên, hiển thị danh sách chọn và xác nhận; lỗi một resource không ngăn các resource còn lại.

## 8. Quy tắc nghiệp vụ

| Đối tượng | Trạng thái |
|---|---|
| Project | PLANNED, IN_PROGRESS, ON_HOLD, COMPLETED, ARCHIVED |
| Task | TODO, IN_PROGRESS, BLOCKED, DONE, CANCELLED |
| Milestone | PLANNED, IN_PROGRESS, COMPLETED |
| Priority | LOW, MEDIUM, HIGH, URGENT |
| Resource availability | UNKNOWN, AVAILABLE, MISSING, INACCESSIBLE |

Tiến độ project MVP = số task DONE / tổng task không CANCELLED × 100. Không có task hợp lệ thì hiển thị 0% và nhãn chưa có task. Milestone tính tương tự trên task thuộc milestone. Project status được người dùng quản lý, không tự chuyển COMPLETED khi progress đạt 100%.

Today: task có due_date bằng ngày địa phương hiện tại và chưa DONE/CANCELLED. Overdue: due_date trước ngày hiện tại và chưa DONE/CANCELLED. Task không deadline không bị coi là overdue. Deadline dạng ngày không có giờ; sự kiện có giờ lưu timestamp UTC và hiển thị theo múi giờ địa phương.

Archive giữ dữ liệu nhưng ẩn khỏi danh sách mặc định. Xóa project phải cảnh báo các bản ghi liên quan sẽ bị xóa, không tác động file gốc.

## 9. Database Design

ID dùng INTEGER PRIMARY KEY cho MVP; timestamp dạng ISO 8601 UTC, date dạng YYYY-MM-DD. Bật `PRAGMA foreign_keys = ON` trên mỗi connection. Dùng migration có version, transaction cho thao tác nhiều bảng, parameterized queries.

| Table | Fields chính |
|---|---|
| projects | id, name, description, status, root_path nullable, color, is_pinned, start_date, due_date, created_at, updated_at |
| milestones | id, project_id FK, name, description, status, due_date, created_at, updated_at |
| categories | id, name unique, color |
| tasks | id, project_id FK nullable, milestone_id FK nullable, category_id FK nullable, title, description, status, priority, due_date, completed_at, created_at, updated_at |
| resources | id, project_id FK, name, type, target, description, is_pinned, availability, last_checked_at, created_at, updated_at |
| task_resources | task_id FK, resource_id FK; composite PK |
| notes | id, project_id FK, title, content, created_at, updated_at |
| schedules | id, project_id FK nullable, title, description, start_at, end_at, created_at, updated_at |
| settings | key PK, value |

```mermaid
erDiagram
 PROJECT ||--o{ MILESTONE : contains
 PROJECT o|--o{ TASK : contains
 PROJECT ||--o{ RESOURCE : links
 PROJECT ||--o{ NOTE : contains
 PROJECT o|--o{ SCHEDULE : schedules
 MILESTONE o|--o{ TASK : groups
 CATEGORY o|--o{ TASK : classifies
 TASK ||--o{ TASK_RESOURCE : references
 RESOURCE ||--o{ TASK_RESOURCE : referenced_by
```

### Ràng buộc
- Project name, task title, resource name/target không rỗng; không bắt buộc project name unique.
- Task có milestone thì milestone phải thuộc cùng project. Task độc lập không có milestone.
- Task-resource chỉ liên kết trong cùng project ở MVP; task độc lập chưa hỗ trợ resource.
- Project deletion: cascade tasks, milestones, resources, notes và schedules thuộc project; cascade bảng nối. Xóa milestone/category: SET NULL trên task tương ứng.
- completed_at được đặt khi DONE, xóa khi mở lại task.
- end_at phải sau start_at; due_date không trước start_date nếu cả hai có giá trị.
- Dùng CHECK cho enum và boolean; kiểm tra quan hệ cùng project trong service transaction, bổ sung trigger nếu cần.
- Index: tasks(project_id,status), tasks(due_date,status), milestones(project_id), resources(project_id), schedules(start_at), task_resources(resource_id).

## 10. IPC API contract (đề xuất)

| Channel | Mục đích |
|---|---|
| projects:list/get/create/update/archive/delete | Quản lý project |
| tasks:list/get/create/update/delete | Quản lý task |
| milestones:list/create/update/delete | Quản lý milestone |
| resources:list/create/update/delete | Quản lý liên kết |
| resources:pick | Chọn file hoặc folder |
| resources:open/reveal/check | Thao tác theo resource ID |
| resources:attachToTask/detachFromTask | Liên kết task-resource |
| categories:list/create/update/delete | Phân loại task |
| notes:list/create/update/delete | Ghi chú |
| schedules:list/create/update/delete | Lịch cá nhân |
| dashboard:getSummary | Tổng hợp dữ liệu |
| settings:get/update | Cấu hình |
| backup:export/import | Sao lưu/khôi phục |

Mọi API trả kết quả typed dạng `{ ok: true, data }` hoặc `{ ok: false, error: { code, message } }`. Validate input ở main process, không gửi stack trace hoặc dữ liệu nhạy cảm về renderer. Danh sách hỗ trợ filter/sort; pagination bổ sung khi cần.

## 11. Cấu trúc source code

```text
project-hub/
  src/
    main/
      index.ts
      ipc/
      services/
      repositories/
      database/
        migrations/
      adapters/
    preload/
      index.ts
    renderer/
      app/
      components/
      features/
        dashboard/
        projects/
        tasks/
        resources/
        milestones/
        calendar/
        notes/
        settings/
      styles/
    shared/
      contracts/
      schemas/
      types/
  tests/
  docs/
    PROJECT_HUB_PDD.md
    PROGRESS.md
    DECISIONS.md
  package.json
```

Feature modules tách UI và logic gọi API; service không phụ thuộc React; repository chỉ xử lý persistence. Shared contracts không import Node/Electron runtime.

## 12. Dữ liệu, bảo mật và backup

- SQLite đặt trong thư mục `app.getPath('userData')`, không lưu trong thư mục cài đặt.
- Backup dùng SQLite backup API hoặc cơ chế snapshot nhất quán, không copy riêng file DB đang chạy WAL.
- Restore kiểm tra schema/version, tạo backup dữ liệu hiện tại, đóng connection trước khi thay thế, rollback nếu lỗi.
- Backup chứa metadata và path, không chứa file gốc; cảnh báo đường dẫn có thể tiết lộ thông tin cá nhân.
- Không telemetry hoặc upload mặc định. Không lưu token/password trong notes hoặc settings như một password manager.
- Không tải remote content vào renderer có quyền IPC. Chặn navigation và window.open ngoài dự kiến.
- Log lỗi cục bộ, hạn chế ghi đường dẫn nhạy cảm.

## 13. Roadmap

| Phase | Công việc | Điều kiện hoàn thành |
|---|---|---|
| 0 — Foundation | Scaffold Electron/React/TS, SQLite, IPC, migration, layout | App chạy, DB tồn tại sau restart, IPC an toàn |
| 1 — Project & Resource | Project CRUD, root folder, resource CRUD, picker, open/reveal/check | Tạo project và mở folder/file thật; xử lý missing path |
| 2 — Task Management | Task CRUD, category, priority, deadline, task context, milestone | Lọc task đúng, progress chính xác, quan hệ hợp lệ |
| 3 — Dashboard & Calendar | Summary, today/overdue, calendar, schedule, notes | Dữ liệu đồng nhất giữa các màn hình |
| 4 — MVP Release | Backup/restore, theme, tests, Windows installer | Cài và chạy trên Windows sạch, không mất dữ liệu |
| 5 — Productivity | Kanban, Quick Access, global shortcut, workspace launcher | Mở nhanh tài nguyên, xử lý shortcut conflict |
| 6 — Integrations | Git status/branch, daily planning, relative path | Git read-only, không tự commit/push; kế hoạch ngày có thể chỉnh sửa |

Không ấn định thời gian vì chưa biết quỹ thời gian phát triển. Ưu tiên hoàn thành vertical slice Project → Resource → Open Explorer trước khi làm dashboard đẹp.

## 14. MVP Acceptance Criteria

- [ ] Cài đặt và mở app trên Windows không cần server.
- [ ] Tạo, sửa, archive, xóa project; dữ liệu tồn tại sau restart.
- [ ] Chọn root folder và mở Explorer đúng vị trí.
- [ ] Thêm folder/file/URL, copy path, open/reveal đúng loại.
- [ ] Resource bị di chuyển được báo lỗi và có thể relink.
- [ ] Xóa resource/project không xóa tài nguyên gốc.
- [ ] Tạo task, cập nhật trạng thái, priority, deadline, milestone.
- [ ] Today/Overdue/Progress chính xác, bao gồm trường hợp không có task.
- [ ] Calendar và Dashboard phản ánh thay đổi dữ liệu.
- [ ] Backup/restore thành công; backup lỗi không ghi đè dữ liệu hiện tại.
- [ ] IPC từ nguồn không hợp lệ bị từ chối; không mở scheme nguy hiểm.
- [ ] Installer hoạt động trên máy Windows không có môi trường dev.

## 15. Chiến lược kiểm thử

Unit test: progress, date filters, validation, resource type, status transitions. Integration test: SQLite thật với DB tạm, migrations, FK/cascade, backup/restore. E2E: tạo project, liên kết resource, cập nhật task, restart; mock OS shell cho CI và smoke test mở Explorer thực tế trên Windows. Kiểm tra path Unicode, khoảng trắng, ổ đĩa rời, permission denied, file mất, URL sai, DB lỗi, ngày chuyển múi giờ.

## 16. Các tính năng nâng cao

Quick Access: tìm project/resource bằng command palette và shortcut tùy chỉnh. Project Workspace: mở nhóm folder, file, URL do người dùng chọn. Auto Detect: kiểm tra khi vào project hoặc theo yêu cầu, tránh scan toàn ổ đĩa. Git Integration: hiển thị branch và dirty status bằng adapter read-only, không dùng shell interpolation, có timeout. Daily Planning: tổng hợp task hôm nay/quá hạn và cho phép chọn danh sách ưu tiên; chưa tự thay đổi deadline.

## 17. Các quyết định còn mở

- Tên chính thức, logo, palette, UI library.
- Task độc lập có được hỗ trợ resource riêng không?
- Có cần subtask, recurring task, time tracking, tag nhiều-nhiều không?
- Có cần global resource không thuộc project và project template không?
- Giao diện Calendar chi tiết đến mức nào? Có cần reminder OS không?
- Relative path, multi-root workspace, network share và ổ đĩa rời.
- Có cần mã hóa database hoặc đồng bộ đa thiết bị về sau không?

## 18. Hướng dẫn dành cho AI coding agent

1. Đọc tài liệu này và PROGRESS.md/DECISIONS.md nếu đã tồn tại trước khi sửa code.
2. Không coi đề xuất chưa chốt là quyết định bất biến; ghi lại thay đổi kiến trúc và hỏi khi có xung đột yêu cầu.
3. Thực hiện từng phase, ưu tiên vertical slice; không tự mở rộng phạm vi.
4. Giữ Electron security boundary, không cho renderer truy cập Node trực tiếp.
5. Không bao giờ xóa file gốc khi xóa resource/project.
6. Viết migration khi đổi schema; không reset DB người dùng để sửa lỗi.
7. Mỗi tính năng phải có validation, empty/error state và test phù hợp.
8. Cập nhật PROGRESS.md sau mỗi phiên: đã làm, đang làm, blockers, next steps, test results.
9. Không đánh dấu hoàn thành khi chưa chạy kiểm thử; ghi rõ phần chưa xác minh.

## 19. Trạng thái ban đầu

- [x] Xác định concept và nhóm tính năng.
- [x] Soạn thiết kế sơ bộ và roadmap.
- [ ] Xác nhận stack và phạm vi MVP.
- [ ] Khởi tạo repository và môi trường phát triển.
- [ ] Triển khai Phase 0.

Tài liệu này là bản thiết kế, chưa có source code, database migration thực thi hay kiểm thử ứng dụng. Các lựa chọn mở rộng và quy tắc nghiệp vụ là đề xuất để tiếp tục thảo luận.
