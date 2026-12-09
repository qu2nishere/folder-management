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
      .getByRole('heading', { name: 'Tổng quan (Dashboard)' })
      .waitFor({ timeout: 10000 });

    // 1. Verify Sidebar 2-group structure
    const overviewGroup = page.getByTestId('sidebar-group-overview');
    const workspaceGroup = page.getByTestId('sidebar-group-workspace');
    await overviewGroup
      .getByRole('button', { name: /Tổng quan \(Dashboard\)/i })
      .waitFor({ timeout: 5000 });
    await overviewGroup
      .getByRole('button', { name: /Lịch \(Calendar\)/i })
      .waitFor({ timeout: 5000 });

    await workspaceGroup
      .getByRole('button', { name: /Kế hoạch ngày \(Daily Plan\)/i })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: /Dự án \(Projects\)/i })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: /Công việc \(Tasks\)/i })
      .waitFor({ timeout: 5000 });
    await workspaceGroup
      .getByRole('button', { name: /Tài nguyên \(Resources\)/i })
      .waitFor({ timeout: 5000 });

    // 2. Verify drag-to-resize Sidebar left/right (first reset to default via double click)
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
      .getByText('Life Adventure')
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-level-card')
      .getByText(/Level 1 — Novice/i)
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-daily-xp')
      .getByText(/Daily XP earned: 0/i)
      .waitFor({ timeout: 5000 });

    // Seed starter 5 RPG skills
    await page.getByTestId('seed-rpg-skills-btn').click();
    await page
      .getByTestId('rpg-skill-tree')
      .getByText('Programming')
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-skill-tree')
      .getByText('Japanese')
      .waitFor({ timeout: 5000 });

    // Create a HIGH priority task for today in Programming category
    await workspaceGroup
      .getByRole('button', { name: /Công việc \(Tasks\)/i })
      .click();
    await page.getByRole('button', { name: 'Thêm công việc' }).click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByLabel(/Tiêu đề công việc/i)
      .fill('Ôn lại kiến thức lập trình');
    await dialog.getByLabel(/Danh mục/i).selectOption({ label: 'Programming' });
    await dialog.getByLabel(/Độ ưu tiên/i).selectOption('HIGH');
    await dialog.getByLabel(/Deadline/i).fill(todayIso);
    await dialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await page.getByText('Ôn lại kiến thức lập trình').waitFor({ timeout: 5000 });

    // Return to Dashboard -> see +30 XP quest -> complete it -> Daily XP becomes 30
    await overviewGroup
      .getByRole('button', { name: /Tổng quan \(Dashboard\)/i })
      .click();
    const questsSection = page.getByTestId('rpg-daily-quests');
    await questsSection
      .getByText('Ôn lại kiến thức lập trình')
      .waitFor({ timeout: 5000 });
    await questsSection.getByText('+30 XP').waitFor({ timeout: 5000 });
    await questsSection
      .getByRole('button', {
        name: /Hoàn thành nhanh Ôn lại kiến thức lập trình/i,
      })
      .click();

    await page
      .getByTestId('rpg-daily-xp')
      .getByText(/Daily XP earned: 30/i)
      .waitFor({ timeout: 5000 });
    await page
      .getByTestId('rpg-skill-tree')
      .getByText(/30 XP/i)
      .waitFor({ timeout: 5000 });

    // 4. Restart and verify sidebar width persisted, then reset to default
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Tổng quan (Dashboard)' })
      .waitFor({ timeout: 10000 });
    const persistedBox = await page.getByTestId('app-sidebar').boundingBox();
    assert.ok(
      persistedBox && persistedBox.width >= 325 && persistedBox.width <= 360,
      `Expected persisted sidebar width around 340px after restart, got ${persistedBox?.width}`,
    );

    // Reset sidebar width cleanly so user's default isn't polluted by E2E
    await page.getByTestId('sidebar-resize-handle').dblclick();

    await app.close();
    app = null;
    console.log(
      'E2E COZY RPG UI PASSED: 2-Group Resizable Sidebar + Life Adventure Theme + Skill Tree + Daily Quest XP + Restart',
    );
  } finally {
    if (app) {
      await app.close().catch(() => undefined);
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E COZY RPG UI FAILED:', err);
  process.exit(1);
});
