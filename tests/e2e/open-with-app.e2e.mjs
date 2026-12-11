import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';

async function run() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-openwith-'));
  const dbPath = path.join(tmpRoot, 'openwith.sqlite');
  const userDataDir = path.join(tmpRoot, 'user-data');
  const projectDir = path.join(tmpRoot, 'my-sample-project');
  const emptyResProjectDir = path.join(tmpRoot, 'hydra-game-project');
  const readmePath = path.join(projectDir, 'README.md');
  const fakeAppExe = path.join(tmpRoot, 'SuperEditor.exe');

  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(emptyResProjectDir, { recursive: true });
  fs.writeFileSync(readmePath, '# Sample Project', 'utf-8');
  fs.writeFileSync(fakeAppExe, 'mock-exe', 'utf-8');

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

    // 1. Create a project with rootPath & attach a local file resource
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    const projDialog = page.getByRole('dialog');
    await projDialog.getByLabel(/Tên dự án/i).fill('OpenWith Demo');
    await projDialog.locator('#project-root-path').fill(projectDir);
    await projDialog.getByRole('button', { name: 'Tạo dự án' }).click();
    await projDialog.waitFor({ state: 'detached', timeout: 5000 });

    // Open project detail
    await page.getByRole('button', { name: /OpenWith Demo/i }).first().click();
    await page.getByTestId('open-with-app-btn').waitFor({ timeout: 5000 });

    // Attach README.md resource
    await page.getByTestId('project-tab-resources').click();
    await page.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    const resDialog = page.getByRole('dialog');
    await resDialog.locator('#resource-type').selectOption('FILE');
    await resDialog.locator('#resource-name').fill('Project README');
    await resDialog.locator('#resource-target').fill(readmePath);
    await resDialog.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await resDialog.waitFor({ state: 'detached', timeout: 5000 });
    await page.getByText('Project README').waitFor({ timeout: 5000 });

    // 2. Open "Mở bằng ứng dụng" modal from Project Header, add custom .exe app, and open root folder
    await page.getByTestId('open-with-app-btn').click();
    const modal = page.getByTestId('open-with-app-modal');
    await modal.waitFor({ timeout: 5000 });

    await modal.getByTestId('toggle-add-custom-app-btn').click();
    await modal.getByLabel(/Tên ứng dụng/i).fill('Super Editor');
    await modal.getByLabel(/Đường dẫn file \.exe/i).fill(fakeAppExe);
    await modal.getByTestId('save-custom-app-btn').click();

    await modal.getByText('Super Editor').waitFor({ timeout: 5000 });
    await modal.getByRole('button', { name: /Super Editor/i }).first().click();

    await page
      .getByText(/Đã mở "OpenWith Demo" bằng Super Editor/i)
      .waitFor({ timeout: 5000 });

    // 2b. Verify 1-click quick button ("Mở bằng <logo>") launches the remembered app directly
    await page.getByTestId('open-with-quick-btn').click();
    await page
      .getByText(/Đã mở "OpenWith Demo" bằng Super Editor/i)
      .waitFor({ timeout: 5000 });

    // 3. Open the specific README file directly from the resource row's "Mở bằng app" button
    await page.getByRole('button', { name: /Mở Project README bằng ứng dụng/i }).click();
    const modal2 = page.getByTestId('open-with-app-modal');
    await modal2.waitFor({ timeout: 5000 });
    await modal2.getByText(readmePath).waitFor({ timeout: 5000 });
    await modal2.getByRole('button', { name: /Super Editor/i }).first().click();

    await page
      .getByText(/Đã mở "Project README" bằng Super Editor/i)
      .waitFor({ timeout: 5000 });

    // 4. Restart Electron -> confirm custom app persisted in SQLite
    await app.close();
    app = await launchApp();
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Tổng quan', exact: true })
      .waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /OpenWith Demo/i }).first().click();
    await page.getByTestId('open-with-app-btn').click();
    await page
      .getByTestId('open-with-app-modal')
      .getByText('Super Editor')
      .waitFor({ timeout: 5000 });
    await page.getByRole('dialog').getByRole('button', { name: 'Đóng hộp thoại' }).click();

    // 5. TaskDetailModal: project with 0 resources exposes default root folder as attachable resource,
    // supports "Mở bằng <logo>" right on attached task resources, and has inline Edit + Delete icon buttons.
    await page.getByRole('button', { name: /^Dự án/i }).first().click();
    await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
    const emptyProjDialog = page.getByRole('dialog');
    await emptyProjDialog.getByLabel(/Tên dự án/i).fill('Ash and Abyss');
    await emptyProjDialog.locator('#project-root-path').fill(emptyResProjectDir);
    await emptyProjDialog.getByRole('button', { name: 'Tạo dự án' }).click();
    await emptyProjDialog.waitFor({ state: 'detached', timeout: 5000 });

    await page.getByRole('button', { name: /Ash and Abyss/i }).first().click();
    await page.getByTestId('project-tab-tasks').click();
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    const taskDialog = page.getByRole('dialog');
    await taskDialog.getByLabel(/Tiêu đề công việc/i).fill('Thiết kế lại bộ chiêu con Hydra');
    await taskDialog.getByRole('button', { name: 'Tạo công việc' }).click();
    await taskDialog.waitFor({ state: 'detached', timeout: 5000 });

    await page.getByText('Thiết kế lại bộ chiêu con Hydra').first().click();
    const detailDialog = page.getByRole('dialog');
    await detailDialog.getByTestId('task-detail-edit-btn').waitFor({ timeout: 5000 });
    await detailDialog.getByTestId('task-detail-delete-btn').waitFor({ timeout: 5000 });

    // Select default root folder from the attach dropdown and attach it
    const attachSelect = detailDialog.getByLabel('Chọn tài nguyên để gắn vào công việc');
    await attachSelect.selectOption('__PROJECT_ROOT__');
    await detailDialog.getByTestId('task-detail-attach-resource-btn').click();
    await detailDialog.getByText('Thư mục gốc (Ash and Abyss)').waitFor({ timeout: 5000 });

    // Launch the attached root folder with Super Editor right from TaskDetailModal
    await detailDialog.locator('[data-testid^="task-resource-open-with-menu-"]').first().click();
    const taskOpenWithModal = page.getByTestId('open-with-app-modal');
    await taskOpenWithModal.waitFor({ timeout: 5000 });
    await taskOpenWithModal.getByRole('button', { name: /Super Editor/i }).first().click();
    await page
      .getByText(/Đã mở "Thư mục gốc \(Ash and Abyss\)" bằng Super Editor/i)
      .waitFor({ timeout: 5000 });

    // Test 1-click quick launch on the task resource row
    await detailDialog.locator('[data-testid^="task-resource-open-with-quick-"]').first().click();
    await page
      .getByText(/Đã mở "Thư mục gốc \(Ash and Abyss\)" bằng Super Editor/i)
      .waitFor({ timeout: 5000 });

    // Add & attach a 2nd resource directly from TaskDetailModal -> verify multiple linked resources
    const hydraNotesPath = path.join(emptyResProjectDir, 'hydra-moveset.md');
    fs.writeFileSync(hydraNotesPath, '# Hydra Moveset', 'utf-8');
    await detailDialog.getByTestId('task-detail-new-resource-btn').click();
    const newResDialog = page.getByRole('dialog').last();
    await newResDialog.locator('#resource-type').selectOption('FILE');
    await newResDialog.locator('#resource-name').fill('Hydra Moveset Doc');
    await newResDialog.locator('#resource-target').fill(hydraNotesPath);
    await newResDialog.getByRole('button', { name: 'Thêm tài nguyên' }).click();
    await detailDialog.getByText('Hydra Moveset Doc').waitFor({ timeout: 5000 });
    await detailDialog.getByText('Tài nguyên liên kết (2)').waitFor({ timeout: 5000 });

    // Delete the task using the inline trash icon button
    await detailDialog.getByTestId('task-detail-delete-btn').click();
    await page.getByRole('button', { name: 'Xóa công việc', exact: true }).last().click();
    await page.getByText('Đã xóa công việc').waitFor({ timeout: 5000 });
    await detailDialog.waitFor({ state: 'detached', timeout: 5000 });

    assert.ok(fs.existsSync(fakeAppExe), 'Custom .exe file must remain untouched on disk');
    assert.ok(
      fs.existsSync(emptyResProjectDir),
      'Default root folder must remain untouched on disk after deleting task',
    );
    await app.close();
    app = null;
    console.log('E2E OPEN WITH EXTERNAL APP PASSED');
  } finally {
    if (app) {
      await app.close().catch(() => undefined);
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E OPEN WITH EXTERNAL APP FAILED:', err);
  process.exit(1);
});
