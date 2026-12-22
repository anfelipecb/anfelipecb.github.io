const { test, expect } = require('@playwright/test');

// The API is mocked so these tests run without a Groq key or a running chat-api.
const API = '**/api/chat';

const VERIFIED = {
  status: 'answered',
  answer: 'Andrés ran up to **40 workers** on Railway.\n- **Queue:** Postgres with `SKIP LOCKED`',
  sources: [{ id: 'justice-railway', title: 'Justice data: distributed worker fleet', label: 'Project · Justice Data Infrastructure', url: '/projects/12_project/' }],
  basis: 'Used the Railway fleet description.',
  followups: ['How were the records joined?'],
  trace: { retrieved: ['justice-railway', 'profile-summary'], figuresChecked: 1, verified: true, repaired: false, ms: 900 },
};

async function openWidget(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Ask Azul/ }).click();
  await expect(page.getByRole('dialog', { name: 'Chat with Azul-I' })).toBeVisible();
}

// Each test gets a fresh browser context, so sessionStorage starts empty.
test.describe('Ask me anything widget', () => {
  test('opens as Azul-I with suggestions and closes with Escape', async ({ page }) => {
    await openWidget(page);
    await expect(page.locator('.ask-me__title')).toHaveText('Azul-I');
    await expect(page.locator('.ask-me__chip')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Chat with Azul-I' })).toBeHidden();
  });

  test('sends history, renders a verified answer with sources and follow-ups', async ({ page }) => {
    let payload;
    await page.route(API, async (route) => {
      payload = route.request().postDataJSON();
      await route.fulfill({ json: VERIFIED });
    });
    await openWidget(page);
    await page.getByRole('textbox', { name: 'Your question' }).fill('What data engineering has he done?');
    await page.keyboard.press('Enter');

    const answer = page.locator('.ask-me__msg--bot').last();
    await expect(answer.locator('strong').first()).toHaveText('40 workers');
    await expect(answer.locator('.ask-me__list li')).toHaveCount(1);
    await expect(answer.locator('code.ask-me__code')).toHaveText('SKIP LOCKED');
    await expect(answer.locator('a.ask-me__source')).toHaveAttribute('href', '/projects/12_project/');
    await expect(answer.locator('.ask-me__meta-summary')).toContainText('Verified · 1 source · 1 figure checked');
    await expect(answer.getByRole('button', { name: 'How were the records joined?' })).toBeVisible();
    expect(payload).toEqual({ message: 'What data engineering has he done?', history: [] });
  });

  test('model output is rendered as text, never as HTML', async ({ page }) => {
    await page.route(API, (route) =>
      route.fulfill({ json: { ...VERIFIED, answer: '<img src=x onerror="window.__pwned=1"> plain' } }),
    );
    await openWidget(page);
    await page.locator('.ask-me__chip').first().click();
    await expect(page.locator('.ask-me__msg--bot').last()).toContainText('<img src=x');
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  });

  test('unverified answers are labelled, API errors are shown gracefully', async ({ page }) => {
    let calls = 0;
    await page.route(API, (route) => {
      calls += 1;
      return calls === 1
        ? route.fulfill({ json: { ...VERIFIED, status: 'unverified', answer: "I couldn't verify that.", followups: [] } })
        : route.fulfill({ status: 503, json: { error: 'The assistant is unavailable right now.' } });
    });
    await openWidget(page);
    const box = page.getByRole('textbox', { name: 'Your question' });
    await box.fill('How many users does Nexo have?');
    await page.keyboard.press('Enter');
    await expect(page.locator('.ask-me__meta--warn')).toContainText('Could not verify');
    await box.fill('Another question');
    await page.keyboard.press('Enter');
    await expect(page.locator('.ask-me__msg--error')).toContainText('unavailable');
  });

  test('conversation survives navigation within the session', async ({ page }) => {
    await page.route(API, (route) => route.fulfill({ json: VERIFIED }));
    await openWidget(page);
    await page.locator('.ask-me__chip').first().click();
    await expect(page.locator('.ask-me__msg--bot')).toHaveCount(1);
    await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Ask Azul/ }).click();
    await expect(page.locator('.ask-me__msg--user')).toHaveCount(1);
  });

  test('fits a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await openWidget(page);
    const box = await page.getByRole('dialog', { name: 'Chat with Azul-I' }).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  });
});
