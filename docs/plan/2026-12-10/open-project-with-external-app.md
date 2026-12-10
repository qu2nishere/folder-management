# Kế hoạch: Mở Thư mục / Tệp Dự án bằng Ứng dụng Tùy chọn (Open with App)

> Ngày: 10/12/2026  
> Nhánh: `feat/open-with-external-app`

## Mục tiêu
Cho phép người dùng từ bên trong một dự án chọn **ứng dụng cụ thể** (tự nhận diện các IDE/Editor/Terminal đã cài trên Windows như VS Code, Antigravity, Antigravity IDE, Cursor, Android Studio, IntelliJ IDEA, PyCharm, Sublime Text, Notepad++, Windows Terminal, Blender... hoặc tự chọn thêm file `.exe` bất kỳ) để **mở thẳng thư mục gốc dự án hoặc một tệp/thư mục tài nguyên cụ thể của dự án đó**.

## Thiết kế kiến trúc & Bảo mật (`SEC-001`, `DATA-001`, `DATA-002`, `DEC-008`)
1. **Không truyền lệnh shell tùy ý từ Renderer**:
   - Renderer chỉ gửi `appId` (ID của app hệ thống đã nhận diện hoặc UUID của app tùy chọn người dùng lưu trong SQLite) và `projectId` / `resourceId`.
   - `AppLauncherAdapter` chạy tiến trình bằng `spawn(exePath, args, { shell: false, detached: true, stdio: 'ignore' })` — tuyệt đối không dùng `shell: true`, không nội suy chuỗi lệnh.
   - Chỉ chấp nhận file thực thi `.exe` tồn tại thật trên ổ đĩa (chặn `.bat`, `.cmd`, `.ps1`, `.vbs`, `.js`, ...).
   - Xóa ứng dụng tùy chọn trong app chỉ xóa bản ghi SQLite, không bao giờ xóa file trên máy (`DATA-001`).
2. **Migration SQLite (`007_external_apps.sql`)**:
   - Bảng `external_apps` (`id TEXT PRIMARY KEY` UUID, `name`, `executable_path`, `supports_folder`, `supports_file`, `created_at`, `updated_at`, `deleted_at`).
3. **Giao diện người dùng (Cozy Workspace + Squared Geometry)**:
   - Nút **`Mở bằng ứng dụng`** đặt tại Hàng 2 header của `ProjectDetailView` (cạnh `Mở thư mục gốc` và `Mở không gian làm việc`).
   - Nút biểu tượng **`Mở bằng ứng dụng`** trên từng dòng tài nguyên cục bộ trong `ResourceListPanel`.
   - Hộp thoại `OpenWithAppModal`: chọn mục tiêu (mặc định Thư mục gốc hoặc đổi sang bất kỳ tệp/thư mục tài nguyên cục bộ nào của dự án), chọn ứng dụng đã phát hiện hoặc ứng dụng tùy chọn (nhớ ứng dụng dùng gần nhất), và thêm/xóa ứng dụng `.exe` tùy chọn.
4. **Kiểm thử**:
   - Unit test (Zod schema, chặn non-`.exe`, dựng tham số an toàn cho Terminal vs IDE).
   - Integration test SQLite thật (migration `007`, CRUD app tùy chọn, mở thư mục gốc & tài nguyên relative path).
   - Playwright Electron E2E test luồng thêm app `.exe` và mở thư mục gốc + tệp tài nguyên từ bên trong dự án.
