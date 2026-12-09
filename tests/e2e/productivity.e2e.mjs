import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';

async function run() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-p5-'));
  const dbPath = path.join(tempRoot, 'e2e-p5.sqlite');
  const validDir = path.join(tempRoot, 'Workspace Valid Dir');
  const missingDir = path.join(tempRoot, 'Workspace Broken Dir');
  fs.mkdirSync(validDir, { recursive: true });
  fs.mkdirSync(missingDir, { recursive: true });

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

    // 1. Create Project + 2 Resources + 1 Task
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('Productivity Alpha');
    await page.getByLabel(/Thư mục gốc/i).fill(validDir);
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();
    await page.getByText('Productivity Alpha').first().waitFor({ timeout: 5000 });

    await page.getByText('Productivity Alpha').first().click();
    await page.getByTestId('project-tab-resources').click();

    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel(/Tên hiển thị/i).fill('Active Source Folder');
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(validDir);
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('Active Source Folder').waitFor({ timeout: 5000 });

    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel(/Tên hiển thị/i).fill('Temp Folder');
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(missingDir);
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('Temp Folder').waitFor({ timeout: 5000 });

    // Create Task inside Project
    await page.getByTestId('project-tab-tasks').click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const tDialog = page.getByRole('dialog');
    await tDialog.getByLabel(/Tiêu đề công việc/i).fill('Kanban Card Task');
    await tDialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Kanban Card Task').waitFor({ timeout: 5000 });

    // 2. Switch to Kanban Board -> move card from TODO to DONE -> verify column & progress 100%
    await page.getByRole('button', { name: 'Xem dạng bảng Kanban' }).click();
    await page.getByTestId('task-kanban-board').waitFor({ timeout: 5000 });
    await page
      .getByTestId('kanban-col-TODO')
      .getByText('Kanban Card Task')
      .waitFor({ timeout: 5000 });

    await page.getByLabel('Chuyển trạng thái Kanban Card Task').selectOption('DONE');
    await page
      .getByTestId('kanban-col-DONE')
      .getByText('Kanban Card Task')
      .waitFor({ timeout: 5000 });
    await page.getByText('100%').first().waitFor({ timeout: 5000 });

    // 3. Test Workspace Launcher fault-tolerance (remove Temp Folder so 1 fails while others succeed)
    fs.rmSync(missingDir, { recursive: true, force: true });
    await page.getByRole('button', { name: 'Mở không gian làm việc' }).click();
    const wsDialog = page.getByRole('dialog');
    await wsDialog.getByRole('button', { name: 'Chọn tất cả' }).click();
    await wsDialog.getByRole('button', { name: /Mở \d+ mục đã chọn/i }).click();
    await wsDialog
      .getByTestId('workspace-batch-result')
      .getByText(/Đã mở thành công 2\/3 mục \(1 mục lỗi\)/i)
      .waitFor({ timeout: 5000 });
    await wsDialog.getByRole('button', { name: 'Đóng', exact: true }).click();

    // 4. Test Quick Access Command Palette via Ctrl+K -> search resource -> Enter opens it
    await page.keyboard.press('Control+k');
    const palette = page.getByTestId('quick-access-palette');
    await palette.waitFor({ timeout: 5000 });
    await palette.getByLabel('Tìm kiếm Quick Access').fill('Active Source');
    await palette.getByText('Active Source Folder').waitFor({ timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.getByText(/Đã mở nhanh "Active Source Folder"/i).waitFor({ timeout: 5000 });

    // 5. Configure Global Shortcut in Settings and verify persistence after restart
    await page.getByTestId('app-sidebar').getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByTestId('shortcut-status-badge').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Ctrl+Alt+K' }).click();
    await page.getByText(/Đã kích hoạt phím tắt toàn cục Ctrl\+Alt\+K/i).waitFor({ timeout: 5000 });

    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByTestId('app-sidebar').getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByTestId('settings-db-path').waitFor({ timeout: 5000 });
    const savedValue = await page.getByLabel('Tổ hợp phím tắt toàn cục').inputValue();
    assert.equal(savedValue, 'CommandOrControl+Alt+K');

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('E2E PHASE 5 PASSED: Kanban + Quick Access (Ctrl+K) + Workspace Launcher (Fault-tolerant) + Global Shortcut');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E PHASE 5 FAILED:', err);
  process.exit(1);
});
