# Plan: Task Detail — Tài nguyên thư mục gốc mặc định, Mở bằng ứng dụng & Header Actions

- **Ngày**: 11/12/2026
- **Nhánh**: `feat/task-detail-root-resource-and-actions`
- **Phạm vi**: Cải thiện trải nghiệm quản lý chi tiết công việc (`TaskDetailModal`) và biểu mẫu tạo công việc (`TaskFormModal`) cho các dự án có đường dẫn gốc (`rootPath`).

## Mục tiêu

1. **Thư mục gốc mặc định như tài nguyên có thể chọn**:
   - Khi công việc thuộc một dự án có `rootPath` nhưng dự án chưa đăng ký thư mục gốc đó thành một tài nguyên (bao gồm trường hợp dự án chưa có tài nguyên nào), bổ sung mục chọn `[Thư mục gốc mặc định] <rootPath>` ngay trong danh sách gắn tài nguyên của `TaskDetailModal` và danh sách checkbox tài nguyên của `TaskFormModal`.
   - Khi người dùng chọn và gắn, ứng dụng tự động tạo tài nguyên loại `FOLDER` trỏ tới `project.rootPath` và liên kết vào công việc.
2. **Nút `Mở bằng <logo> | ▾` ngay tại danh sách tài nguyên của Task**:
   - Mỗi tài nguyên cục bộ (khác `URL`) gắn trên `TaskDetailModal` có cụm nút tách `Mở bằng <logo> | ▾` để bấm 1 lần mở nhanh bằng ứng dụng ưu tiên của dự án hoặc bấm `▾` mở `OpenWithAppModal` chọn ứng dụng khác.
3. **Tăng cỡ chữ tiêu đề & đặt cụm icon Chỉnh sửa / Xóa ngang hàng tiêu đề**:
   - Nâng tiêu đề `TaskDetailModal` lên `text-xl font-bold leading-snug tracking-tight` (hỗ trợ `titleClassName`, `headerSubtitle`, `headerActions`, `disableEscape` trên `Modal.tsx`).
   - Đẩy cụm badge trạng thái / độ ưu tiên / dự án / cột mốc / danh mục lên sát ngay dưới tiêu đề trong header (`headerSubtitle`).
   - Đặt nút icon **Chỉnh sửa** (`Pencil`) và **Xóa** (`Trash2`) ngay ngang hàng với tiêu đề (chỉ hiển thị icon, giữ `aria-label` và `title` đầy đủ cho accessibility), kèm hộp thoại xác nhận `ConfirmDialog` đảm bảo `DATA-001` (không xóa file/folder gốc trên ổ đĩa).
4. **Liên kết nhiều tài nguyên linh hoạt ngay trong `TaskDetailModal`**:
   - Bổ sung nút **`+ Thêm tài nguyên`** trên tiêu đề mục tài nguyên để tạo mới (file, folder, URL, git repo) và tự động gắn ngay vào task mà không cần rời hộp thoại.
   - Khi dự án có từ 2 tài nguyên chưa gắn trở lên, bổ sung chế độ **`Chọn nhiều`** (checkbox list) để gắn hàng loạt tài nguyên trong một lần bấm.

## Kiểm thử & Xác minh

- `npm run typecheck` & `npm run build`
- `npm run test:unit` & `npm run test:integration`
- `npm run test:e2e` (bổ sung kiểm thử E2E trong `tests/e2e/open-with-app.e2e.mjs` cho luồng gắn thư mục gốc mặc định trên dự án 0 tài nguyên, mở tài nguyên task bằng ứng dụng ngoài, và xóa task bằng nút thùng rác trên header)
- `impeccable detect src/renderer/`
- Chụp ảnh thực tế `TaskDetailModal` trước và sau khi gắn tài nguyên để kiểm tra trực quan.
