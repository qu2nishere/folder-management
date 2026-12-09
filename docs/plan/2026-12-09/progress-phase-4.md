# Progress Report — Phase 4: MVP Release (Settings, Backup/Restore an toàn & Windows Installer)

> **Ngày hoàn thành**: 2026-12-09  
> **Plan tham chiếu**: [phase-4-mvp-release-backup-settings-packaging.md](./phase-4-mvp-release-backup-settings-packaging.md)  
> **Trạng thái**: **MVP v0.1.0 Ready** — Hoàn thành toàn bộ Phase 0 → Phase 4, đóng gói thành công Windows NSIS installer và pass 100% kiểm thử tự động + smoke test bản `.exe` đã đóng gói.

---

## 1. Những hạng mục đã thực hiện

### 1.1 Migration `004_settings.sql` & `DatabaseContext`
- [src/main/database/migrations/004_settings.sql](../../../src/main/database/migrations/004_settings.sql): bảng `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)`.
- [src/main/database/context.ts](../../../src/main/database/context.ts): thêm `DatabaseContext` + `DatabaseSource` để toàn bộ 8 repositories (`Project`, `Resource`, `Task`, `Milestone`, `Category`, `Note`, `Schedule`, `Settings`) và `TaskService` tự động dùng kết nối DB mới sau khi đóng/mở lại khi Restore live.

### 1.2 Backup & Restore SQLite an toàn có Rollback (`src/main/adapters/backup/`)
- [src/main/adapters/backup/index.ts](../../../src/main/adapters/backup/index.ts):
  - **Export**: Dùng trực tiếp SQLite Online Backup API (`db.backup(destPath)`) của `better-sqlite3` — an toàn tuyệt đối khi đang bật WAL.
  - **Restore (6 bước)**:
    1. Validate file nguồn ở chế độ read-only (`PRAGMA integrity_check === 'ok'`, kiểm tra bảng `schema_migrations`, `projects`, `resources` và version tương thích) trước khi chạm vào DB hiện tại.
    2. Chụp bản sao lưu dự phòng DB hiện tại (`pre-restore-backups/pre-restore-<timestamp>.sqlite`) bằng SQLite Backup API.
    3. Đóng kết nối DB hiện tại và xóa các file phụ `-wal`/`-shm` cũ.
    4. Thay thế file DB và mở lại (`ctx.reopen()`, tự bật `PRAGMA foreign_keys = ON`, `WAL`, chạy migration mới nếu cần).
    5. Nếu xảy ra lỗi ở bước 3–4 → tự động **rollback** từ bản `pre-restore` và mở lại DB an toàn.
    6. Trả kết quả về Renderer để làm mới toàn bộ màn hình live.
- [settings.service.ts](../../../src/main/services/settings.service.ts), [backup.service.ts](../../../src/main/services/backup.service.ts), cùng 5 kênh IPC mới (`settings:get`, `settings:update`, `settings:openDataDir`, `backup:export`, `backup:import`) qua `registerSecureHandler` + Preload + `dataClient`.

### 1.3 Màn hình Settings & Đồng bộ Theme
- [SettingsView.tsx](../../../src/renderer/features/settings/SettingsView.tsx):
  - Chọn Theme `Sáng (Light)` / `Tối (Dark)` / `Theo hệ thống (System)` lưu bền vững trong SQLite `settings`.
  - Hiển thị đường dẫn file SQLite trong `userData`, phiên bản app, nút **Mở thư mục dữ liệu** và **Sao chép đường dẫn**.
  - Nút **Xuất bản sao lưu (.sqlite)** và **Khôi phục từ bản sao lưu** kèm `ConfirmDialog` xác nhận và cảnh báo quyền riêng tư PDD mục 12 (file backup chứa metadata & đường dẫn cục bộ, không chứa file gốc).
- Cập nhật [Sidebar.tsx](../../../src/renderer/components/layout/Sidebar.tsx) (mục **Cài đặt (Settings)**) và [App.tsx](../../../src/renderer/app/App.tsx) (tự đồng bộ theme từ SQLite khi mở app & refresh toàn bộ state sau Restore).

### 1.4 Đóng gói Windows Installer (`electron-builder`)
- Tạo script sinh icon 256×256 [scripts/generate-icon.mjs](../../../scripts/generate-icon.mjs) → tạo `build/icon.png` và `build/icon.ico`.
- Cấu hình [electron-builder.yml](../../../electron-builder.yml) (`appId: com.projecthub.desktop`, `productName: Project Hub`, `asar: true`, `asarUnpack` cho `better-sqlite3` & `dist/main/migrations`, target Windows NSIS x64 `Project-Hub-Setup-0.1.0.exe`).
- Thêm scripts `dist:win:dir` và `dist:win` trong [package.json](../../../package.json).
- Đóng gói thành công bộ cài: `release/Project-Hub-Setup-0.1.0.exe` (~109.7 MB) và `release/win-unpacked/Project Hub.exe` *(thư mục `release/` nằm trong `.gitignore`, không commit vào Git)*.

---

## 2. Kết quả kiểm thử

| Hạng mục kiểm thử | Lệnh chạy | Kết quả |
|---|---|---|
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 lỗi) |
| Build Main + Preload + Renderer | `npm run build` | **PASS** |
| Unit Tests | `npm run test:unit` | **PASS** (**20/20** tests trên 3 files) |
| Integration Tests (gồm Backup/Restore, Corrupt rejection & Mid-restore Rollback) | `npm run test:integration` | **PASS** (**9/9** tests trên 4 files) |
| E2E Tests (Playwright Electron thật: cả 4 bộ Phase 1–4) | `npm run test:e2e` | **PASS** (**4/4** suites) |
| Đóng gói Windows NSIS Installer | `npm run dist:win` | **PASS** (`release/Project-Hub-Setup-0.1.0.exe` — 109.7 MB) |
| Smoke test bản đóng gói `Project Hub.exe` (chạy thật trong `app.asar` + unpacked `better-sqlite3`) | Playwright launch `release/win-unpacked/Project Hub.exe` | **PASS** (Dashboard load, IPC + SQLite + migrations chạy sạch, 0 lỗi console) |

---

## 3. Đối chiếu 12 tiêu chí MVP Acceptance Criteria (PDD mục 14)

| # | Tiêu chí MVP | Trạng thái | Ghi chú xác minh |
|---|---|---|---|
| 1 | Cài đặt và mở app trên Windows không cần server | **Đã build & smoke test `.exe`** | Cần cài thử `Project-Hub-Setup-0.1.0.exe` trên máy Windows sạch không có môi trường dev |
| 2 | Tạo, sửa, archive, xóa project; dữ liệu tồn tại sau restart | **PASS** | Integration + E2E restart |
| 3 | Chọn root folder và mở Explorer đúng vị trí | **PASS (tự động) / Cần smoke test Explorer thật** | E2E mock OS shell; cần bấm thử thủ công trên Windows |
| 4 | Thêm folder/file/URL, copy path, open/reveal đúng loại | **PASS (tự động) / Cần smoke test OS thật** | Integration + E2E |
| 5 | Resource bị di chuyển được báo lỗi và có thể relink | **PASS** | Integration + E2E đổi tên thư mục thật |
| 6 | Xóa resource/project không xóa tài nguyên gốc | **PASS** | Integration + E2E kiểm chứng `fs.existsSync` |
| 7 | Tạo task, cập nhật trạng thái, priority, deadline, milestone | **PASS** | Unit + Integration + E2E |
| 8 | Today/Overdue/Progress chính xác, gồm trường hợp không có task | **PASS** | Unit + Integration + E2E |
| 9 | Calendar và Dashboard phản ánh thay đổi dữ liệu | **PASS** | Integration + E2E |
| 10 | Backup/restore thành công; backup lỗi không ghi đè dữ liệu hiện tại | **PASS** | Integration (kể cả rollback) + E2E |
| 11 | IPC từ nguồn không hợp lệ bị từ chối; không mở scheme nguy hiểm | **PASS** | Unit + Security guards + E2E sandbox check |
| 12 | Installer hoạt động trên máy Windows không có môi trường dev | **Cần test thủ công trên máy Windows sạch** | Đã sinh `release/Project-Hub-Setup-0.1.0.exe` và smoke test `Project Hub.exe` |
