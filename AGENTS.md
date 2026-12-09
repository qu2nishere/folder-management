# AGENTS.md — Hướng dẫn làm việc cho AI Coding Agent

> Tài liệu này quy định nguyên tắc bắt buộc khi AI Agent đọc hiểu, lập kế hoạch, viết code, tạo nhánh Git và commit trong dự án **Project Hub** (`folder-management`).

---

## 1. Tài liệu bắt buộc phải đọc trước khi bắt đầu

Trước khi đề xuất thay đổi hoặc viết bất kỳ dòng code nào, AI **phải đọc**:

1. [PROJECT_HUB_PDD_v0.1.md](./PROJECT_HUB_PDD_v0.1.md) — Tài liệu thiết kế sản phẩm, kiến trúc, schema DB, IPC contract, roadmap và tiêu chí nghiệm thu MVP.
2. [docs/DECISIONS.md](./docs/DECISIONS.md) — Các quyết định kỹ thuật đã chốt (`Approved`), đang đề xuất (`Proposed`) và định hướng mở rộng (`DEC-008`).
3. [docs/PROGRESS.md](./docs/PROGRESS.md) — Trạng thái hiện tại, phase đang làm, blockers và kết quả kiểm thử gần nhất.
4. Kế hoạch mới nhất trong `docs/plan/YYYY-MM-DD/` tương ứng với hạng mục sắp triển khai.

> **Lưu ý**: Không coi đề xuất ở trạng thái `Proposed`/`Open` trong PDD hoặc `DECISIONS.md` là quyết định bất biến. Nếu có xung đột yêu cầu hoặc quyết định chưa chốt ảnh hưởng trực tiếp đến code, phải hỏi người dùng trước khi triển khai và ghi lại vào `docs/DECISIONS.md`.

---

## 2. Quy trình thực hiện một tính năng

1. **Xác nhận phạm vi & lập kế hoạch**:
   - Làm từng phase theo roadmap, ưu tiên **vertical slice** hoàn chỉnh thay vì dàn trải nhiều màn hình chưa chạy được.
   - Không tự ý mở rộng phạm vi vượt ngoài phase/plan hiện tại.
   - Khi bắt đầu một tính năng hoặc phase mới, tạo file plan tại `docs/plan/YYYY-MM-DD/<ten-plan-kebab-case>.md`.
2. **Tạo nhánh Git riêng** (xem Mục 4) trước khi sửa code.
3. **Triển khai đúng kiến trúc phân lớp** (xem Mục 6) kèm validation (Zod), trạng thái loading/empty/error và kiểm thử phù hợp.
4. **Kiểm thử trước khi hoàn thành**:
   - Không bao giờ đánh dấu một hạng mục là hoàn thành khi chưa chạy test/typecheck/build tương ứng.
   - Phần nào chưa thể tự động kiểm chứng (ví dụ smoke test mở Explorer thật trên Windows) phải ghi rõ trong báo cáo và `docs/PROGRESS.md`.
5. **Cập nhật tài liệu sau mỗi phiên làm việc**:
   - Cập nhật `docs/PROGRESS.md` (đã làm, đang làm, blockers, next steps, test results).
   - Cập nhật `docs/DECISIONS.md` nếu có thay đổi về stack, schema hoặc kiến trúc.

---

## 3. Quy ước tạo nhánh Git (Branching Convention)

### Nguyên tắc chung
- **Không commit trực tiếp lên `main`** (trừ bước khởi tạo repo ban đầu nếu chưa có nhánh).
- Luôn cập nhật nhánh gốc trước khi tách nhánh mới:
  ```powershell
  git checkout main
  git pull origin main
  git checkout -b <branch-name>
  ```
- **1 nhánh = 1 mục tiêu duy nhất** (1 tính năng, 1 bug fix hoặc 1 đợt cập nhật tài liệu). Không gộp nhiều chức năng không liên quan vào cùng một nhánh.
- Sau khi hoàn thành và merge vào `main`, xóa nhánh đã merge để giữ repository sạch.

### Cấu trúc tên nhánh
```text
<type>/<short-kebab-description>
```

- Chỉ dùng chữ thường (`a-z`), chữ số (`0-9`) và dấu gạch nối (`-`); **không dấu tiếng Việt**, **không khoảng trắng**, **không gạch dưới `_`**.
- Ngắn gọn, mô tả rõ phạm vi (tối đa ~50 ký tự).

| Prefix (`<type>`) | Khi nào sử dụng | Ví dụ |
|---|---|---|
| `feat/` | Tính năng mới hoặc 1 phần của Phase | `feat/phase0-electron-scaffold`, `feat/project-crud`, `feat/resource-open-explorer` |
| `fix/` | Sửa lỗi | `fix/missing-path-relink`, `fix/overdue-timezone-filter` |
| `refactor/` | Tái cấu trúc code, không đổi hành vi | `refactor/ipc-error-handler`, `refactor/sqlite-migrator` |
| `docs/` | Tạo/sửa tài liệu, PDD, plan, README | `docs/phase0-plan`, `docs/update-decisions` |
| `test/` | Chỉ thêm hoặc sửa test | `test/project-progress-unit`, `test/backup-restore-integration` |
| `chore/` | Cấu hình công cụ, lint, dependencies | `chore/setup-vitest-playwright`, `chore/update-gitignore` |
| `build/` | Đóng gói, electron-builder, CI/CD | `build/windows-nsis-installer` |
| `perf/` | Tối ưu hiệu năng | `perf/dashboard-summary-query` |

---

## 4. Quy ước Commit (Khi nào Commit & Conventional Commits)

### Khi nào nên Commit?
Thực hiện **atomic commits** — mỗi commit là một đơn vị thay đổi nhỏ, trọn vẹn logic, dễ review và có thể `git revert` an toàn mà không làm hỏng phần còn lại:

- **Nên commit ngay khi**:
  1. Hoàn thành một lớp/mảnh ghép rõ ràng và chạy ổn (ví dụ: hoàn thành migration DB + repository, hoàn thành bộ IPC contract + Zod schema, hoàn thành 1 màn hình/component có thể build).
  2. Viết xong và chạy pass bộ test cho một chức năng hoặc bug fix.
  3. Hoàn thành một bước refactor độc lập (tách riêng commit `refactor` khỏi commit `feat` để diff sạch).
  4. Cập nhật xong tài liệu kế hoạch/tiến độ/quyết định (`docs/plan/`, `docs/PROGRESS.md`, `docs/DECISIONS.md`).
  5. Trước khi thực hiện một thay đổi lớn hoặc có rủi ro cao.
- **Không commit khi**:
  - Code đang lỗi biên dịch, lỗi TypeScript hoặc làm fail các test hiện có.
  - Diff đang trộn lẫn nhiều mục đích khác nhau (hãy tách bằng `git add -p` hoặc từng file).
  - Có chứa file sinh tự động, file tạm, mật khẩu/token hoặc database cục bộ (`*.db`, `*.sqlite`, `.env`, `node_modules/`, `dist/`).

### Format Commit Message (Conventional Commits)
```text
<type>(<scope>): <subject>

[optional body: giải thích TẠI SAO thay đổi, không chỉ lặp lại diff]

[optional footer: Refs, BREAKING CHANGE]
```

#### Danh sách `<type>` chuẩn
- `feat`: Thêm chức năng mới.
- `fix`: Sửa lỗi.
- `refactor`: Cải thiện cấu trúc code, không thêm tính năng hay sửa bug.
- `docs`: Chỉ thay đổi tài liệu (`*.md`, comment tài liệu).
- `test`: Thêm hoặc cập nhật unit / integration / e2e test.
- `chore`: Công việc bảo trì, cấu hình tooling, nâng cấp package.
- `build`: Thay đổi hệ thống build, Vite, `electron-builder`, native rebuild.
- `style`: Định dạng code (Prettier/ESLint), không ảnh hưởng logic.
- `perf`: Cải thiện hiệu năng.

#### Danh sách `<scope>` gợi ý cho Project Hub
`app`, `main`, `preload`, `renderer`, `shared`, `db`, `ipc`, `security`, `projects`, `resources`, `tasks`, `milestones`, `calendar`, `notes`, `dashboard`, `settings`, `backup`, `tests`, `docs`, `build`.

#### Quy tắc viết `<subject>`
- Dùng **thể mệnh lệnh, thì hiện tại** (imperative mood), khuyến nghị viết bằng tiếng Anh ngắn gọn (hoặc thống nhất 1 ngôn ngữ xuyên suốt repo).
- Chữ cái đầu sau dấu `:` viết thường, **không có dấu chấm cuối câu**, độ dài **≤ 72 ký tự**.

#### Ví dụ chuẩn vs không chuẩn
```text
# Chuẩn
feat(db): add initial sqlite schema migration with uuid keys
feat(resources): implement local path open and reveal via electron shell
fix(tasks): handle tasks without due date in overdue filter
test(projects): add integration tests for project cascade delete
docs(plan): add phase 0 foundation and first vertical slice plan
chore(deps): configure electron, vite, typescript, and better-sqlite3

# Không chuẩn (tránh dùng)
update code
fix bug
WIP
feat: Added new project page and fixed database and updated readme.
```

### Checklist bắt buộc trước mỗi lần Commit
- [ ] `git status` chỉ chứa các file đúng phạm vi commit, không dính file `.sqlite`/`.db`/`.env`/build artifact.
- [ ] Đã chạy typecheck / lint / test liên quan (nếu dự án đã có script) và ghi nhận kết quả.
- [ ] Không vi phạm Electron security boundary và các nguyên tắc mục 5.

---

## 5. Ranh giới kiến trúc & Bảo mật bắt buộc

Mọi thay đổi code phải tuyệt đối tuân thủ:

1. **Electron Security Boundary (`SEC-001`)**:
   - Bật `contextIsolation: true`, `sandbox: true`, tắt `nodeIntegration: false`.
   - `src/renderer/` **không bao giờ** import trực tiếp Node.js, SQLite hay Electron API.
   - `src/preload/` chỉ expose typed API cụ thể qua `contextBridge`; không expose `ipcRenderer` thô.
   - `src/main/ipc/` bắt buộc kiểm tra sender hợp lệ và validate mọi payload bằng Zod (`src/shared/schemas/`).
   - Không mở URL scheme ngoài `http:`/`https:`, không tự thực thi file executable/script (`.exe`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.lnk`, ...), không chạy shell command tùy ý từ input người dùng.
   - Chặn `will-navigate` và `setWindowOpenHandler` ngoài ý muốn.
2. **Không bao giờ xóa tài nguyên gốc (`DATA-001`)**:
   - Resource chỉ là tham chiếu. Xóa project hoặc resource trong ứng dụng **tuyệt đối không** xóa file/folder thật trên ổ đĩa người dùng.
3. **Tiến hóa Database an toàn (`DATA-002`)**:
   - Bật `PRAGMA foreign_keys = ON` trên mọi kết nối SQLite.
   - Thay đổi schema phải dùng file migration có version trong `src/main/database/migrations/`; không reset DB người dùng để xử lý lỗi.
   - Luôn dùng parameterized queries và transaction cho thao tác nhiều bảng.
4. **Chuẩn bị sẵn cho đồng bộ & Mobile (`DEC-008`)**:
   - Khóa chính các bảng domain dùng `UUID` (`TEXT`) thay cho `INTEGER` tự tăng.
   - Lưu timestamp dạng ISO 8601 UTC (`created_at`, `updated_at`), hỗ trợ `deleted_at` (soft-delete) cho đồng bộ sau này.
   - `src/shared/` không được import bất kỳ module nào của Node.js hay Electron.
   - `src/renderer/lib/` bọc lời gọi `window.api` qua interface trừu tượng để tái sử dụng cho Web/PWA/Mobile về sau.
5. **Tách lớp code**:
   - `src/renderer/features/*`: tách UI components và logic gọi API.
   - `src/main/services/`: xử lý business logic, không phụ thuộc React.
   - `src/main/repositories/`: chỉ xử lý truy vấn SQLite.
   - `src/main/adapters/`: tách biệt thao tác hệ điều hành (`filesystem`, `shell`, `backup`, `git`).
