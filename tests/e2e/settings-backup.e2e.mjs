import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';

async function run() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-e2e-p4-'));
  const dbPath = path.join(tempRoot, 'e2e-p4.sqlite');
  const backupPath = path.join(tempRoot, 'exported-e2e.sqlite');
  const corruptPath = path.join(tempRoot, 'corrupt.sqlite');
  fs.writeFileSync(corruptPath, 'corrupt payload', 'utf-8');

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

    // 1. Create a project and switch to Settings -> set Dark Theme
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    await page.getByLabel(/Tên dự án/i).fill('Backup Target Project');
    await page.getByRole('button', { name: 'Tạo dự án' }).last().click();
    await page.getByText('Backup Target Project').first().waitFor({ timeout: 5000 });

    await page.getByTestId('app-sidebar').getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByTestId('settings-db-path').waitFor({ timeout: 5000 });
    await page.getByTestId('theme-option-dark').click();

    const isDarkNow = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    assert.equal(isDarkNow, true, 'Dark class should be applied to documentElement');

    // 2. Export backup via typed preload API (with explicit path to avoid OS native file dialog)
    const exportRes = await page.evaluate(
      (dest) => window.api.backup.export({ destinationPath: dest }),
      backupPath,
    );
    assert.equal(exportRes.ok, true, 'Backup export should succeed');
    assert.equal(fs.existsSync(backupPath), true, 'Backup file should exist on disk');

    // 3. Delete the project, verify corrupt restore fails safely, then restore valid backup
    const listBeforeDelete = await page.evaluate(() => window.api.projects.list());
    assert.equal(listBeforeDelete.ok, true);
    const projectId = listBeforeDelete.data[0].id;
    await page.evaluate((id) => window.api.projects.delete(id), projectId);

    const corruptRes = await page.evaluate(
      (src) => window.api.backup.import({ sourcePath: src }),
      corruptPath,
    );
    assert.equal(corruptRes.ok, false, 'Corrupt backup must be rejected');
    assert.equal(corruptRes.error.code, 'VALIDATION_ERROR');

    const restoreRes = await page.evaluate(
      (src) => window.api.backup.import({ sourcePath: src }),
      backupPath,
    );
    assert.equal(restoreRes.ok, true, 'Valid backup restore should succeed');

    // 4. Restart Electron -> confirm Dark theme AND restored Project persisted!
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.getByText('Backup Target Project').first().waitFor({ timeout: 5000 });
    await page.waitForFunction(() =>
      document.documentElement.classList.contains('dark'),
    );

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('E2E PHASE 4 PASSED: Settings Theme Persistence + Backup Export + Corrupt Rejection + Safe Restore + Restart');
  } finally {
    await app.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E PHASE 4 FAILED:', err);
  process.exit(1);
});
