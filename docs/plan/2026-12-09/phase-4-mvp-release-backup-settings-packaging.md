# Plan 04 — Phase 4: MVP Release (Settings, Backup/Restore an toàn & Windows Installer)

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed — xem báo cáo kết quả tại [progress-phase-4.md](./progress-phase-4.md)  
> **Tham chiếu**: [PROJECT_HUB_PDD_v0.1.md](../../../PROJECT_HUB_PDD_v0.1.md) (Mục 5.6, 9, 10, 12, 13, 14, 15) | [DECISIONS.md](../../DECISIONS.md) (`DEC-005`, `DEC-007`) | [Phase 3 Progress](./progress-phase-3.md)  
> **Nhánh Git dự kiến**:
> - `feat/phase4-settings-backup-restore` (Bước 1–5: DB `settings`, `DatabaseContext`, Backup/Restore adapter có rollback, Settings UI & tests)
> - `build/windows-nsis-installer` (Bước 6–7: cấu hình `electron-builder`, icon Windows, đóng gói & xác minh bản cài đặt NSIS)

---

## 1. Mục tiêu

Hoàn tất toàn bộ các tiêu chí nghiệm thu **MVP** (PDD mục 14) để phát hành bản **Project Hub v0.1.0** cài đặt và chạy độc lập trên Windows:

> **Quản lý cấu hình (Theme sáng/tối/hệ thống, thông tin thư mục dữ liệu) lưu bền vững trong SQLite → Sao lưu (Export Backup) bằng SQLite Backup API nhất quán (an toàn với WAL) → Khôi phục (Import Restore) có kiểm tra tính toàn vẹn/schema, tự backup dữ liệu hiện tại trước khi ghi đè và tự động rollback nếu file backup hỏng → Đóng gói Windows NSIS Installer (`electron-builder`) chạy độc lập không cần môi trường dev.**

### Ngoài phạm vi của Plan này
- Tự động sao lưu định kỳ lên cloud / đăng nhập tài khoản (hậu MVP, đã mở đường ở `DEC-008`).
- Ký số Code Signing certificate thương mại (Windows SmartScreen có thể hiện cảnh báo với bản unsigned nội bộ — sẽ ghi rõ trong hướng dẫn).
- Kanban, Command Palette Quick Access toàn cục, Git Integration (thuộc Phase 5–6).

---

## 2. Xác nhận nhanh phạm vi trước khi triển khai

- [ ] **Định dạng đóng gói Windows (`DEC-007`)**: Build **NSIS Installer (`.exe`)** cho phép người dùng chọn thư mục cài đặt + tạo shortcut Desktop (và kèm script `--dir` để kiểm thử nhanh thư mục unpacked).
- [ ] **Phạm vi Settings MVP**: Theme (`light` / `dark` / `system`) lưu trong bảng SQLite `settings`, hiển thị đường dẫn thư mục dữ liệu `userData` (có nút mở thư mục & copy path), và khu vực **Sao lưu & Khôi phục (Backup / Restore)**.
- [ ] **An toàn Restore**: Khi chọn file backup lỗi (không phải SQLite, thiếu bảng domain, hỏng integrity), hệ thống **từ chối ngay** trước khi đụng vào DB hiện tại; nếu gặp lỗi trong lúc thay file thì **rollback tự động** từ bản `pre-restore` vừa chụp.

---

## 3. Thiết kế dữ liệu & Kiến trúc Live Database Reconnect

### 3.1 Migration `004_settings.sql`
Tạo [src/main/database/migrations/004_settings.sql](../../../src/main/database/migrations/004_settings.sql) khớp PDD mục 9:

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `key` | `TEXT PRIMARY KEY` | Khóa cấu hình (vd: `'theme'`, `'last_backup_at'`) |
| `value` | `TEXT NOT NULL` | Giá trị dạng chuỗi / JSON |
| `updated_at` | `TEXT NOT NULL` | ISO 8601 UTC |

### 3.2 `DatabaseContext` (Bắt buộc cho Restore không lỗi)
Hiện tại các repository đang giữ trực tiếp tham chiếu `Database.Database` cố định. Khi Restore phải **đóng connection cũ → thay file SQLite → mở lại connection mới**, ta sẽ refactor nhẹ bằng một lớp mỏng `DatabaseContext` trong `src/main/database/context.ts`:
- Giữ `dbPath`, `migrationsDir`, và instance `db` hiện tại.
- Cung cấp `get db(): Database.Database`, `close()`, `reopen()`.
- Toàn bộ repositories (`ProjectRepository`, `ResourceRepository`, `TaskRepository`, `MilestoneRepository`, `CategoryRepository`, `NoteRepository`, `ScheduleRepository`, `SettingsRepository`) đọc qua `this.ctx.db` → sau khi Restore xong, mọi truy vấn lập tức đọc dữ liệu mới mà không cần khởi động lại tiến trình hay bị lỗi `The database connection is not open`!

---

## 4. Quy trình Backup & Restore an toàn (`src/main/adapters/backup/`)

### 4.1 Backup (`exportBackup`)
1. Không bao giờ dùng `fs.copyFileSync` trên DB đang bật WAL.
2. Sử dụng trực tiếp **`await db.backup(destinationPath)`** của `better-sqlite3` (SQLite Online Backup API) để tạo file `.sqlite` snapshot nhất quán hoàn toàn.
3. Lưu timestamp `last_backup_at` (ISO UTC) vào bảng `settings`.

### 4.2 Restore (`importBackup`) — 6 bước an toàn tuyệt đối
1. **Validate file nguồn (`validateBackupFile(sourcePath)`)** trước khi đụng vào DB hiện tại:
   - Kiểm tra file tồn tại và là file thật.
   - Mở **read-only** bằng `better-sqlite3` (`{ readonly: true, fileMustExist: true }`).
   - Chạy `PRAGMA integrity_check` — bắt buộc trả `'ok'`.
   - Kiểm tra tồn tại bảng `schema_migrations` và tối thiểu các bảng cốt lõi (`projects`, `resources`), kiểm tra không chứa migration version lạ/lỗi cú pháp.
   - Đóng kết nối read-only. Nếu bất kỳ bước nào sai → ném `AppError('VALIDATION_ERROR', ...)` và **dừng ngay** (DB hiện tại hoàn toàn chưa bị chạm vào!).
2. **Tạo bản sao lưu bảo vệ dữ liệu hiện tại**:
   - Chụp DB hiện tại sang `path.join(backupRecoveryDir, 'pre-restore-<timestamp>.sqlite')` bằng `await currentDb.backup(preRestorePath)`.
3. **Đóng kết nối DB hiện tại**:
   - Gọi `ctx.close()`.
   - Xóa các file phụ `-wal` và `-shm` của DB hiện tại nếu còn tồn tại để tránh SQLite ghép WAL cũ vào file mới!
4. **Thay thế file DB & mở lại**:
   - Copy `sourcePath` → `ctx.dbPath` (dùng ghi tạm + rename nguyên tử nếu cùng ổ đĩa, fallback copy).
   - Gọi `ctx.reopen()` (tự chạy `PRAGMA foreign_keys = ON`, `WAL`, và chạy tiếp bất kỳ migration nào còn thiếu nếu file backup được tạo từ phiên bản cũ hơn!).
5. **Rollback tự động khi lỗi**:
   - Nếu Bước 3 hoặc Bước 4 ném lỗi: đóng nếu đang mở, xóa `-wal`/`-shm`, khôi phục `preRestorePath` → `ctx.dbPath`, gọi `ctx.reopen()`, và trả lỗi rõ ràng về Renderer.
6. **Hoàn tất**:
   - Trả thông tin kết quả restore (kèm đường dẫn file `preRestorePath` dự phòng) để Renderer làm mới toàn bộ state (`Dashboard`, `Projects`, `Tasks`, `Resources`, `Calendar`, `Settings`).

---

## 5. Hợp đồng IPC (IPC Contract) cho Phase 4

| Channel | Input | Output / Mục đích |
|---|---|---|
| `settings:get` | *(none)* | `{ theme: 'light' \| 'dark' \| 'system', dataDir, dbPath, appVersion, lastBackupAt }` |
| `settings:update` | `{ theme?: 'light' \| 'dark' \| 'system' }` | Cập nhật cấu hình trong SQLite `settings` và trả `AppSettings` mới |
| `settings:openDataDir` | *(none)* | Mở thư mục dữ liệu `userData` trong Windows Explorer (qua `ShellAdapter`) |
| `backup:export` | `{ destinationPath? }` | Nếu không truyền `destinationPath` → mở `dialog.showSaveDialog` (`.sqlite`); chạy SQLite backup API và trả `{ canceled, path, exportedAt }` |
| `backup:import` | `{ sourcePath? }` | Nếu không truyền `sourcePath` → mở `dialog.showOpenDialog` (`.sqlite`); chạy quy trình 6 bước validate + pre-restore backup + replace + reopen/rollback và trả `{ canceled, restoredFrom, preRestoreBackupPath, restoredAt }` |

---

## 6. Kế hoạch triển khai chi tiết theo từng bước

### Bước 1 — Shared Types, Schemas & IPC Contracts cho Settings & Backup
- Mở rộng `src/shared/types/domain.ts`: thêm `ThemePreference = 'light' | 'dark' | 'system'`, `AppSettings`, `BackupExportResult`, `BackupImportResult`.
- Tạo `src/shared/schemas/settings.schema.ts` & `backup.schema.ts`.
- Cập nhật `src/shared/contracts/ipc.ts` thêm 5 kênh (`SETTINGS_GET`, `SETTINGS_UPDATE`, `SETTINGS_OPEN_DATA_DIR`, `BACKUP_EXPORT`, `BACKUP_IMPORT`) và mở rộng `ProjectHubApi`.
- **Commit dự kiến**: `feat(shared): add settings and backup contracts, types, and zod schemas`

### Bước 2 — Migration `004_settings.sql` & Refactor `DatabaseContext`
- Tạo `src/main/database/migrations/004_settings.sql`.
- Tạo `src/main/database/context.ts` (`DatabaseContext`) và cập nhật các repositories nhận `DatabaseContext` (hoặc tương thích cả `Database | DatabaseContext` để giữ sạch test cũ!).
- Tạo `src/main/repositories/settings.repository.ts`.
- **Commit dự kiến**: `refactor(db): add database context for safe reconnect and settings migration 004`

### Bước 3 — Backup Adapter, SettingsService, BackupService & IPC/Preload Wiring
- Tạo `src/main/adapters/backup/index.ts`:
  - `validateBackupFile(sourcePath)`
  - `exportSqliteBackup(db, destinationPath)`
  - `restoreSqliteBackup(ctx, sourcePath, recoveryDir)` (đủ 6 bước + rollback tự động)
  - `pickBackupSavePath` & `pickBackupOpenPath` qua Electron `dialog`.
- Tạo `src/main/services/settings.service.ts` và `backup.service.ts`.
- Đăng ký `settings.ipc.ts` & `backup.ipc.ts` trong `src/main/ipc/` và `src/main/index.ts`; nối `src/preload/api/settings.ts`, `backup.ts`, `src/preload/index.ts`, và `src/renderer/lib/dataClient.ts`.
- **Commit dự kiến**: `feat(backup): implement safe sqlite backup/restore with rollback and settings service`

### Bước 4 — Giao diện Settings (`src/renderer/features/settings/`) & Đồng bộ Theme
- Tạo `SettingsView.tsx`:
  - **Giao diện (Theme)**: chọn `Sáng (Light)`, `Tối (Dark)`, `Theo hệ thống (System)` — đồng bộ trực tiếp với SQLite `settings` (và theo dõi `window.matchMedia('(prefers-color-scheme: dark)')` khi ở chế độ `system`).
  - **Lưu trữ cục bộ**: hiển thị đường dẫn thư mục dữ liệu (`dataDir`), đường dẫn file SQLite (`dbPath`), phiên bản ứng dụng, nút **Mở thư mục dữ liệu** và **Sao chép đường dẫn**.
  - **Sao lưu & Khôi phục (Backup & Restore)**:
    - Hiển thị lần sao lưu gần nhất (`lastBackupAt`).
    - Nút **Xuất bản sao lưu (.sqlite)** (`backup:export`).
    - Nút **Khôi phục từ bản sao lưu (.sqlite)** kèm `ConfirmDialog` cảnh báo rõ dữ liệu hiện tại sẽ được tự động sao lưu dự phòng (`pre-restore`) trước khi thay thế.
    - Khối cảnh báo quyền riêng tư rõ ràng theo PDD mục 12: *Backup chứa metadata và đường dẫn cục bộ, không chứa file gốc; đường dẫn có thể tiết lộ thông tin cá nhân nếu chia sẻ.*
- Cập nhật `Sidebar.tsx` thêm nút **Cài đặt (Settings)** ở khu vực chân sidebar (đúng bố cục PDD mục 6) và cập nhật `App.tsx` load theme từ `settings:get` + refresh toàn bộ màn hình sau khi Restore thành công.
- **Commit dự kiến**: `feat(settings): build settings screen with theme persistence and backup/restore ui`

### Bước 5 — Kiểm thử Unit, Integration & E2E cho Settings & Backup/Restore
- **Integration tests (`tests/integration/backup-restore-settings-sqlite.test.ts`)**:
  - `SettingsService`: mặc định `light`, cập nhật sang `dark`/`system`, giữ nguyên sau khi reopen DB.
  - **Backup + Restore thành công**: tạo Project + Resource + Task + Note → export backup qua SQLite backup API → thay đổi/xóa dữ liệu trên DB hiện tại → import lại file backup → xác minh toàn bộ dữ liệu gốc được khôi phục nguyên vẹn 100%, bảng `schema_migrations` và `PRAGMA foreign_keys` vẫn hợp lệ!
  - **Restore file hỏng / không hợp lệ**: thử restore (a) file text rác không phải SQLite, (b) file SQLite rỗng thiếu bảng `projects`/`schema_migrations`, (c) file không tồn tại → xác minh đều bị từ chối với lỗi rõ ràng và **dữ liệu hiện tại không hề bị mất hay ghi đè**.
  - **Rollback test**: giả lập lỗi lúc mở lại sau khi thay file → xác minh cơ chế rollback phục hồi lại dữ liệu ban đầu từ `pre-restore`.
- **E2E tests (`tests/e2e/settings-backup.e2e.mjs`)**:
  - Khởi chạy Electron thật → vào **Cài đặt (Settings)** → chuyển Theme sang Dark → restart app xác nhận Dark theme vẫn được giữ từ SQLite!
  - Kiểm tra hiển thị đường dẫn DB & cảnh báo bảo mật backup.
  - Gọi backup export → tạo thêm/xóa project → gọi backup import (qua test helper / IPC) → xác minh dữ liệu cũ quay lại trên UI và tồn tại sau restart.
- **Commit dự kiến**: `test(phase4): add integration and e2e tests for settings and backup/restore`

### Bước 6 — Cấu hình `electron-builder` & Đóng gói Windows Installer (`build/windows-nsis-installer`)
- Cài `electron-builder` (`devDependencies`).
- Tạo icon chuẩn Windows (`build/icon.png` 256×256 và `build/icon.ico`) để đóng gói gọn đẹp.
- Tạo cấu hình `electron-builder.yml`:
  - `appId: com.projecthub.desktop`
  - `productName: Project Hub`
  - Đóng gói `dist/**/*`, `package.json`, `node_modules/better-sqlite3/**` (đảm bảo native `.node` được unpack khỏi `asar` chạy mượt trên máy Windows sạch không có Node/dev tools!).
  - Target Windows: `nsis` (`oneClick: false`, `allowToChangeInstallationDirectory: true`, `createDesktopShortcut: true`, `createStartMenuShortcut: true`).
- Thêm scripts `dist:win:dir` và `dist:win` vào `package.json`.
- Chạy `npm.cmd run dist:win` để kiểm chứng sinh ra installer thực tế trong `release/` và chạy thử bản unpacked `release/win-unpacked/Project Hub.exe`!
- **Commit dự kiến**: `build(windows): configure electron-builder nsis installer and app icon`

### Bước 7 — Rà soát toàn bộ 12 tiêu chí MVP Acceptance Criteria & Cập nhật tài liệu
- Chạy lại toàn bộ pipeline kiểm chứng:
  - `npm.cmd run typecheck`
  - `npm.cmd run build`
  - `npm.cmd run test:unit`
  - `npm.cmd run test:integration`
  - `npm.cmd run test:e2e` (tất cả 4 bộ E2E!)
  - `npm.cmd run dist:win` (kiểm tra file installer `.exe` tạo thành công trong `release/`)
- Cập nhật `docs/PROGRESS.md`, `docs/plan/2026-12-09/progress-phase-4.md` và đối chiếu đủ 12 mục trong PDD mục 14 (ghi rõ phần cần kiểm thử thủ công trên máy Windows sạch không có môi trường dev).
- **Commit dự kiến**: `docs(progress): record phase 4 mvp release completion and packaging verification`

---

## 7. Tiêu chí hoàn thành (Definition of Done)

- [x] Migration `004_settings.sql` chạy mượt trên DB mới và DB đã có dữ liệu Phase 0–3.
- [x] Màn hình **Settings** hỗ trợ chuyển Theme (`light` / `dark` / `system`) bền vững trong SQLite và hiển thị/mở thư mục dữ liệu `userData`.
- [x] **Backup** dùng SQLite Backup API tạo file `.sqlite` nhất quán khi đang chạy WAL.
- [x] **Restore** kiểm tra tính toàn vẹn & schema, tự tạo bản `pre-restore`, đóng/mở lại DB live mà không crash, và tự rollback nếu gặp lỗi; file backup hỏng tuyệt đối không ghi đè mất dữ liệu hiện tại.
- [x] UI hiển thị rõ cảnh báo backup chứa metadata/đường dẫn cục bộ, không chứa file gốc.
- [x] `npm run dist:win` đóng gói thành công Windows NSIS installer `.exe` trong `release/` (có kèm native `better-sqlite3` unpack đúng cách và đã smoke test bản `.exe`).
- [x] Toàn bộ `typecheck`, `build`, `test:unit`, `test:integration` và 4/4 bộ `test:e2e` đều pass 100%.
