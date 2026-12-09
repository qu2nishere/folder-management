# Kế hoạch Tinh chỉnh Giao diện (UI Polish — Giữ nguyên Theme Cozy Workspace + RPG)

> Ngày: 09/12/2026  
> Nhánh: `feat/ui-polish-cozy-workspace`

## Mục tiêu
Tinh chỉnh độ hoàn thiện thị giác, phân cấp thông tin, độ tương phản và sự đồng nhất giữa các màn hình trong khi **giữ nguyên hoàn toàn bảng màu Cozy Workspace + RPG** (`Cream #F5F1E8`, `Paper #FBF8F1`, `Sand #DCD5C6`, `Sage #86A789`, `Gold #C49A6C`, `Forest #303B35` và Dark mode rừng trầm).

## Các hạng mục tinh chỉnh
1. **Nền tảng CSS & Bề mặt trình duyệt (`src/renderer/styles/globals.css`)**:
   - Nâng độ tương phản cho nút chính Sage (`--color-blue-600`/`700`) và chữ phụ trên nền tối (`--color-slate-400`/`500`) đạt chuẩn WCAG AA (> 4.8:1).
   - Đồng bộ `accent-color` (hết checkbox cam mặc định trên Windows), `caret-color`, `::selection`, `:focus-visible` theo tông Cozy Sage/Gold.
   - Xử lý cảnh báo `side-tab` ở `.cozy-rich-editor blockquote` bằng viền bo đều tinh tế.
2. **Thanh bên & Thanh trên (`Sidebar.tsx`, `Topbar.tsx`, `StatusBadge.tsx`)**:
   - Mở rộng chiều rộng mặc định Sidebar (`252px` → `264px`) để dòng phụ đề không bị cắt chữ `...`.
   - Làm nhẹ viền 2 cụm điều hướng, chuẩn hóa chiều cao `h-9` đồng bộ trên Topbar và thêm `tabular-nums` cho số liệu/tiến độ.
3. **Tổng quan & Kế hoạch ngày (`DashboardView.tsx`, `DailyPlanningView.tsx`)**:
   - Tinh gọn phần đầu Hero Banner (đặt tiêu đề `Tổng quan` nổi bật, phụ đề RPG gọn bên dưới), thêm `tabular-nums` và hiệu ứng hover tinh tế cho thẻ KPI.
   - Xếp lại dòng lịch cá nhân trong khối `Sắp tới (14 ngày) & Lịch` để tiêu đề không bị cắt cụt.
   - Sửa lỗi nút `Thêm hôm nay & quá hạn` bị rớt xuống 2 dòng và loại bỏ dòng đếm tiến độ bị lặp ở `DailyPlanningView`.
4. **Dự án, Công việc, Kanban, Lịch, Tài nguyên & Cài đặt**:
   - Sửa lỗi `border-t-4` lệch góc bo trên cột Kanban (`TaskKanbanBoard.tsx`) và thay bằng chấm trạng thái ở tiêu đề cột.
   - Đồng bộ màu `Milestone` (tím → Vàng Cozy Gold) và `Lịch cá nhân` (xanh lơ gắt → xanh xám rừng dịu) trên Lịch, Kanban, Công việc và Tài nguyên.
   - Gỡ nút `+ Thêm công việc` / `+ Thêm lịch` bị lặp lại ngay dưới Topbar ở màn hình cấp cao nhất; Việt hóa nút `Context` → `Chi tiết`.
   - Bổ sung biểu tượng đồng nhất và dấu tick chọn gọn gàng cho các mục trong `SettingsView.tsx`.
5. **Hệ thống hình khối góc vuông hài hòa (`globals.css` + toàn bộ badge/thanh tiến độ/modal)**:
   - Chuẩn hóa biến `--radius-*` trong `@theme` về góc vuông sắc nét (`2px`, `0px` cho thanh tiến độ & thanh cuộn).
   - Chuyển toàn bộ capsule `rounded-full` (nhãn trạng thái, ưu tiên, XP, số đếm, ô ngày hôm nay trên Lịch, hộp icon trạng thái rỗng) sang thẻ vuông `rounded-sm`, chỉ giữ hình tròn cho các chấm màu nhỏ (`8px–12px`) và nút tick hoàn thành.
