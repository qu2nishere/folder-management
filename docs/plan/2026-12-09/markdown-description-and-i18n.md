# Plan 08 — Markdown Description, Spacious Task Modal & Pure Vietnamese / English i18n

> **Ngày lập**: 2026-12-09  
> **Trạng thái**: Completed  
> **Nhánh Git**: `feat/markdown-description-and-i18n`

---

## 1. Mục tiêu

1. **Tab Mô tả (Markdown) xuất hiện đầu tiên trong Project Detail**:
   - Khi mở một dự án, tab **Mô tả** (English: **Description**) đứng ở vị trí đầu tiên và mặc định hiển thị nội dung mô tả đã định dạng Markdown (heading, danh sách, checklist, bold/italic, code block, bảng, blockquote, link `http`/`https` an toàn không dùng `dangerouslySetInnerHTML`).
   - Hỗ trợ chỉnh sửa trực tiếp ngay trong tab Mô tả (chế độ `Viết` / `Xem trước` / `Chia đôi`) và dán nguyên file `.md` (giới hạn tới 50.000 ký tự, giữ nguyên thụt dòng).
2. **Mở rộng hộp thoại Công việc (TaskFormModal & TaskDetailModal)**:
   - Tăng kích thước `TaskFormModal` lên `max-w-4xl` với khu vực cuộn mượt (`Modal.tsx`), khu vực **Mô tả** rộng rãi (`min-h-[240px]`) hỗ trợ dán cả file `.md` giữ đúng định dạng và chuyển đổi `Viết` / `Xem trước` / `Chia đôi`.
   - Hiển thị mô tả Markdown có định dạng chuẩn trong `TaskDetailModal`.
3. **Thuần Tiếng Việt (bỏ đóng mở ngoặc tiếng Anh) + Cài đặt Ngôn ngữ (`vi` / `en`)**:
   - Loại bỏ các nhãn trộn song ngữ kiểu `Tổng quan (Dashboard)`, `Lịch (Calendar)`, `Danh mục (Category)`, `Deadline (ngày)`... để Tiếng Việt hoàn toàn thuần tự nhiên khi chọn Tiếng Việt, và thuần Tiếng Anh khi chọn English.
   - Bổ sung cài đặt **Ngôn ngữ** (`vi` / `en`, mặc định `vi`) trong bảng SQLite `settings` và màn hình **Cài đặt**, đổi ngôn ngữ tức thì và lưu bền vững sau khi khởi động lại.

## 2. Tiêu chí hoàn thành (DoD)
- [x] Mở Project mặc định vào tab **Mô tả** ở vị trí đầu tiên, hiển thị đúng định dạng Markdown và cho chỉnh sửa/dán file `.md`.
- [x] Hộp thoại tạo/sửa công việc rộng rãi (`max-w-4xl`), dán file `.md` giữ đúng định dạng và xem trước trực tiếp; chi tiết công việc render Markdown đẹp.
- [x] Giao diện Tiếng Việt không còn đóng mở ngoặc tiếng Anh; cài đặt **Ngôn ngữ** (`Tiếng Việt` / `English`) đổi ngôn ngữ tức thì và lưu bền vững qua SQLite.
- [x] `typecheck`, `build`, `test:unit`, `test:integration` và toàn bộ `test:e2e` pass 100%.
