import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';

function formatLocalIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function run() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-p3-'));
  const dbPath = path.join(tempRoot, 'e2e-p3.sqlite');
  const projectDir = path.join(tempRoot, 'Phase3 Workspace');
  fs.mkdirSync(projectDir, { recursive: true });

  const now = new Date();
  const todayIso = formatLocalIso(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayIso = formatLocalIso(yesterday);

  const launchApp = () => {
    const env = {
      ...process.env,
      PROJECT_HUB_DB_PATH: dbPath,
      PROJECT_HUB_E2E_MOCK_OS: '1',
    };
    delete env.ELECTRON_RUN_AS_NODE;
    return electron.launch({
      args: ['.'],
      cwd: process.cwd(),
      env,
    });
  };

  let app = await launchApp();

  try {
    let page = await app.firstWindow();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    await page.waitForLoadState('domcontentloaded');

    // 1. Starts on Dashboard by default
    await page.getByRole('heading', { name: 'Tổng quan', exact: true }).waitFor({ timeout: 10000 });

    // Create Project from Topbar
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('Phase 3 Suite');
    await page.getByLabel(/Thư mục gốc/i).fill(projectDir);
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();
    await page.getByText('Phase 3 Suite').first().waitFor({ timeout: 5000 });

    // 2. Open Project Detail -> Add pinned Resource, Milestone, and Project Note
    await page.getByText('Phase 3 Suite').first().click();
    await page.getByTestId('project-tab-resources').click();

    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel(/Tên hiển thị/i).fill('Pinned Workspace');
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(projectDir);
    await page.getByLabel(/Ghim tài nguyên/i).check();
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('Pinned Workspace').waitFor({ timeout: 5000 });

    await page.getByTestId('project-tab-milestones').click();
    await page.getByRole('button', { name: 'Thêm milestone' }).click();
    await page.getByLabel(/Tên Milestone/i).fill('Phase 3 Milestone');
    await page.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await page.getByRole('button', { name: 'Tạo milestone' }).click();
    await page.getByText('Phase 3 Milestone').waitFor({ timeout: 5000 });

    await page.getByTestId('project-tab-notes').click();
    await page.getByRole('button', { name: 'Thêm ghi chú' }).click();
    await page.getByLabel(/Tiêu đề ghi chú/i).fill('Meeting Notes');
    await page.getByLabel(/Nội dung/i).fill('Đồng bộ Dashboard và Calendar');
    await page.getByRole('button', { name: 'Tạo ghi chú' }).click();
    await page.getByText('Meeting Notes').waitFor({ timeout: 5000 });

    // 3. Create Today Task and Overdue Task
    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Công việc', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const d1 = page.getByRole('dialog');
    await d1.getByLabel(/Tiêu đề công việc/i).fill('Task Hôm Nay');
    await d1.getByLabel('Dự án', { exact: true }).selectOption({ label: 'Phase 3 Suite' });
    await d1.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await d1.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Task Hôm Nay').waitFor({ timeout: 5000 });

    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const d2 = page.getByRole('dialog');
    await d2.getByLabel(/Tiêu đề công việc/i).fill('Task Quá Hạn');
    await d2.getByLabel(/Hạn hoàn thành/i).fill(yesterdayIso);
    await d2.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Task Quá Hạn').waitFor({ timeout: 5000 });

    // 4. Open Calendar -> Create Personal Schedule -> verify all 3 event types appear on today's cell
    await page.getByTestId('sidebar-group-overview').getByRole('button', { name: 'Lịch', exact: true }).click();
    await page.getByRole('button', { name: /Thêm lịch/i }).first().click();
    const schDialog = page.getByRole('dialog');
    await schDialog.getByLabel(/Tiêu đề sự kiện/i).fill('Daily Standup');
    await schDialog.getByLabel('Ngày', { exact: true }).fill(todayIso);
    await schDialog.getByLabel('Bắt đầu', { exact: true }).fill('09:00');
    await schDialog.getByLabel('Kết thúc', { exact: true }).fill('10:00');
    await schDialog.getByRole('button', { name: 'Tạo sự kiện' }).click();

    const todayCell = page.getByTestId(`calendar-day-${todayIso}`);
    await todayCell.getByText('Daily Standup').waitFor({ timeout: 5000 });
    await todayCell.getByText('Phase 3 Milestone').waitFor({ timeout: 5000 });
    await todayCell.getByText('Task Hôm Nay').waitFor({ timeout: 5000 });

    // 5. Return to Dashboard -> verify KPI counts, Quick Access open, quick-complete task, and KPI click navigation
    await page.getByTestId('sidebar-group-overview').getByRole('button', { name: 'Tổng quan', exact: true }).click();
    await page.getByTestId('kpi-active-projects').getByText('1').waitFor({ timeout: 5000 });
    await page.getByTestId('kpi-today-tasks').getByText('1').waitFor({ timeout: 5000 });
    await page.getByTestId('kpi-overdue-tasks').getByText('1').waitFor({ timeout: 5000 });
    await page.getByTestId('kpi-completed-tasks').getByText('0').waitFor({ timeout: 5000 });

    // Open Quick Access pinned resource from Dashboard
    await page.getByRole('button', { name: /Pinned Workspace/i }).click();
    await page.getByText(/Đã mở "Pinned Workspace"/i).waitFor({ timeout: 5000 });

    // Complete Today task directly from Dashboard -> KPI updates immediately (today: 0, completed: 1)
    await page.getByRole('button', { name: /Hoàn thành nhanh Task Hôm Nay/i }).click();
    await page.getByTestId('kpi-today-tasks').getByText('0').waitFor({ timeout: 5000 });
    await page.getByTestId('kpi-completed-tasks').getByText('1').waitFor({ timeout: 5000 });

    // Click Overdue KPI card -> jumps straight to Tasks filtered by OVERDUE
    await page.getByTestId('kpi-overdue-tasks').click();
    await page.getByText('Task Quá Hạn').waitFor({ timeout: 5000 });
    await page.getByText('Task Hôm Nay').waitFor({ state: 'detached', timeout: 5000 });

    // 6. Restart Electron and verify persistence of Notes, Schedule, and Dashboard KPI
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByTestId('kpi-completed-tasks').getByText('1').waitFor({ timeout: 5000 });
    await page.getByText('Daily Standup').waitFor({ timeout: 5000 });
    await page.getByText('Phase 3 Suite').first().click();
    await page.getByRole('button', { name: /Ghi chú \(1\)/i }).click();
    await page.getByText('Meeting Notes').waitFor({ timeout: 5000 });

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('E2E PHASE 3 PASSED: Dashboard + Calendar (3 sources) + Schedules + Notes + Filtered Navigation + Restart');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E PHASE 3 FAILED:', err);
  process.exit(1);
});
