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
  const todayIso = formatLocalIso(new Date());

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
    await page.waitForLoadState('domcontentloaded');

    await page
      .getByRole('heading', { name: 'Tổng quan', exact: true })
      .waitFor({ timeout: 10000 });

    // 1. Verify Sidebar 2-group structure with pure Vietnamese labels (no English parentheses)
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

    // 4. Create a Project -> opens on FIRST tab ("Mô tả") -> paste Markdown and verify rendered headings/checklist
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    const projDialog = page.getByRole('dialog');
    await projDialog.getByLabel(/Tên dự án/i).fill('Cozy RPG Spec');
    await projDialog
      .getByLabel(/Mô tả dự án/i)
      .fill('# Tài liệu kiến trúc\n\n- [x] Hoàn thiện Markdown\n- [ ] Thêm âm thanh');
    await projDialog.getByRole('button', { name: 'Tạo dự án' }).click();
    await projDialog.waitFor({ state: 'detached', timeout: 5000 });

    await page.getByRole('button', { name: /Cozy RPG Spec/i }).first().click();
    const descPanel = page.getByTestId('project-description-panel');
    await descPanel
      .getByRole('heading', { name: 'Tài liệu kiến trúc' })
      .waitFor({ timeout: 5000 });
    await descPanel.getByText('Hoàn thiện Markdown').waitFor({ timeout: 5000 });

    // 5. Create a HIGH priority task with Markdown description -> verify formatted Markdown in Task Detail & +30 XP on Dashboard
    await workspaceGroup
      .getByRole('button', { name: 'Công việc', exact: true })
      .click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByLabel(/Tiêu đề công việc/i)
      .fill('Ôn lại kiến thức lập trình');
    await dialog
      .getByLabel('Mô tả', { exact: true })
      .fill('## Kế hoạch ôn tập\n\n```ts\nconst xp = 30;\n```');
    await dialog.getByLabel(/Danh mục/i).selectOption({ label: 'Programming' });
    await dialog.getByLabel(/Độ ưu tiên/i).selectOption('HIGH');
    await dialog.getByLabel(/Hạn hoàn thành/i).fill(todayIso);
    await dialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Ôn lại kiến thức lập trình').waitFor({ timeout: 5000 });

    // Open Task Detail to verify Markdown rendered properly
    await page.getByText('Ôn lại kiến thức lập trình').click();
    const detailDialog = page.getByRole('dialog');
    await detailDialog
      .getByRole('heading', { name: 'Kế hoạch ôn tập' })
      .waitFor({ timeout: 5000 });
    await detailDialog.getByText('const xp = 30;').waitFor({ timeout: 5000 });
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

    // 6. Switch Language to English in Settings -> verify live switch + persistence across restart -> switch back to Vietnamese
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

    // Verify sidebar width persisted too
    const persistedBox = await page.getByTestId('app-sidebar').boundingBox();
    assert.ok(
      persistedBox && persistedBox.width >= 325 && persistedBox.width <= 360,
      `Expected persisted sidebar width around 340px after restart, got ${persistedBox?.width}`,
    );

    // Reset sidebar width & language cleanly so user's default isn't polluted by E2E
    await page.getByTestId('sidebar-resize-handle').dblclick();
    await page.getByTestId('app-sidebar').getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByTestId('language-option-vi').click();
    await page.getByTestId('sidebar-group-overview').getByRole('button', { name: 'Tổng quan', exact: true }).waitFor({ timeout: 5000 });

    await app.close();
    app = null;
    console.log(
      'E2E COZY RPG + MARKDOWN + I18N PASSED: Resizable Sidebar + Markdown Project/Task + Language Persistence',
    );
  } finally {
    if (app) {
      await app.close().catch(() => undefined);
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E COZY RPG + MARKDOWN + I18N FAILED:', err);
  process.exit(1);
});
