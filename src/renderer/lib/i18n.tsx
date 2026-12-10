import { createContext, useContext, type ReactNode } from 'react';
import type {
  AppLanguage,
  MilestoneStatus,
  ProjectStatus,
  ResourceAvailability,
  ResourceType,
  TaskPriority,
  TaskStatus,
  TaskView,
} from '@shared/types';

export const TRANSLATIONS = {
  vi: {
    // Brand & Navigation
    appTagline: 'Hành trình mỗi ngày • Ngoại tuyến',
    navGroupOverview: 'Tổng quan & Lịch',
    navGroupWorkspace: 'Không gian làm việc',
    navDashboard: 'Tổng quan',
    navCalendar: 'Lịch',
    navDailyPlan: 'Kế hoạch ngày',
    navProjects: 'Dự án',
    navTasks: 'Công việc',
    navResources: 'Tài nguyên',
    navSettings: 'Cài đặt',
    navPinnedProjects: 'Dự án đã ghim',
    navNoPinnedProjects: 'Chưa có dự án nào được ghim',
    navCollapseSidebar: 'Thu gọn thanh bên',
    navExpandSidebar: 'Mở rộng thanh bên',
    navResizeHint: 'Kéo trái/phải để co giãn (nháy đúp để đặt lại mặc định)',
    themeLight: 'Chế độ sáng',
    themeDark: 'Chế độ tối',
    themeLabelLight: 'Sáng',
    themeLabelDark: 'Tối',
    themeLabelSystem: 'Hệ thống',

    // Topbar
    quickAccess: 'Truy cập nhanh',
    quickAccessTooltip: 'Mở bảng truy cập nhanh (Ctrl+K)',
    actionNewProject: 'Tạo dự án',
    actionNewTask: 'Thêm công việc',
    actionNewEvent: 'Thêm lịch cá nhân',
    searchPlaceholderDefault: 'Tìm dự án theo tên hoặc mô tả... (Ctrl+K)',
    searchPlaceholderProject: 'Tìm trong dự án hiện tại... (Ctrl+K)',
    searchPlaceholderTasks: 'Tìm công việc theo tiêu đề hoặc mô tả... (Ctrl+K)',
    searchPlaceholderResources: 'Tìm tài nguyên theo tên hoặc đường dẫn... (Ctrl+K)',

    // Dashboard & Cozy RPG
    rpgTitle: 'Hành trình mỗi ngày',
    rpgSubtitle: 'Mỗi ngày là một nhiệm vụ mới.',
    dashboardHeading: 'Tổng quan',
    todayLabel: 'Hôm nay',
    openDailyPlanBtn: 'Lập kế hoạch ngày',
    dailyXpLabel: 'XP hôm nay',
    adventurerStatus: 'Cấp độ hành trình',
    levelWord: 'Cấp',
    totalXpLabel: 'Tổng',
    questsDoneLabel: 'nhiệm vụ hoàn thành',
    xpToNextPrefix: 'Còn',
    xpToNextSuffix: 'XP lên Cấp',
    kpiActiveProjects: 'Dự án đang hoạt động',
    kpiTodayTasks: 'Công việc hôm nay',
    kpiOverdueTasks: 'Công việc quá hạn',
    kpiCompletedTasks: 'Công việc hoàn thành',
    dailyQuestsTitle: 'Nhiệm vụ hôm nay & quá hạn',
    openTasksLink: 'Mở công việc',
    noFocusTasks: 'Tuyệt vời! Bạn đã hoàn tất mọi nhiệm vụ hôm nay và không có việc nào quá hạn.',
    overdueLabel: 'Quá hạn',
    recentProjectsTitle: 'Dự án gần đây & tiến độ',
    viewAll: 'Xem tất cả',
    noProjectsYet: 'Chưa có dự án nào. Nhấn nút "Tạo dự án" ở góc trên để bắt đầu.',
    resourceCountUnit: 'tài nguyên',
    quickAccessResourcesTitle: 'Tài nguyên mở nhanh',
    quickAccessResourcesHint: 'Ưu tiên tài nguyên đã ghim',
    noResourcesYet: 'Chưa có tài nguyên nào. Hãy thêm thư mục, tệp tin hoặc liên kết trong dự án của bạn.',
    skillTreeTitle: 'Cây kỹ năng',
    skillTreeHint: 'Theo danh mục công việc',
    skillTreeEmptyDesc: 'Mỗi danh mục công việc là một nhánh kỹ năng phát triển theo điểm XP bạn kiếm được.',
    seedSkillsBtn: 'Khởi tạo 5 kỹ năng mẫu',
    seedingSkillsBtn: 'Đang mở khóa...',
    upcomingTitle: 'Sắp tới (14 ngày) & Lịch',
    openCalendarLink: 'Mở lịch',
    noUpcomingItems: 'Chưa có hạn hoàn thành hay sự kiện lịch nào trong 14 ngày tới.',
    personalSchedulesLabel: 'Lịch cá nhân',
    upcomingDeadlinesLabel: 'Hạn hoàn thành sắp tới',

    // Project Detail & Description
    backToProjects: 'Quay lại danh sách dự án',
    openRootFolder: 'Mở thư mục gốc',
    openWithApp: 'Mở bằng ứng dụng',
    openWorkspace: 'Mở không gian làm việc',
    pinned: 'Đã ghim',
    pin: 'Ghim',
    edit: 'Chỉnh sửa',
    archive: 'Lưu trữ',
    delete: 'Xóa',
    tabDescription: 'Mô tả',
    tabResources: 'Tài nguyên',
    tabTasks: 'Công việc',
    tabMilestones: 'Cột mốc',
    tabNotes: 'Ghi chú',
    tabInfo: 'Thông tin',
    projectDescriptionHeading: 'Mô tả dự án',
    // Rich Description Editor & .md Import
    importMdBtn: 'Thêm tệp .md',
    richEditorHint: 'Dán văn bản có định dạng (bảng, in đậm, danh sách...) để giữ nguyên bố cục, hoặc dùng nút "Thêm tệp .md" để nhập file Markdown.',
    projectDescriptionEmpty: 'Chưa có mô tả cho dự án này. Nhấn "Chỉnh sửa mô tả" để viết, dán nội dung có định dạng hoặc thêm tệp .md.',
    projectDescPlaceholder: 'Viết mô tả dự án, dán bảng / văn bản có định dạng, hoặc nhấn "Thêm tệp .md"...',
    taskDescPlaceholder: 'Nhập chi tiết công việc, dán bảng / văn bản in đậm, hoặc nhấn "Thêm tệp .md"...',
    editDescriptionBtn: 'Chỉnh sửa mô tả',
    saveDescriptionBtn: 'Lưu mô tả',
    savingBtn: 'Đang lưu...',
    cancelBtn: 'Hủy',
    descriptionSavedMsg: 'Đã lưu mô tả dự án',
    timeInfoHeading: 'Thông tin thời gian',
    rootFolderLabel: 'Thư mục gốc',
    startDateLabel: 'Ngày bắt đầu',
    dueDateLabel: 'Hạn hoàn thành',
    createdAtLabel: 'Tạo lúc',
    updatedAtLabel: 'Cập nhật lúc',

    // Markdown Editor
    mdWrite: 'Viết',
    mdSplit: 'Chia đôi',
    mdPreview: 'Xem trước',
    mdHint: 'Hỗ trợ đầy đủ Markdown: # Tiêu đề, **đậm**, *nghiêng*, - [ ] danh sách kiểm tra, ```mã nguồn```, bảng... Bạn có thể dán nguyên nội dung tệp .md vào đây.',
    mdEmptyPreview: 'Chưa có nội dung để xem trước.',

    // Task Modal & Detail
    taskCreateTitle: 'Tạo công việc mới',
    taskEditTitle: 'Chỉnh sửa công việc',
    taskModalDesc: 'Công việc có thể gắn với một dự án cùng cột mốc & tài nguyên hoặc là việc cá nhân độc lập.',
    taskTitleLabel: 'Tiêu đề công việc',
    taskTitlePlaceholder: 'Ví dụ: Thiết kế cơ sở dữ liệu, Ôn tập chương 3...',
    taskDescLabel: 'Mô tả',
    taskProjectLabel: 'Dự án',
    taskStandaloneOption: 'Việc cá nhân độc lập',
    taskMilestoneLabel: 'Cột mốc',
    taskNoMilestoneOption: 'Không chọn cột mốc',
    taskMilestoneProjectOnly: 'Chỉ dùng cho việc thuộc dự án',
    taskStatusLabel: 'Trạng thái',
    taskPriorityLabel: 'Độ ưu tiên',
    taskDueDateLabel: 'Hạn hoàn thành',
    taskCategoryLabel: 'Danh mục',
    taskManageCategories: 'Quản lý danh mục',
    taskNoCategoryOption: 'Không phân loại',
    taskAttachResourcesLabel: 'Gắn tài nguyên đính kèm',
    taskNoProjectResources: 'Dự án này chưa có tài nguyên nào để gắn. Bạn có thể thêm tài nguyên và gắn sau.',
    taskCreateBtn: 'Tạo công việc',
    taskSaveBtn: 'Lưu thay đổi',
    taskDetailTitle: 'Chi tiết công việc',
    taskDetailNoDesc: 'Chưa có mô tả chi tiết cho công việc này.',
    taskContextHeading: 'Tài nguyên liên kết',
    taskAttachBtn: 'Gắn tài nguyên',
    taskCompletedAt: 'Hoàn thành lúc',
    noDueDate: 'Không có',

    // Daily Planning
    dailyPlanHeading: 'Kế hoạch ngày',
    dailyPlanSubtitle: 'Chọn danh sách công việc ưu tiên cần tập trung trong ngày — không tự thay đổi hạn hoàn thành gốc.',
    dailyPlanTodayBtn: 'Hôm nay',
    dailyPlanProgressLabel: 'Tiến độ nhiệm vụ ngày',
    dailyPlanItemsDone: 'mục hoàn thành',
    dailyPlanPriorityList: 'Danh sách ưu tiên',
    dailyPlanSuggestions: 'Đề xuất công việc',
    dailyPlanAddAllToday: 'Thêm hôm nay & quá hạn',

    // Settings
    settingsHeading: 'Cài đặt',
    settingsSubtitle: 'Quản lý ngôn ngữ, giao diện, phím tắt toàn cục và sao lưu cơ sở dữ liệu.',
    settingsLanguageTitle: 'Ngôn ngữ',
    settingsLanguageDesc: 'Chọn ngôn ngữ hiển thị cho toàn bộ ứng dụng. Lựa chọn được lưu trực tiếp trong cơ sở dữ liệu.',
    settingsLanguageSaved: 'Đã lưu cài đặt ngôn ngữ',
    settingsThemeTitle: 'Giao diện',
    settingsThemeDesc: 'Lựa chọn giao diện được lưu trực tiếp trong cơ sở dữ liệu ứng dụng.',
    settingsThemeLight: 'Sáng',
    settingsThemeLightDesc: 'Tông giấy kem ấm áp, rõ nét cho ban ngày',
    settingsThemeDark: 'Tối',
    settingsThemeDarkDesc: 'Tông rừng trầm dịu mắt khi làm việc buổi tối',
    settingsThemeSystem: 'Theo hệ thống',
    settingsThemeSystemDesc: 'Tự động khớp chế độ sáng/tối của Windows',
    settingsShortcutTitle: 'Phím tắt toàn cục',
    settingsDataDirTitle: 'Thư mục dữ liệu cục bộ',
    settingsBackupTitle: 'Sao lưu & Khôi phục dữ liệu',
    settingsOpenFolder: 'Mở thư mục',
    settingsCopyPath: 'Sao chép đường dẫn',
    settingsExportBackup: 'Xuất bản sao lưu',
    settingsImportBackup: 'Khôi phục từ sao lưu',

    // Projects List
    projectsHeading: 'Dự án',
    projectsSubtitle: 'Quản lý tập trung mọi dự án cùng thư mục gốc và tài nguyên trên máy tính.',
    calendarHeading: 'Lịch',
    tasksHeading: 'Công việc',
    resourcesHeading: 'Tài nguyên',
    viewList: 'Danh sách',
    viewKanban: 'Bảng cột',
  },
  en: {
    // Brand & Navigation
    appTagline: 'Life Adventure • Offline',
    navGroupOverview: 'Overview & Calendar',
    navGroupWorkspace: 'Workspace',
    navDashboard: 'Dashboard',
    navCalendar: 'Calendar',
    navDailyPlan: 'Daily Plan',
    navProjects: 'Projects',
    navTasks: 'Tasks',
    navResources: 'Resources',
    navSettings: 'Settings',
    navPinnedProjects: 'Pinned Projects',
    navNoPinnedProjects: 'No pinned projects yet',
    navCollapseSidebar: 'Collapse sidebar',
    navExpandSidebar: 'Expand sidebar',
    navResizeHint: 'Drag left/right to resize (double-click to reset)',
    themeLight: 'Light mode',
    themeDark: 'Dark mode',
    themeLabelLight: 'Light',
    themeLabelDark: 'Dark',
    themeLabelSystem: 'System',

    // Topbar
    quickAccess: 'Quick Access',
    quickAccessTooltip: 'Open Quick Access Palette (Ctrl+K)',
    actionNewProject: 'New Project',
    actionNewTask: 'New Task',
    actionNewEvent: 'New Schedule',
    searchPlaceholderDefault: 'Search projects by name or description... (Ctrl+K)',
    searchPlaceholderProject: 'Search in current project... (Ctrl+K)',
    searchPlaceholderTasks: 'Search tasks by title or description... (Ctrl+K)',
    searchPlaceholderResources: 'Search resources by name or path... (Ctrl+K)',

    // Dashboard & Cozy RPG
    rpgTitle: 'Life Adventure',
    rpgSubtitle: 'Every day is a new quest.',
    dashboardHeading: 'Dashboard',
    todayLabel: 'Today',
    openDailyPlanBtn: 'Plan Today',
    dailyXpLabel: 'Daily XP earned',
    adventurerStatus: 'Adventurer Status',
    levelWord: 'Level',
    totalXpLabel: 'Total',
    questsDoneLabel: 'quests done',
    xpToNextPrefix: '',
    xpToNextSuffix: 'XP to Lv.',
    kpiActiveProjects: 'Active Projects',
    kpiTodayTasks: 'Tasks Today',
    kpiOverdueTasks: 'Overdue Tasks',
    kpiCompletedTasks: 'Completed Tasks',
    dailyQuestsTitle: 'Daily Quests — Today & Overdue',
    openTasksLink: 'Open Tasks',
    noFocusTasks: 'Great job! No overdue tasks or quests due today.',
    overdueLabel: 'Overdue',
    recentProjectsTitle: 'Recent Projects & Progress',
    viewAll: 'View all',
    noProjectsYet: 'No projects yet. Click "New Project" in the top corner to begin.',
    resourceCountUnit: 'resources',
    quickAccessResourcesTitle: 'Quick Access Resources',
    quickAccessResourcesHint: 'Pinned resources prioritized',
    noResourcesYet: 'No resources yet. Link folders, files, or URLs inside your projects.',
    skillTreeTitle: 'Skill Tree',
    skillTreeHint: 'Driven by task categories',
    skillTreeEmptyDesc: 'Each task category grows as a skill branch whenever you earn XP from completed quests.',
    seedSkillsBtn: 'Initialize 5 Starter Skills',
    seedingSkillsBtn: 'Unlocking...',
    upcomingTitle: 'Upcoming (14 days) & Schedule',
    openCalendarLink: 'Open Calendar',
    noUpcomingItems: 'No deadlines or schedule events in the next 14 days.',
    personalSchedulesLabel: 'Personal Schedules',
    upcomingDeadlinesLabel: 'Upcoming Deadlines',

    // Project Detail & Description
    backToProjects: 'Back to projects',
    openRootFolder: 'Open Root Folder',
    openWithApp: 'Open with App',
    openWorkspace: 'Open Workspace',
    pinned: 'Pinned',
    pin: 'Pin',
    edit: 'Edit',
    archive: 'Archive',
    delete: 'Delete',
    tabDescription: 'Description',
    tabResources: 'Resources',
    tabTasks: 'Tasks',
    tabMilestones: 'Milestones',
    tabNotes: 'Notes',
    tabInfo: 'Overview',
    projectDescriptionHeading: 'Project Description',
    // Rich Description Editor & .md Import
    importMdBtn: 'Import .md file',
    richEditorHint: 'Paste formatted text (tables, bold, lists...) to preserve formatting, or click "Import .md file" to insert a Markdown document.',
    projectDescriptionEmpty: 'No description yet. Click "Edit Description" to write, paste formatted content, or import an .md file.',
    projectDescPlaceholder: 'Write project description, paste tables or formatted text, or click "Import .md file"...',
    taskDescPlaceholder: 'Write task details, paste formatted tables/bold text, or click "Import .md file"...',
    editDescriptionBtn: 'Edit Description',
    saveDescriptionBtn: 'Save Description',
    savingBtn: 'Saving...',
    cancelBtn: 'Cancel',
    descriptionSavedMsg: 'Project description saved',
    timeInfoHeading: 'Timeline Info',
    rootFolderLabel: 'Root Folder',
    startDateLabel: 'Start Date',
    dueDateLabel: 'Due Date',
    createdAtLabel: 'Created At',
    updatedAtLabel: 'Updated At',

    // Markdown Editor
    mdWrite: 'Write',
    mdSplit: 'Split',
    mdPreview: 'Preview',
    mdHint: 'Full Markdown supported: # Headings, **bold**, *italic*, - [ ] checklists, ```code```, tables... Paste any .md file directly.',
    mdEmptyPreview: 'Nothing to preview yet.',

    // Task Modal & Detail
    taskCreateTitle: 'Create New Task',
    taskEditTitle: 'Edit Task',
    taskModalDesc: 'Link a task to a project with milestones & resources, or keep it as a standalone personal task.',
    taskTitleLabel: 'Task Title',
    taskTitlePlaceholder: 'e.g. Design SQLite schema, Review Chapter 3...',
    taskDescLabel: 'Description',
    taskProjectLabel: 'Project',
    taskStandaloneOption: 'Standalone Personal Task',
    taskMilestoneLabel: 'Milestone',
    taskNoMilestoneOption: 'No milestone',
    taskMilestoneProjectOnly: 'Project tasks only',
    taskStatusLabel: 'Status',
    taskPriorityLabel: 'Priority',
    taskDueDateLabel: 'Due Date',
    taskCategoryLabel: 'Category',
    taskManageCategories: 'Manage Categories',
    taskNoCategoryOption: 'Uncategorized',
    taskAttachResourcesLabel: 'Attach Context Resources',
    taskNoProjectResources: 'This project has no resources yet. You can add resources and link them later.',
    taskCreateBtn: 'Create Task',
    taskSaveBtn: 'Save Changes',
    taskDetailTitle: 'Task Details',
    taskDetailNoDesc: 'No description provided for this task.',
    taskContextHeading: 'Linked Resources',
    taskAttachBtn: 'Attach Resource',
    taskCompletedAt: 'Completed at',
    noDueDate: 'None',

    // Daily Planning
    dailyPlanHeading: 'Daily Planning',
    dailyPlanSubtitle: 'Curate your daily priority quests — original task due dates are never altered.',
    dailyPlanTodayBtn: 'Today',
    dailyPlanProgressLabel: 'Daily Quests Progress for',
    dailyPlanItemsDone: 'completed',
    dailyPlanPriorityList: 'Priority List',
    dailyPlanSuggestions: 'Suggested Tasks',
    dailyPlanAddAllToday: 'Add Today & Overdue',

    // Settings
    settingsHeading: 'Settings',
    settingsSubtitle: 'Manage language, appearance, global shortcut, and SQLite backup/restore.',
    settingsLanguageTitle: 'Language',
    settingsLanguageDesc: 'Choose the display language for the entire app. Stored locally in SQLite.',
    settingsLanguageSaved: 'Language preference saved',
    settingsThemeTitle: 'Appearance',
    settingsThemeDesc: 'Theme preference is stored directly in your local database.',
    settingsThemeLight: 'Light',
    settingsThemeLightDesc: 'Warm cream parchment look for daytime focus',
    settingsThemeDark: 'Dark',
    settingsThemeDarkDesc: 'Deep forest palette for comfortable evening work',
    settingsThemeSystem: 'System',
    settingsThemeSystemDesc: 'Automatically match your Windows light/dark theme',
    settingsShortcutTitle: 'Global Shortcut',
    settingsDataDirTitle: 'Local Data Folder',
    settingsBackupTitle: 'Backup & Restore',
    settingsOpenFolder: 'Open Folder',
    settingsCopyPath: 'Copy Path',
    settingsExportBackup: 'Export Backup',
    settingsImportBackup: 'Restore from Backup',

    // Projects List
    projectsHeading: 'Projects',
    projectsSubtitle: 'Organize your projects along with their local root folders and resources.',
    calendarHeading: 'Calendar',
    tasksHeading: 'Tasks',
    resourcesHeading: 'Resources',
    viewList: 'List',
    viewKanban: 'Kanban',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.vi;

const RANK_LABELS_VI: Record<string, string> = {
  Novice: 'Tân binh',
  Apprentice: 'Học việc',
  Explorer: 'Thám hiểm',
  Adventurer: 'Nhà phiêu lưu',
  Pathfinder: 'Người dẫn đường',
  'Guild Master': 'Hội trưởng',
  Legend: 'Huyền thoại',
};

export function getRankLabel(rankTitle: string, lang: AppLanguage): string {
  if (lang === 'en') return rankTitle;
  return RANK_LABELS_VI[rankTitle] ?? rankTitle;
}

export function getProjectStatusLabel(status: ProjectStatus, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<ProjectStatus, string>> = {
    vi: {
      PLANNED: 'Dự kiến',
      IN_PROGRESS: 'Đang thực hiện',
      ON_HOLD: 'Tạm dừng',
      COMPLETED: 'Hoàn thành',
      ARCHIVED: 'Đã lưu trữ',
    },
    en: {
      PLANNED: 'Planned',
      IN_PROGRESS: 'In Progress',
      ON_HOLD: 'On Hold',
      COMPLETED: 'Completed',
      ARCHIVED: 'Archived',
    },
  };
  return map[lang][status];
}

export function getTaskStatusLabel(status: TaskStatus, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<TaskStatus, string>> = {
    vi: {
      TODO: 'Cần làm',
      IN_PROGRESS: 'Đang làm',
      BLOCKED: 'Bị chặn',
      DONE: 'Hoàn thành',
      CANCELLED: 'Đã hủy',
    },
    en: {
      TODO: 'To Do',
      IN_PROGRESS: 'In Progress',
      BLOCKED: 'Blocked',
      DONE: 'Done',
      CANCELLED: 'Cancelled',
    },
  };
  return map[lang][status];
}

export function getTaskPriorityLabel(priority: TaskPriority, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<TaskPriority, string>> = {
    vi: { LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp' },
    en: { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' },
  };
  return map[lang][priority];
}

export function getMilestoneStatusLabel(status: MilestoneStatus, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<MilestoneStatus, string>> = {
    vi: { PLANNED: 'Dự kiến', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Hoàn thành' },
    en: { PLANNED: 'Planned', IN_PROGRESS: 'In Progress', COMPLETED: 'Completed' },
  };
  return map[lang][status];
}

export function getTaskViewLabel(view: TaskView, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<TaskView, string>> = {
    vi: { ALL: 'Tất cả', TODAY: 'Hôm nay', UPCOMING: 'Sắp tới', OVERDUE: 'Quá hạn', COMPLETED: 'Hoàn thành' },
    en: { ALL: 'All', TODAY: 'Today', UPCOMING: 'Upcoming', OVERDUE: 'Overdue', COMPLETED: 'Completed' },
  };
  return map[lang][view];
}

export function getResourceTypeLabel(type: ResourceType, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<ResourceType, string>> = {
    vi: {
      FOLDER: 'Thư mục',
      FILE: 'Tệp tin',
      WORKSPACE: 'Không gian làm việc',
      GIT_LOCAL: 'Kho Git cục bộ',
      URL: 'Liên kết web',
    },
    en: {
      FOLDER: 'Folder',
      FILE: 'File',
      WORKSPACE: 'Workspace',
      GIT_LOCAL: 'Local Git',
      URL: 'Web URL',
    },
  };
  return map[lang][type];
}

export function getResourceAvailabilityLabel(
  availability: ResourceAvailability,
  lang: AppLanguage,
): string {
  const map: Record<AppLanguage, Record<ResourceAvailability, string>> = {
    vi: {
      AVAILABLE: 'Sẵn sàng',
      MISSING: 'Không tìm thấy',
      INACCESSIBLE: 'Không truy cập được',
      UNKNOWN: 'Chưa kiểm tra',
    },
    en: {
      AVAILABLE: 'Available',
      MISSING: 'Missing',
      INACCESSIBLE: 'Inaccessible',
      UNKNOWN: 'Unknown',
    },
  };
  return map[lang][availability];
}

interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'vi',
  setLanguage: () => undefined,
  t: (key) => TRANSLATIONS.vi[key],
});

export function LanguageProvider({
  language,
  onLanguageChange,
  children,
}: {
  language: AppLanguage;
  onLanguageChange: (next: AppLanguage) => void;
  children: ReactNode;
}) {
  const value: I18nContextValue = {
    language,
    setLanguage: onLanguageChange,
    t: (key) => TRANSLATIONS[language][key],
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
