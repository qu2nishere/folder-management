# Plan 06 — Phase 6: Integrations (Git Read-Only, Daily Planning & Relative Path)

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress-phase-6.md](./progress-phase-6.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 1, 4, 7.3, 13, 16) | [DECISIONS.md](../../DECISIONS.md) | [Phase 5 Progress](./progress-phase-5.md)  
> **Nhánh Git dự kiến**:
> - `feat/phase6-integrations` (chia atomic commits theo từng hạng mục: `shared`, `db`, `git-adapter`, `relative-path`, `daily-planning`, `ui`, `tests`, `docs`)

---

## 1. Mục tiêu

Hoàn thiện giai đoạn cuối cùng trong Roadmap của [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (**Phase 6 — Integrations**), giữ nguyên nguyên tắc an toàn (`SEC-001`, `DATA-001`, `DATA-002`, `DEC-008`):

> **Xem trạng thái Git cục bộ (branch & dirty status) hoàn toàn read-only, không dùng shell interpolation, có timeout → Lập & chỉnh sửa Kế hoạch ngày (Daily Planning) chọn danh sách ưu tiên từ task hôm nay/quá hạn mà không tự đổi deadline gốc → Hỗ trợ lưu đường dẫn tài nguyên tương đối (Relative Path) theo Project Root Folder để di chuyển cả thư mục dự án mà không gãy link.**

### Ngoài phạm vi của Plan này
- Mọi thao tác ghi Git (`git add`, `commit`, `push`, `pull`, `checkout`, `stash`) — PDD mục 1 & 13 cấm tuyệt đối Git write operations.
- Quét tự động toàn ổ đĩa tìm Git repo — chỉ kiểm tra theo yêu cầu hoặc khi vào dự án (PDD mục 16).
- AI tự động lập lịch hay tự động dời deadline của task.

---

## 2. Xác nhận nhanh phạm vi trước khi triển khai

- [x] **Git Read-Only**: Chỉ dùng `execFile('git', [...], { cwd, timeout: 4000, windowsHide: true })` (không `shell: true`), hiển thị branch hiện tại, trạng thái `Clean / Dirty`, số file thay đổi/untracked và ahead/behind trên resource loại `GIT_LOCAL` và trên Header Project Detail nếu `rootPath` là repo Git.
- [x] **Daily Planning**: Lưu danh sách ưu tiên theo ngày (`daily_plan_items`) cho phép thêm/bớt/sắp xếp thứ tự/ghi chú/tick hoàn thành ngay, **không bao giờ tự thay đổi `tasks.due_date`**.
- [x] **Relative Path**: Cho phép lưu đường dẫn tương đối (`is_relative = 1`) khi tài nguyên nằm trong `project.rootPath`, kèm nút chuyển đổi nhanh hàng loạt cho các tài nguyên đã có; chặn path traversal thoát ra ngoài `rootPath`.

---

## 3. Thiết kế dữ liệu — Migration `006_daily_plans_and_relative_path.sql`

Tạo [src/main/database/migrations/006_daily_plans_and_relative_path.sql](../../../src/main/database/migrations/006_daily_plans_and_relative_path.sql):

### 3.1 Mở rộng bảng `resources`
```sql
ALTER TABLE resources
  ADD COLUMN is_relative INTEGER NOT NULL DEFAULT 0 CHECK(is_relative IN (0, 1));
```

### 3.2 Bảng mới `daily_plan_items`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID |
| `plan_date` | `TEXT NOT NULL` | `YYYY-MM-DD` (ngày địa phương) |
| `task_id` | `TEXT NOT NULL` | `FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE` |
| `position` | `INTEGER NOT NULL` | Mặc định `0` (thứ tự ưu tiên tăng dần) |
| `note` | `TEXT` | Ghi chú ngắn cho mục tiêu trong ngày (nullable) |
| `created_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |
| *(Unique)* | `UNIQUE(plan_date, task_id)` | Không trùng 1 task trong cùng 1 ngày |

**Index**: `idx_daily_plan_date ON daily_plan_items(plan_date, position)`.

---

## 4. Hợp đồng IPC (IPC Contract) cho Phase 6

| Channel | Input | Output / Mục đích |
|---|---|---|
| `git:getStatus` | `{ projectId?, resourceId? }` | Trả `GitRepoStatus` (`OK \| NOT_A_REPO \| GIT_UNAVAILABLE \| PATH_MISSING \| TIMEOUT \| ERROR`, `branch`, `isDirty`, `changedFilesCount`, `untrackedFilesCount`, `ahead`, `behind`, `checkedAt`) — chỉ đọc, không dùng shell interpolation, timeout 4s |
| `dailyPlan:get` | `{ planDate? }` | Trả `DailyPlanSummary`: danh sách `items` đã chọn (kèm chi tiết `Task`, thứ tự `position`, `note`), danh sách `candidates` (task `OVERDUE` + `TODAY` + task mở ưu tiên cao chưa có trong plan) và thống kê hoàn thành trong ngày |
| `dailyPlan:addTask` | `{ planDate, taskId, note? }` | Thêm task vào kế hoạch ngày (KHÔNG thay đổi `task.due_date`) |
| `dailyPlan:updateItem` | `{ id, note?, position? }` | Cập nhật ghi chú ngắn hoặc vị trí ưu tiên |
| `dailyPlan:reorder` | `{ planDate, orderedItemIds: string[] }` | Sắp xếp lại thứ tự ưu tiên trong ngày (trong 1 transaction) |
| `dailyPlan:removeItem` | `{ id }` | Gỡ task khỏi kế hoạch ngày (không xóa task gốc) |
| `resources:convertToRelative` | `{ projectId }` | Chuyển các tài nguyên cục bộ nằm trong `project.rootPath` sang dạng lưu tương đối (`is_relative = 1`), trả số lượng đã chuyển |

> **Cập nhật kèm cho `Resource`**: Bổ sung trường `isRelative?: boolean` và `resolvedTarget?: string` (đường dẫn đầy đủ đã ghép với `project.rootPath` để UI hiển thị & sao chép chính xác!).

---

## 5. Thiết kế kỹ thuật chi tiết các mô-đun cốt lõi

### 5.1 Read-Only Git Adapter (`src/main/adapters/git/index.ts`)
- Interface `GitAdapter`: `inspectRepository(repoPath: string): Promise<GitRepoStatus>`.
- Triển khai thực (`createSystemGitAdapter({ timeoutMs = 4000 })`):
  1. Kiểm tra thư mục tồn tại bằng `fs.promises.stat(repoPath)` → nếu không phải thư mục trả `status: 'PATH_MISSING'`.
  2. Gọi `execFile('git', ['status', '--porcelain=v1', '--branch'], { cwd: repoPath, timeout: timeoutMs, windowsHide: true, maxBuffer: 512 * 1024 })` — **tuyệt đối không có `shell: true`**.
  3. Phân tích output bằng hàm thuần `parseGitPorcelainStatus(stdout)` trong `src/shared/domain/git.ts`:
     - Dòng đầu `## main...origin/main [ahead 2, behind 1]` hoặc `## HEAD (no branch)` hoặc `## No commits yet on main` → tách `branch`, `ahead`, `behind`.
     - Các dòng sau: dòng bắt đầu `??` đếm vào `untrackedFilesCount`; các dòng trạng thái khác đếm vào `changedFilesCount`.
     - `isDirty = changedFilesCount + untrackedFilesCount > 0`.
  4. Xử lý lỗi an toàn:
     - `ENOENT` (máy chưa cài `git`) → `status: 'GIT_UNAVAILABLE'`.
     - `killed` / `ETIMEDOUT` → `status: 'TIMEOUT'`.
     - stderr chứa `not a git repository` → `status: 'NOT_A_REPO'`.
     - Lỗi khác → `status: 'ERROR'` (không lộ stack trace).

### 5.2 Relative Path Resolution (`src/main/adapters/filesystem/relativePath.ts`)
- `computeRelativePathIfInside(targetPath, rootPath)`:
  - Chuẩn hóa bằng `path.resolve(...)`.
  - Dùng `path.relative(resolvedRoot, resolvedTarget)`.
  - Nếu kết quả rỗng (trùng root), bắt đầu bằng `..`, hoặc là đường dẫn tuyệt đối (khác ổ đĩa `C:` vs `D:` trên Windows) → trả `null` (không thuộc bên trong root).
  - Ngược lại chuyển separator sang `/` để lưu nhất quán (vd `docs/DESIGN.md`).
- `resolveStoredResourceTarget(resourceTarget, isRelative, projectRootPath)`:
  - Nếu `!isRelative` → trả `resourceTarget`.
  - Nếu `!projectRootPath` → trả `null` (báo `MISSING` vì dự án không còn `rootPath`).
  - Tính `resolved = path.resolve(projectRootPath, resourceTarget)`.
  - Kiểm tra lại `path.relative(path.resolve(projectRootPath), resolved)` không thoát ra ngoài `..` (chống path traversal!) → nếu thoát ra ngoài ném `AppError('UNSAFE_TARGET', ...)`.
  - Mọi thao tác trong `ResourceService` (`create`, `update`, `check`, `open`, `reveal`, `openBatch`) đều đi qua `resolveStoredResourceTarget(...)` → khi đổi `project.rootPath` sau khi di chuyển cả thư mục dự án, toàn bộ resource tương đối tự động chạy trơn tru!

---

## 6. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Shared Types, Pure Git Parser, Schemas & IPC Contracts (`src/shared/`)
- Mở rộng `src/shared/types/domain.ts`: thêm `GitRepoStatus`, `GitStatusState`, `DailyPlanItem`, `DailyPlanSummary`, và thêm `isRelative?: boolean`, `resolvedTarget?: string` vào `Resource`.
- Tạo `src/shared/domain/git.ts` (`parseGitPorcelainStatus`) để unit test độc lập không cần gọi binary `git`.
- Tạo `src/shared/schemas/git.schema.ts`, `dailyPlan.schema.ts`; bổ sung `isRelative?: boolean` vào `createResourceSchema` / `updateResourceSchema`.
- Cập nhật `src/shared/contracts/ipc.ts` thêm 7 kênh IPC mới và mở rộng `ProjectHubApi`.
- **Commit dự kiến**: `feat(shared): add git status parser, daily plan, and relative path contracts`

### Bước 2 — Migration `006`, Relative Path Helper & ResourceService Integration
- Tạo `src/main/database/migrations/006_daily_plans_and_relative_path.sql`.
- Tạo `src/main/adapters/filesystem/relativePath.ts`.
- Cập nhật `ResourceRepository` (map/save `is_relative`) và `ResourceService`:
  - Khi `create`/`update` có `isRelative: true`: tự tính đường dẫn tương đối theo `project.rootPath` (báo `VALIDATION_ERROR` rõ ràng nếu dự án chưa có `rootPath` hoặc file nằm ngoài `rootPath`).
  - Khi `list`/`check`/`open`/`reveal`/`openBatch`: luôn giải quyết `resolvedTarget` từ `project.rootPath` và trả kèm `resolvedTarget`.
  - Thêm `ResourceService.convertProjectResourcesToRelative(projectId)`.
- **Commit dự kiến**: `feat(resources): add migration 006 and project-root relative path support`

### Bước 3 — Read-Only Git Adapter & DailyPlan Backend (`src/main/`, `src/preload/`)
- Tạo `src/main/adapters/git/index.ts` (read-only `execFile`, timeout 4s, không shell interpolation) & `src/main/services/git.service.ts`.
- Tạo `src/main/repositories/dailyPlan.repository.ts` & `src/main/services/dailyPlan.service.ts`.
- Đăng ký `git.ipc.ts`, `dailyPlan.ipc.ts`, cập nhật `resources.ipc.ts`, `src/main/ipc/index.ts`, `src/main/index.ts`, `src/preload/api/*`, `src/preload/index.ts`, `src/renderer/lib/dataClient.ts`.
- **Commit dự kiến**: `feat(integrations): implement read-only git service, daily planning service, and ipc`

### Bước 4 — Giao diện Daily Planning (`src/renderer/features/daily-planning/DailyPlanningView.tsx`)
- Xây dựng `DailyPlanningView.tsx`:
  - Chọn ngày (`date` input + nút *Hôm nay*), thanh tiến độ hoàn thành kế hoạch ngày.
  - **Cột Danh sách ưu tiên hôm nay**: sắp xếp lên/xuống (`↑`/`↓`), chỉnh ghi chú ngắn inline, tick hoàn thành task (`DONE` ↔ `TODO`), mở `TaskDetailModal` (Task Context), gỡ khỏi kế hoạch ngày.
  - **Cột Đề xuất (Hôm nay / Quá hạn / Ưu tiên cao)**: nút `+ Thêm vào kế hoạch` cho từng task và nút **Thêm nhanh tất cả task Hôm nay & Quá hạn**.
  - Thông báo rõ: thêm/gỡ trong kế hoạch ngày **không làm thay đổi deadline gốc** của task.
- Thêm mục **Kế hoạch ngày (Daily Plan)** vào `Sidebar.tsx` và nút lối tắt trên `DashboardView.tsx`.
- **Commit dự kiến**: `feat(daily-plan): build editable daily planning view with priority ordering`

### Bước 5 — Giao diện Git Status Badge & Relative Path UI
- Cập nhật `ResourceFormModal.tsx`: thêm checkbox **"Lưu đường dẫn tương đối theo Root Folder"** (hiện khi Project có `rootPath` và loại resource là cục bộ).
- Cập nhật `ResourceListPanel.tsx`:
  - Hiển thị badge `Relative` trên resource lưu tương đối + hiển thị/copy `resolvedTarget`.
  - Nút **"Chuyển sang đường dẫn tương đối"** khi ở trong Project có `rootPath`.
  - Hiển thị badge **Git branch & Clean/Dirty** kèm nút làm mới trên các resource `GIT_LOCAL` (chỉ kiểm tra theo yêu cầu hoặc khi vào Project).
- Cập nhật `ProjectDetailView.tsx`: hiển thị pill trạng thái Git read-only (nếu `rootPath` là repo Git) với nút kiểm tra lại.
- **Commit dự kiến**: `feat(git): add read-only git status badges and relative path controls in ui`

### Bước 6 — Kiểm thử Unit, Integration, E2E & Cập nhật Progress
- **Unit tests (`tests/unit/integrations.test.ts`)**:
  - `parseGitPorcelainStatus`: branch sạch, branch dirty (modified + staged + untracked), ahead/behind, detached HEAD, repo mới chưa có commit.
  - `computeRelativePathIfInside` & `resolveStoredResourceTarget`: đường dẫn con Windows/Unicode, từ chối path ngoài root / khác ổ đĩa, chặn path traversal `../../secret`.
  - Zod schemas cho `dailyPlan` và `git`.
- **Integration tests (`tests/integration/integrations-sqlite.test.ts`)**:
  - Chạy migration `001 → 006` trên DB tạm.
  - **Git read-only thật trên temp git repo**: khởi tạo repo tạm (`git init`), kiểm tra trạng thái sạch → tạo file mới → kiểm tra trả về `isDirty: true`, `untrackedFilesCount: 1`; kiểm tra thư mục không phải git trả `NOT_A_REPO`; kiểm tra timeout mock trả `TIMEOUT`.
  - **Relative Path end-to-end khi di chuyển cả thư mục Project**: tạo project ở `dirA` + resource con lưu `isRelative: true` → di chuyển cả thư mục `dirA` sang `dirB` trên ổ đĩa → cập nhật duy nhất `project.rootPath = dirB` → xác minh `resourceService.check()` và `resourceService.open()` **tự động trỏ sang `dirB` và trả `AVAILABLE`** mà không phải relink resource!
  - **Daily Planning**: thêm task quá hạn & hôm nay vào kế hoạch ngày, đổi thứ tự ưu tiên, thêm ghi chú, gỡ khỏi kế hoạch, xác minh `task.dueDate` gốc **không bao giờ bị thay đổi**, xóa task cascade sạch `daily_plan_items`.
- **E2E tests (`tests/e2e/integrations.e2e.mjs`)**:
  - Tạo Project có `rootPath` (được khởi tạo git repo thật) + thêm Resource bật `Relative Path` → di chuyển thư mục dự án sang vị trí mới, cập nhật `Root Folder` của Project → bấm `Kiểm tra đường dẫn` xác nhận resource vẫn `Sẵn sàng`!
  - Kiểm tra badge Git branch/dirty hiển thị trên Project Detail / `GIT_LOCAL` resource.
  - Tạo Task quá hạn & hôm nay → mở **Kế hoạch ngày (Daily Plan)** → thêm vào danh sách ưu tiên, sắp xếp thứ tự, nhập ghi chú, tick hoàn thành → restart Electron xác nhận kế hoạch ngày vẫn còn nguyên và deadline gốc của task không bị đổi!
- Cập nhật `docs/PROGRESS.md` và tạo `docs/plan/2026-12-09/progress-phase-6.md`.
- **Commit dự kiến**: `test(phase6): add unit, integration, and e2e tests for git, daily planning, and relative path`

---

## 7. Tiêu chí hoàn thành (Definition of Done)

- [x] Migration `006_daily_plans_and_relative_path.sql` chạy mượt trên cả DB mới lẫn DB có sẵn dữ liệu Phase 0–5.
- [x] **Git Integration** hoàn toàn read-only (`execFile` không shell interpolation, có timeout), hiển thị đúng branch & Clean/Dirty, không tự commit/push và không quét toàn ổ đĩa.
- [x] **Daily Planning** tổng hợp task hôm nay/quá hạn, cho phép thêm/bớt/sắp xếp ưu tiên/ghi chú/tick hoàn thành, lưu bền vững và **không tự ý sửa `due_date`** của task.
- [x] **Relative Path** lưu tương đối theo `project.rootPath`, chặn path traversal, và tự động giải quyết đúng vị trí mới khi người dùng di chuyển thư mục gốc dự án.
- [x] Toàn bộ `typecheck`, `build`, `test:unit`, `test:integration` và **6/6** bộ `test:e2e` đều pass 100%.
