# Plan 07 — Cozy Workspace + RPG Theme & Resizable 2-Group Sidebar

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed  
> **Nhánh Git**: `feat/cozy-rpg-theme-resizable-sidebar`

---

## 1. Mục tiêu

Nâng cấp giao diện Project Hub theo phong cách **Cozy Workspace + RPG ("Life Adventure — Every day is a new quest.")**:
- Giữ trọn vẹn sự rõ ràng, dễ sử dụng của một ứng dụng quản lý dự án & công việc, kết hợp bản sắc game RPG ấm áp (Level, XP, Daily Quests, Skill Tree, Daily XP earned).
- Áp dụng nhất quán bảng màu đề xuất trên toàn ứng dụng (cả chế độ Sáng lẫn Tối hài hòa):
  - **Cream** `#F5F1E8`
  - **Sand** `#DCD5C6`
  - **Sage** `#86A789`
  - **Gold** `#C49A6C`
  - **Forest** `#303B35`
- Thiết kế lại **Sidebar bên trái**:
  - Tách rõ thành **2 cụm điều hướng**:
    1. **Cụm 1 (Tổng quan & Lịch)**: `Tổng quan (Dashboard)`, `Lịch (Calendar)`
    2. **Cụm 2 (Không gian làm việc)**: `Kế hoạch ngày (Daily Plan)`, `Dự án (Projects)`, `Công việc (Tasks)`, `Tài nguyên (Resources)`
  - Hỗ trợ **co giãn kéo qua trái/phải** (drag resize handle `180px–400px`, kéo thu gọn xuống chế độ icon `72px` hoặc bấm nút thu gọn, double-click đặt lại mặc định, lưu kích thước vào `localStorage`).

## 2. Thiết kế kỹ thuật

1. **Global Theme Tokens (`src/renderer/styles/globals.css`)**:
   - Định nghĩa CSS custom properties cho bảng màu Cozy RPG (`--cozy-cream`, `--cozy-sand`, `--cozy-sage`, `--cozy-gold`, `--cozy-forest`) và tinh chỉnh `@theme` của Tailwind v4 (`slate`, `blue`, `amber`) theo tông ấm tự nhiên để mọi màn hình/modal/badge đồng bộ tuyệt đối mà vẫn đảm bảo tương phản WCAG.
2. **Pure RPG Domain (`src/shared/domain/rpg.ts`)**:
   - Không cần thay đổi schema DB: tính toán trực tiếp từ `tasks` và `categories` thật trong SQLite.
   - Phần thưởng XP theo độ ưu tiên (`LOW`: +15, `MEDIUM`: +20, `HIGH`: +30, `URGENT`: +40).
   - Tính `totalXp`, `level`, `rankTitle`, `xpInCurrentLevel`, `xpForNextLevel`, `dailyXpEarned` (XP kiếm được hôm nay) và `skills` (Skill Tree theo danh mục `Category`).
3. **Resizable 2-Group Sidebar (`src/renderer/components/layout/Sidebar.tsx`)**:
   - Tách 2 cụm rõ ràng với nhãn cụm & đường kẻ Sand; sửa lỗi xuống dòng lệch của item dài bằng `text-left` + `truncate`.
   - Thêm thanh kéo mép phải (`role="separator"`, `data-testid="sidebar-resize-handle"`), hỗ trợ thu gọn gọn gàng và nhớ độ rộng trong `localStorage`.
4. **Cozy RPG Dashboard & Daily Plan (`DashboardView.tsx`, `DailyPlanningView.tsx`)**:
   - Thêm Hero Banner **"Life Adventure — Every day is a new quest."** kèm thanh `Level — Rank`, `XP / Next XP`, `Daily XP earned`.
   - Nâng cấp danh sách **Daily Quests** hiển thị phần thưởng `+XX XP` và cập nhật XP tức thì khi hoàn thành.
   - Thêm khu vực **Skill Tree** theo danh mục (hỗ trợ tạo nhanh 5 kỹ năng mẫu: `Programming`, `Japanese`, `Digital Art`, `3D Modeling`, `Health` nếu chưa có danh mục nào).
   - Giữ nguyên toàn bộ `data-testid`, heading và nhãn truy cập để toàn bộ 6 bộ E2E cũ tiếp tục pass 100%.

## 3. Tiêu chí hoàn thành (DoD)
- [x] Toàn bộ ứng dụng áp dụng bảng màu Cream / Sand / Sage / Gold / Forest hài hòa ở cả Light & Dark mode.
- [x] Sidebar tách đúng 2 cụm (`Tổng quan + Lịch` và `Các chức năng còn lại`) và kéo co giãn trái/phải mượt mà, lưu độ rộng sau khi mở lại.
- [x] Dashboard hiển thị sống động: `Life Adventure`, `Level / XP`, `Daily Quests (+XP)`, `Skill Tree`, `Daily XP earned`.
- [x] `typecheck`, `build`, `test:unit`, `test:integration` và toàn bộ `test:e2e` pass 100%.
