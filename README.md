# Project Hub

Ứng dụng desktop quản lý dự án, công việc cá nhân và liên kết tài nguyên cục bộ trên Windows (offline-first).

> Tài liệu thiết kế chi tiết: [PROJECT_HUB_PDD_v0.1.md](./PROJECT_HUB_PDD_v0.1.md)  
> Theo dõi tiến độ: [docs/PROGRESS.md](./docs/PROGRESS.md) | Nhật ký quyết định: [docs/DECISIONS.md](./docs/DECISIONS.md)

## Cấu trúc thư mục

```text
folder-management/
├── PROJECT_HUB_PDD_v0.1.md        # Tài liệu thiết kế dự án (PDD v0.1)
├── AGENTS.md                      # Hướng dẫn cho AI coding agent (quy trình, Git branch & commit)
├── README.md                      # Tổng quan & bản đồ cấu trúc dự án
├── .gitignore                     # Loại trừ build, dependencies, file DB cục bộ
├── docs/
│   ├── PROGRESS.md                # Tiến độ các phase (0 -> 6), blockers, test results
│   ├── DECISIONS.md               # Quyết định kiến trúc (ADR) & các câu hỏi mở
│   └── plan/
│       └── YYYY-MM-DD/            # Kế hoạch triển khai chi tiết theo ngày & từng tính năng/phase
├── build/                         # Tài nguyên đóng gói installer Windows (electron-builder)
├── scripts/                       # Script hỗ trợ dev/build (rebuild native SQLite, smoke test)
├── src/
│   ├── main/                      # Electron Main Process (nghiệp vụ, SQLite, OS)
│   │   ├── app/                   # Lifecycle app, cửa sổ chính, đường dẫn userData
│   │   ├── security/              # Xác thực IPC sender, chặn URL/executable nguy hiểm, navigation guard
│   │   ├── ipc/                   # Handler các kênh IPC (projects, tasks, resources, backup, ...)
│   │   ├── services/              # Application Services (progress, Today/Overdue, transaction)
│   │   ├── repositories/          # Tầng persistence SQLite (parameterized queries)
│   │   ├── database/              # Kết nối SQLite, PRAGMA foreign_keys = ON, migrator
│   │   │   └── migrations/        # Migration có version cho 9 bảng dữ liệu
│   │   └── adapters/              # Tách biệt tích hợp hệ điều hành & công cụ ngoài
│   │       ├── filesystem/        # Kiểm tra đường dẫn (AVAILABLE/MISSING/INACCESSIBLE), dialog picker
│   │       ├── shell/             # Electron shell (openPath, showItemInFolder, openExternal)
│   │       ├── backup/            # SQLite backup API snapshot & restore có rollback
│   │       └── git/               # Read-only Git adapter (Phase 6: branch & dirty status)
│   ├── preload/                   # Cầu nối contextBridge an toàn (chỉ expose typed API)
│   │   └── api/                   # Nhóm API theo domain ánh xạ với IPC contracts
│   ├── renderer/                  # React + TypeScript UI (không truy cập Node/FS trực tiếp)
│   │   ├── app/                   # App shell, routing, theme provider
│   │   ├── components/            # Component dùng chung
│   │   │   ├── layout/            # Sidebar cố định, Pinned projects, Topbar (Search / + New)
│   │   │   └── ui/                # Button, Modal, ConfirmDialog, Loading/Empty/Error states
│   │   ├── features/              # Feature modules tách riêng UI và logic gọi API
│   │   │   ├── dashboard/         # Thống kê, dự án gần đây, task hôm nay/quá hạn, Quick Access
│   │   │   ├── projects/          # Grid/List, filter/pin, Project Detail (Overview/Tabs)
│   │   │   ├── tasks/             # List view (MVP), lọc Today/Upcoming/Overdue, Task Context (Kanban sau)
│   │   │   ├── resources/         # Folder/File/Workspace/Git/URL, picker, open/reveal/copy/relink
│   │   │   ├── milestones/        # Milestone theo project & tính tiến độ
│   │   │   ├── calendar/          # Month view (deadline task, milestone, lịch cá nhân)
│   │   │   ├── notes/             # Ghi chú gắn theo project
│   │   │   └── settings/          # Theme light/dark, thư mục dữ liệu, backup/restore
│   │   ├── hooks/                 # Custom React hooks (phím tắt, debounce, ...)
│   │   ├── stores/                # Shared UI state (Zustand khi cần)
│   │   ├── lib/                   # Helper format ngày giờ địa phương, wrapper gọi preload API
│   │   └── styles/                # Theme tokens (light/dark), global CSS
│   └── shared/                    # Dùng chung main/preload/renderer (KHÔNG import Node/Electron)
│       ├── contracts/             # Danh sách kênh IPC & response envelope { ok, data | error }
│       ├── schemas/               # Zod schemas kiểm tra input và dữ liệu domain
│       ├── types/                 # Domain types & enums (Status, Priority, ResourceType, ...)
│       └── constants/             # Extension bị chặn, URL scheme hợp lệ, giá trị mặc định
└── tests/                         # Kiểm thử theo chiến lược PDD mục 15
    ├── unit/                      # Progress, date filters, validation, status transitions
    ├── integration/               # SQLite thật (DB tạm), migrations, FK/cascade, backup/restore
    ├── e2e/                       # Playwright cho Electron & Windows smoke tests
    └── fixtures/                  # Dữ liệu mẫu & edge cases (Unicode, khoảng trắng, missing path)
```

## Nguyên tắc kiến trúc cốt lõi

1. **Ranh giới bảo mật Electron**: `renderer/` không truy cập trực tiếp Node.js, SQLite hay filesystem. Mọi thao tác đi qua `preload/` (`contextBridge`, bật `contextIsolation` + `sandbox`, tắt `nodeIntegration`) đến `main/ipc/`.
2. **Tách lớp rõ ràng**: `renderer/features/*` tách UI và lời gọi API; `main/services/` không phụ thuộc React; `main/repositories/` chỉ lo persistence; `shared/` không import runtime Node/Electron.
3. **An toàn tài nguyên gốc**: Resource chỉ là tham chiếu. Xóa project hoặc resource trong ứng dụng **không bao giờ** xóa file/folder thật trên máy.
4. **Phát triển theo từng Phase**: Ưu tiên hoàn thành vertical slice `Project -> Resource -> Open Explorer` ở Phase 0–1 trước khi mở rộng tính năng.
