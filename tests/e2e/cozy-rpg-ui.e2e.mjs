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
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-cozy-rpg-'));
  const dbPath = path.join(tmpRoot, 'cozy-rpg.sqlite');
  const userDataDir = path.join(tmpRoot, 'user-data');
  const sampleMdPath = path.join(tmpRoot, 'project-spec.md');
  fs.writeFileSync(
    sampleMdPath,
    [
      '# Tài liệu kiến trúc',
      '',
      'Nội dung **cực kỳ quan trọng** cho dự án.',
      '',
      '- [x] Hoàn thiện nhập tệp .md',
      '- [ ] Thêm âm thanh',
      '',
      '| Hạng mục | Trạng thái |',
      '| --- | --- |',
      '| Giao diện | Xong |',
    ].join('\n'),
    'utf-8',
  );
  const todayIso = formatLocalIso(new Date());

  const launchApp = () => {
    const env = {
      ...process.env,
      PROJECT_HUB_DB_PATH: dbPath,
      PROJECT_HUB_USER_DATA: userDataDir,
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
    await page.waitForLoadState('domcontentloaded');

    await page
      .getByRole('heading', { name: 'Tổng quan', exact: true })
      .waitFor({ timeout: 10000 });

    // 1. Verify Sidebar 2-group structure with pure Vietnamese labels
    const overviewGroup = page.getByTestId('sidebar-group-overview');
    const workspaceGroup = page.getByTestId('sidebar-group-workspace');
    await overviewGroup
      .getByRole('button', { name: 'Tổng quan', exact: true })
      .waitFor({ timeout: 5000 });
    await overviewGroup
      .getByRole('button', { name: 'Lịch', exact: true })
      .waitFor({ timeout: 5000 });

    await workspaceGroup
      .getByRole('button', { name: 'Kế hoạch ngày', exact: true })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: 'Dự án', exact: true })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: 'Công việc', exact: true })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: 'Tài nguyên', exact: true })
      .waitFor({ timeout: 5000 });

    // 2. Verify drag-to-resize Sidebar left/right
    const sidebar = page.getByTestId('app-sidebar');
    const handle = page.getByTestId('sidebar-resize-handle');
    await handle.dblclick();
    const handleBox = await handle.boundingBox();
    assert.ok(handleBox, 'Sidebar resize handle must be visible');

    await page.mouse.move(
      handleBox.x + handleBox.width / 2,
      handleBox.y + handleBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(340, handleBox.y + handleBox.height / 2, { steps: 6 });
    await page.mouse.up();

    const resizedBox = await sidebar.boundingBox();
    assert.ok(
      resizedBox && resizedBox.width >= 325 && resizedBox.width <= 360,
      `Expected resized sidebar around 340px, got ${resizedBox?.width}`,
    );

    // 3. Verify Cozy RPG Hero Banner, Skill Tree seeding, and Daily Quests XP
    await page
      .getByTestId('rpg-hero-banner')
      .getByText('Hành trình mỗi ngày')
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-level-card')
      .getByText(/Cấp 1 — Tân binh/i)
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-daily-xp')
      .getByText(/XP hôm nay: 0/i)
      .waitFor({ timeout: 5000 });

    await page.getByTestId('seed-rpg-skills-btn').click();
    await page
      .getByTestId('rpg-skill-tree')
      .getByText('Programming')
      .waitFor({ timeout: 5000 });

    // 4. Create Project -> verify NO "Thông tin" tab, NO icon on "Mô tả" tab, and import real .md file via dedicated button!
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    const projDialog = page.getByRole('dialog');
    await projDialog.getByLabel(/Tên dự án/i).fill('Cozy RPG Spec');
    await projDialog.getByTestId('import-md-file-input').setInputFiles(sampleMdPath);
    await projDialog.getByRole('button', { name: 'Tạo dự án' }).click();
    await projDialog.waitFor({ state: 'detached', timeout: 5000 });

    await page.getByRole('button', { name: /Cozy RPG Spec/i }).first().click();
    const descTab = page.getByTestId('project-tab-description');
    await descTab.waitFor({ timeout: 5000 });
    assert.equal(
      await descTab.locator('svg').count(),
      0,
      'Description tab should have no icon',
    );
    assert.equal(
      await page.getByTestId('project-tab-overview').count(),
      0,
      'Overview/Info tab should be removed',
    );

    const descPanel = page.getByTestId('project-description-panel');
    await descPanel
      .getByRole('heading', { name: 'Tài liệu kiến trúc' })
      .waitFor({ timeout: 5000 });
    await descPanel.locator('strong', { hasText: 'cực kỳ quan trọng' }).waitFor({ timeout: 5000 });
    await descPanel.locator('table').getByText('Giao diện').waitFor({ timeout: 5000 });

    // 5. Create Task -> paste rich HTML (Bold + Table) -> verify rich formatting preserved in Task Detail!
    await workspaceGroup
      .getByRole('button', { name: 'Công việc', exact: true })
      .click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByLabel(/Tiêu đề công việc/i)
      .fill('Ôn lại kiến thức lập trình');

    // Simulate pasting rich formatted HTML (bold + table) into WYSIWYG editor
    const editor = dialog.getByRole('textbox', { name: 'Mô tả' });
    await editor.click();
    await editor.evaluate((el) => {
      const dt = new DataTransfer();
      dt.setData(
        'text/html',
        '<p><strong>Mục tiêu trọng tâm</strong></p><table><thead><tr><th>Bước</th><th>Kết quả</th></tr></thead><tbody><tr><td>Ôn tập</td><td>Hoàn tất</td></tr></tbody></table>',
      );
      const evt = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(evt);
    });

    await dialog.getByLabel(/Danh mục/i).selectOption({ label: 'Programming' });
    await dialog.getByLabel(/Độ ưu tiên/i).selectOption('HIGH');
    await dialog.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await dialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Ôn lại kiến thức lập trình').waitFor({ timeout: 5000 });

    // Open Task Detail -> verify Bold & Table preserved intact
    await page.getByText('Ôn lại kiến thức lập trình').click();
    const detailDialog = page.getByRole('dialog');
    await detailDialog
      .locator('strong', { hasText: 'Mục tiêu trọng tâm' })
      .waitFor({ timeout: 5000 });
    await detailDialog.locator('table').getByText('Hoàn tất').waitFor({ timeout: 5000 });
    await detailDialog.getByRole('button', { name: 'Đóng hộp thoại' }).click();

    // Complete task on Dashboard -> Daily XP becomes 30
    await overviewGroup
      .getByRole('button', { name: 'Tổng quan', exact: true })
      .click();
    const questsSection = page.getByTestId('rpg-daily-quests');
    await questsSection.getByText('+30 XP').waitFor({ timeout: 5000 });
    await questsSection
      .getByRole('button', {
        name: /Hoàn thành nhanh Ôn lại kiến thức lập trình/i,
      })
      .click();

    await page
      .getByTestId('rpg-daily-xp')
      .getByText(/XP hôm nay: 30/i)
      .waitFor({ timeout: 5000 });

    // 6. Switch Language to English in Settings -> verify live switch + persistence across restart
    await sidebar.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByTestId('language-option-en').click();
    await overviewGroup
      .getByRole('button', { name: 'Dashboard', exact: true })
      .waitFor({ timeout: 5000 });

    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor({ timeout: 10000 });
    await page
      .getByTestId('rpg-hero-banner')
      .getByText('Life Adventure')
      .waitFor({ timeout: 5000 });

    // Verify sidebar width persisted cleanly in isolated userData
    const persistedBox = await page.getByTestId('app-sidebar').boundingBox();
    assert.ok(
      persistedBox && persistedBox.width >= 325 && persistedBox.width <= 360,
      `Expected persisted sidebar width around 340px after restart, got ${persistedBox?.width}`,
    );

    await app.close();
    app = null;
    console.log(
      'E2E COZY RPG + RICH PASTE + MD IMPORT + I18N PASSED',
    );
  } finally {
    if (app) {
      await app.close().catch(() => undefined);
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E COZY RPG + RICH PASTE + MD IMPORT + I18N FAILED:', err);
  process.exit(1);
});
