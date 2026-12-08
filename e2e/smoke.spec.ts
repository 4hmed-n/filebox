import { expect, test } from '@playwright/test';

/**
 * Minimal smoke test for filebox.
 *
 * Verifies the app loads and all 8 tools are registered.
 * Full e2e tests (drop -> process -> download) should be run manually
 * or in a CI environment with more time.
 */

test('app loads and shows 8 tools', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app h1')).toHaveText('filebox');
  await expect(page.locator('.tool-nav')).toBeVisible();

  const toolButtons = page.locator('.tool-button');
  await expect(toolButtons).toHaveCount(8);

  // Verify tool names
  const expectedTools = [
    'Merge PDFs',
    'Split PDF',
    'Resize image',
    'Convert image',
    'Strip EXIF',
    'JSON formatter',
    'CSV to JSON',
    'Diff viewer',
  ];

  for (const toolName of expectedTools) {
    await expect(page.locator(`button:has-text("${toolName}")`)).toBeVisible();
  }
});

test('tool selection updates the URL hash', async ({ page }) => {
  await page.goto('/');
  await page.locator('button:has-text("JSON formatter")').click();
  await expect(page).toHaveURL(/#json-format/);
});
