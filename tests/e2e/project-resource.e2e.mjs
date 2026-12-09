import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';

async function run() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-'));
  const dbPath = path.join(tempRoot, 'e2e.sqlite');
  const projectDir = path.join(tempRoot, 'Dự án E2E 2026');
  const subFolder = path.join(projectDir, 'src-folder');
  const movedSubFolder = path.join(projectDir, 'src-folder-moved');
  fs.mkdirSync(subFolder, { recursive: true });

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

    // 1. Verify Electron Security Boundary (SEC-001)
    const securityCheck = await page.evaluate(() => ({
      hasApi: typeof window.api === 'object' && window.api !== null,
      hasProjectsApi: typeof window.api?.projects?.list === 'function',
      hasRequire: typeof window.require !== 'undefined',
      hasProcess: typeof window.process !== 'undefined',
    }));
    assert.equal(securityCheck.hasApi, true, 'window.api should be exposed');
    assert.equal(securityCheck.hasProjectsApi, true, 'window.api.projects.list should exist');
    assert.equal(securityCheck.hasRequire, false, 'Node require must not be exposed');
    assert.equal(securityCheck.hasProcess, false, 'Node process must not be exposed');

    // 2. Create Project via UI
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('E2E Finance App');
    await page.getByLabel(/Thư mục gốc/i).fill(projectDir);
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();

    await page.getByText('E2E Finance App').first().waitFor({ timeout: 5000 });

    // 3. Open Project Detail -> opens on Description tab first -> Open Root Folder -> switch to Resources tab
    await page.getByText('E2E Finance App').first().click();
    await page.getByTestId('project-description-panel').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Mở thư mục gốc' }).click();
    await page.getByText(/Đã mở thư mục gốc/i).waitFor({ timeout: 5000 });

    // 4. Add local Folder resource & URL resource
    await page.getByTestId('project-tab-resources').click();
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel(/Tên hiển thị/i).fill('Frontend Source');
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(subFolder);
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('Frontend Source').waitFor({ timeout: 5000 });
    await page
      .locator('[data-testid^="resource-item-"]')
      .getByText('Sẵn sàng')
      .first()
      .waitFor({ timeout: 5000 });

    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await page.getByLabel('Loại tài nguyên', { exact: true }).selectOption('URL');
    await page.getByLabel(/Tên hiển thị/i).fill('GitHub Repo');
    await page.getByLabel(/URL/i).fill('https://github.com/example/finance');
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).last().click();
    await page.getByText('GitHub Repo').waitFor({ timeout: 5000 });

    // 5. Close and relaunch Electron to verify persistence across restart
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByText('E2E Finance App').first().waitFor({ timeout: 5000 });
    await page.getByText('E2E Finance App').first().click();
    await page.getByTestId('project-tab-resources').click();
    await page.getByText('Frontend Source').waitFor({ timeout: 5000 });
    await page.getByText('GitHub Repo').waitFor({ timeout: 5000 });

    // 6. Move folder on disk -> check availability -> verify MISSING + Relink -> AVAILABLE
    fs.renameSync(subFolder, movedSubFolder);
    await page.getByRole('button', { name: 'Kiểm tra đường dẫn' }).click();
    await page
      .locator('[data-testid^="resource-item-"]')
      .getByText('Không tìm thấy')
      .waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Relink' }).click();
    await page.getByLabel(/Đường dẫn cục bộ/i).fill(movedSubFolder);
    await page.getByRole('button', { name: 'Cập nhật đường dẫn' }).click();
    await page.getByText(/Đã liên kết lại đường dẫn/i).waitFor({ timeout: 5000 });
    await page
      .locator('[data-testid^="resource-item-"]')
      .getByText('Không tìm thấy')
      .waitFor({ state: 'detached', timeout: 5000 });

    // 7. Delete Project via UI -> verify original disk folders STILL EXIST (DATA-001)
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();
    await page.getByRole('button', { name: 'Xóa dự án' }).click();
    await page.getByText('Chưa có dự án nào phù hợp').waitFor({ timeout: 5000 });

    assert.equal(fs.existsSync(projectDir), true, 'Original project folder must remain on disk');
    assert.equal(fs.existsSync(movedSubFolder), true, 'Original resource folder must remain on disk');
    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);

    console.log('E2E PASSED: Project + Resource + Restart + Missing/Relink + Non-destructive Delete + Security Boundary');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
