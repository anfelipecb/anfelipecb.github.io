const { test, expect } = require('@playwright/test');

const CARD_COUNT = 13;

test.describe('Projects page', () => {
  test('renders a single grid with all cards and no category sections', async ({ page }) => {
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 2, name: 'Work' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Student work' })).toHaveCount(0);

    await expect(page.locator('.projects .grid-item .project-card-shell')).toHaveCount(CARD_COUNT);
    await expect(page.locator('.projects .grid-item a.project-card-main')).toHaveCount(CARD_COUNT);
  });

  test('tag filter All leaves all grid items visible', async ({ page }) => {
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'All', exact: true }).click();
    const items = page.locator('.projects .grid-item');
    await expect(items).toHaveCount(CARD_COUNT);
  });

  test('Software Eng filter shows Grove and Nexo', async ({ page }) => {
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Software Eng', exact: true }).click();
    const visible = page.locator('.projects .grid-item:visible');
    await expect(visible).toHaveCount(2);
    await expect(visible.filter({ hasText: 'Grove' })).toHaveCount(1);
    await expect(visible.filter({ hasText: 'Nexo' })).toHaveCount(1);
  });

  test('Data Engineering filter shows the justice data infrastructure and climate pipeline', async ({ page }) => {
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Data Engineering', exact: true }).click();
    const visible = page.locator('.projects .grid-item:visible');
    await expect(visible).toHaveCount(2);
    await expect(visible.filter({ hasText: 'Justice System Data Infrastructure' })).toHaveCount(1);
    await expect(visible.filter({ hasText: 'Heat, Households' })).toHaveCount(1);
  });

  test('private projects link to their detail pages and NYC draft is unpublished', async ({ page }) => {
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a.project-card-main[href$="/projects/11_project/"]')).toHaveCount(1);
    await expect(page.locator('a.project-card-main[href$="/projects/12_project/"]')).toHaveCount(1);
    const res = await page.request.get('/projects/13_project/');
    expect(res.status()).toBe(404);
  });
});
