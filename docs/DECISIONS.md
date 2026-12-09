# Project Hub — Nhật ký quyết định (DECISIONS)

> Ghi nhận các quyết định kiến trúc (ADR) đã chốt và các câu hỏi còn mở từ [PROJECT_HUB_PDD_v0.1.md](../PROJECT_HUB_PDD_v0.1.md).  
> Nguyên tắc: Mọi đề xuất trong PDD v0.1 đều ở trạng thái **Proposed** cho đến khi người dùng xác nhận.

## 1. Đề xuất kỹ thuật đang chờ xác nhận

| ID | Hạng mục | Đề xuất hiện tại (PDD v0.1) | Trạng thái | Ghi chú |
|---|---|---|---|---|
| DEC-001 | Tên sản phẩm | Project Hub | Proposed | Cần xác nhận tên chính thức, logo, bảng màu |
| DEC-002 | Desktop runtime | Electron | Proposed | Hỗ trợ React & OS tốt; cần kiểm tra rebuild native SQLite khi đóng gói |
| DEC-003 | Frontend | React + TypeScript + Vite | Proposed | State: React state + Zustand khi cần shared state |
| DEC-004 | Styling | Tailwind CSS hoặc CSS Modules | Open | Chưa chốt lựa chọn cụ thể & UI component library |
| DEC-005 | Database | SQLite (`better-sqlite3`) | Proposed | Lưu trong `app.getPath('userData')`, bật `PRAGMA foreign_keys = ON` |
| DEC-006 | Validation & Testing | Zod + Vitest + Playwright | Proposed | Unit + Integration (SQLite tạm) + E2E Electron |
| DEC-007 | Packaging | `electron-builder` (Windows) | Proposed | Mục tiêu cài đặt trên máy Windows sạch không có môi trường dev |
| DEC-008 | Mở rộng đăng nhập & Mobile (tương lai) | Giữ MVP offline trên Windows; chuẩn bị nền móng sync-ready ngay từ Phase 0 (UUID, soft-delete, tách API adapter) | Planned (Future) | Thay `INTEGER PRIMARY KEY` (PDD v0.1 mục 9) bằng `UUID` để tránh trùng ID khi sync nhiều thiết bị; xem chi tiết mục 4 |

## 2. Câu hỏi sản phẩm & nghiệp vụ còn mở (PDD mục 17)

- [ ] **Task độc lập & Resource**: Task không thuộc project có cần liên kết resource riêng trong MVP không? (Hiện PDD đề xuất chưa hỗ trợ ở MVP).
- [ ] **Tính năng Task nâng cao**: Có cần subtask, recurring task, time tracking, hoặc tag nhiều-nhiều không?
- [ ] **Global resource & Template**: Có cần tài nguyên dùng chung ngoài project và project template không?
- [ ] **Calendar & Reminder**: Giao diện Calendar chi tiết đến mức nào? Có cần thông báo/reminder từ OS không?
- [ ] **Đường dẫn nâng cao**: Mức độ ưu tiên cho relative path, multi-root workspace, network share và ổ đĩa rời?
- [ ] **Bảo mật & Đồng bộ sau này**: Có cần mã hóa database cục bộ không? (Định hướng đồng bộ đa thiết bị & mobile đã được ghi nhận tại `DEC-008` / mục 4).

## 3. Nguyên tắc kiến trúc đã cố định trong PDD

- **SEC-001 (Electron Security Boundary)**: Bật `contextIsolation`, `sandbox`, tắt `nodeIntegration`; `renderer` không truy cập Node/SQLite/FS trực tiếp; chặn navigation/`window.open` ngoài ý muốn và không chạy lệnh shell tùy ý.
- **DATA-001 (Non-destructive Resource Deletion)**: Resource chỉ là tham chiếu đến tài nguyên gốc; xóa project hoặc resource tuyệt đối không xóa file/folder thật trên máy.
- **DATA-002 (Safe Schema Evolution)**: Thay đổi DB phải dùng migration có version trong `src/main/database/migrations/`, không reset DB người dùng để sửa lỗi.

## 4. Định hướng mở rộng Đăng nhập & Mobile (DEC-008 — Post-MVP)

MVP vẫn giữ phạm vi **offline-first trên Windows** (chưa có server, tài khoản hay app mobile) để đảm bảo tiến độ. Tuy nhiên, để mở rộng lên đa thiết bị (Web/PWA hoặc Mobile app) về sau mà không phải viết lại nền tảng, cần áp dụng các chuẩn bị nhẹ ngay từ Phase 0:

1. **Khóa chính dùng `UUID` (`TEXT`) thay cho `INTEGER PRIMARY KEY` tự tăng**:
   - Đảm bảo dữ liệu tạo offline trên Windows và trên điện thoại không bị xung đột ID khi đồng bộ 2 chiều.
2. **Hỗ trợ soft-delete (`deleted_at` nullable) & timestamp nhất quán**:
   - Mọi bảng đồng bộ có `updated_at` (ISO 8601 UTC) và cân nhắc cột `deleted_at` để phục vụ delta sync khi xóa bản ghi trên nhiều thiết bị.
3. **Phân tách rõ tài nguyên cục bộ vs tài nguyên cloud/URL**:
   - Projects, Tasks, Milestones, Calendar/Schedules, Notes và `URL` resources đồng bộ và dùng đầy đủ trên điện thoại.
   - Các loại local (`FOLDER`, `FILE`, `WORKSPACE`, `GIT_LOCAL`) chỉ mở được trên máy tính nguồn; khi sync đa thiết bị có thể gắn metadata thiết bị (ví dụ `device_id` / tên máy) để hiển thị ở chế độ xem thông tin trên mobile thay vì báo lỗi missing path.
4. **Tách biệt lớp giao tiếp dữ liệu ở Frontend**:
   - `src/shared/` giữ sạch (không import Electron/Node).
   - `src/renderer/lib/` bọc toàn bộ lời gọi `window.api` (IPC) sau một interface trừu tượng, để sau này bản Web/PWA/Capacitor chỉ cần thay adapter gọi REST/BaaS (Supabase/Firebase) mà vẫn tái sử dụng phần lớn UI và Zod schemas.
