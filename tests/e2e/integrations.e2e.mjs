import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-p6-'));
  const dbPath = path.join(tempRoot, 'e2e-p6.sqlite');
  const repoDirA = path.join(tempRoot, 'RepoOriginA');
  const docsDirA = path.join(repoDirA, 'docs');
  fs.mkdirSync(docsDirA, { recursive: true });
  execFileSync('git', ['init'], { cwd: repoDirA, windowsHide: true });
  fs.writeFileSync(path.join(repoDirA, 'README.md'), '# dirty repo', 'utf-8');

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

    // 1. Create Project pointing to real Git repo -> verify Git read-only badge appears
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('Phase 6 Repo');
    await page.getByLabel(/Thư mục gốc/i).fill(repoDirA);
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();
    await page.getByText('Phase 6 Repo').first().waitFor({ timeout: 5000 });

    await page.getByText('Phase 6 Repo').first().click();
    await page
      .getByTestId('git-status-badge')
      .getByText(/Dirty \(1\)/i)
      .waitFor({ timeout: 8000 });

    // 2. Add subfolder resource using Relative Path -> move whole project folder -> update Root -> still AVAILABLE!
    await page.getByTestId('project-tab-resources').click();
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    const resDialog = page.getByRole('dialog');
    await resDialog.getByLabel(/Tên hiển thị/i).fill('Project Docs');
    await resDialog.getByLabel(/Đường dẫn cục bộ/i).fill(docsDirA);
    await resDialog.getByLabel(/Lưu dạng đường dẫn tương đối/i).check();
    await resDialog.getByRole('button', { name: 'Thêm tài nguyên' }).click();

    await page.getByText('Project Docs').waitFor({ timeout: 5000 });
    await page.getByText('./docs').waitFor({ timeout: 5000 });

    const repoDirB = path.join(tempRoot, 'RepoMovedB');
    fs.renameSync(repoDirA, repoDirB);

    await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
    const editProjDialog = page.getByRole('dialog');
    await editProjDialog.getByLabel(/Thư mục gốc/i).fill(repoDirB);
    await editProjDialog.getByRole('button', { name: 'Lưu thay đổi' }).click();

    await page.getByRole('button', { name: 'Kiểm tra đường dẫn' }).click();
    await page
      .locator('[data-testid^="resource-item-"]')
      .getByText('Sẵn sàng')
      .waitFor({ timeout: 5000 });

    // 3. Create Today & Overdue tasks -> test Daily Planning (add, reorder, note, complete, preserve original due date)
    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Công việc', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    let td = page.getByRole('dialog');
    await td.getByLabel(/Tiêu đề công việc/i).fill('Overdue Task P6');
    await td.getByLabel(/Hạn hoàn thành/i).fill(yesterdayIso);
    await td.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Overdue Task P6').waitFor({ timeout: 5000 });

    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    td = page.getByRole('dialog');
    await td.getByLabel(/Tiêu đề công việc/i).fill('Today Task P6');
    await td.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await td.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Today Task P6').waitFor({ timeout: 5000 });

    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Kế hoạch ngày', exact: true }).click();
    await page.getByRole('button', { name: /Thêm hôm nay & quá hạn/i }).click();
    const planList = page.getByTestId('daily-plan-list');
    await planList.getByText('Overdue Task P6').waitFor({ timeout: 5000 });
    await planList.getByText('Today Task P6').waitFor({ timeout: 5000 });

    // Add note & mark Today Task P6 done
    const noteInput = page.getByLabel('Ghi chú kế hoạch cho Today Task P6');
    await noteInput.fill('Làm trước 16h');
    await noteInput.press('Enter');
    await page.getByRole('button', { name: 'Đổi trạng thái hoàn thành Today Task P6' }).click();
    await page.getByText('1/2 mục hoàn thành').waitFor({ timeout: 5000 });

    // 4. Restart Electron -> confirm Daily Plan & note persisted and original overdue deadline untouched!
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByTestId('sidebar-group-workspace').getByRole('button', { name: 'Kế hoạch ngày', exact: true }).click();
    await page.getByText('1/2 mục hoàn thành').waitFor({ timeout: 5000 });
    const persistedNote = await page
      .getByLabel('Ghi chú kế hoạch cho Today Task P6')
      .inputValue();
    assert.equal(persistedNote, 'Làm trước 16h');
    await page.getByText(`Quá hạn (${yesterdayIso})`).waitFor({ timeout: 5000 });

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('E2E PHASE 6 PASSED: Git Read-Only + Relative Path Move + Daily Planning + Restart');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E PHASE 6 FAILED:', err);
  process.exit(1);
});
