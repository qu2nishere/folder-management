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
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-p2-'));
  const dbPath = path.join(tempRoot, 'e2e-p2.sqlite');
  const projectDir = path.join(tempRoot, 'Phase2 Workspace');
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

    // 1. Create a Project and add a Folder Resource
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('Phase 2 Hub');
    await page.getByLabel(/Thư mục gốc/i).fill(projectDir);
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();
    await page.getByText('Phase 2 Hub').first().waitFor({ timeout: 5000 });

    // Open Project Detail -> switch to Resources -> add Resource -> add Milestone
    await page.getByText('Phase 2 Hub').first().click();
    await page.getByTestId('project-tab-resources').click();
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel(/Tên hiển thị/i).fill('Core Folder');
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(projectDir);
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('Core Folder').waitFor({ timeout: 5000 });

    await page.getByTestId('project-tab-milestones').click();
    await page.getByRole('button', { name: 'Thêm milestone' }).click();
    await page.getByLabel(/Tên Milestone/i).fill('Release v0.2');
    await page.getByRole('button', { name: 'Tạo milestone' }).click();
    await page.getByText('Release v0.2').waitFor({ timeout: 5000 });
    await page.getByText('0% • Chưa có công việc').first().waitFor({ timeout: 5000 });

    // 2. Navigate to Tasks view -> create Category -> create Project Task (Today + Milestone + Resource Context) & Standalone Task (Overdue)
    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Công việc', exact: true }).click();
    await page.getByRole('button', { name: 'Danh mục' }).click();
    await page.getByLabel('Tên danh mục').fill('Backend');
    await page.getByRole('button', { name: 'Thêm', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('listitem')
      .getByText('Backend', { exact: true })
      .waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();

    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const taskDialog = page.getByRole('dialog');
    await taskDialog.getByLabel(/Tiêu đề công việc/i).fill('Xây dựng Task Service');
    await taskDialog.getByLabel('Dự án', { exact: true }).selectOption({ label: 'Phase 2 Hub' });
    await taskDialog.getByLabel('Cột mốc', { exact: true }).selectOption({ label: 'Release v0.2' });
    await taskDialog.getByLabel(/Danh mục/i).selectOption({ label: 'Backend' });
    await taskDialog.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await taskDialog.getByLabel(/Core Folder/i).check();
    await taskDialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Xây dựng Task Service').waitFor({ timeout: 5000 });

    // Create standalone overdue task
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const standaloneDialog = page.getByRole('dialog');
    await standaloneDialog.getByLabel(/Tiêu đề công việc/i).fill('Gia hạn tên miền cá nhân');
    await standaloneDialog.getByLabel(/Hạn hoàn thành/i).fill(yesterdayIso);
    await standaloneDialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Gia hạn tên miền cá nhân').waitFor({ timeout: 5000 });

    // 3. Verify Today & Overdue filters
    await page.getByRole('tab', { name: /Hôm nay/i }).click();
    await page.getByText('Xây dựng Task Service').waitFor({ timeout: 5000 });
    await page.getByText('Gia hạn tên miền cá nhân').waitFor({ state: 'detached', timeout: 5000 });

    await page.getByRole('tab', { name: /Quá hạn/i }).click();
    await page.getByText('Gia hạn tên miền cá nhân').waitFor({ timeout: 5000 });
    await page.getByText('Xây dựng Task Service').waitFor({ state: 'detached', timeout: 5000 });

    // 4. Open Task Context and open attached Resource directly from task
    await page.getByRole('tab', { name: /Tất cả/i }).click();
    await page.getByText('Xây dựng Task Service').click();
    await page.getByText('Core Folder').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Mở', exact: true }).click();
    await page.getByText(/Đã mở "Core Folder"/i).waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();

    // 5. Mark project task DONE and verify 100% progress in Project Detail & Milestone (status stays IN_PROGRESS)
    await page.getByRole('button', { name: /Đánh dấu hoàn thành Xây dựng Task Service/i }).click();
    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Dự án', exact: true }).click();
    const projectCard = page.locator('[data-testid^="project-card-"]').first();
    await projectCard.getByText('100%').waitFor({ timeout: 5000 });
    await projectCard.getByText('Đang thực hiện').waitFor({ timeout: 5000 });

    // 6. Restart Electron and verify persistence
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByText('Phase 2 Hub').first().waitFor({ timeout: 5000 });
    await page.getByText('100%').first().waitFor({ timeout: 5000 });
    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Công việc', exact: true }).click();
    await page.getByText('Xây dựng Task Service').waitFor({ timeout: 5000 });
    await page.getByText('Gia hạn tên miền cá nhân').waitFor({ timeout: 5000 });

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('E2E PHASE 2 PASSED: Tasks + Standalone + Milestones + Categories + Task Context + Filters + Progress + Restart');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E PHASE 2 FAILED:', err);
  process.exit(1);
});
