import { expect, test, type Page } from '@playwright/test';

async function openDirect(page: Page) {
  const name = 'retry_' + Date.now();
  await page.goto('/register');
  await page.getByTestId('register-username').fill(name);
  await page.getByTestId('register-password').fill('Demo12345');
  await page.getByTestId('register-confirmation').fill('Demo12345');
  await page.getByTestId('register-submit').click();
  await page.getByTestId('new-direct-chat').click();
  await page.getByTestId('user-search-input').fill('maria');
  await page.getByTestId('user-result-maria').click();
  await expect(page.getByTestId('socket-status')).toContainText('В сети');
  return name;
}

test('keeps the first message and waits for explicit resend with a new ID', async ({ page }) => {
  await openDirect(page);
  // Only the first two sends use the same key. All traffic goes to the real server.
  await page.evaluate(() => {
    const uuid = crypto.randomUUID.bind(crypto);
    const key = uuid();
    let remaining = 2;
    crypto.randomUUID = () => remaining-- > 0 ? key : uuid();
  });
  const input = page.getByTestId('message-composer');
  const list = page.getByTestId('message-list');
  const saved = list.locator('article:not([data-message-id^="pending:"]) p');
  await input.fill('Встреча в 15');
  await page.getByTestId('send-message').click();
  await expect(saved).toHaveText(['Встреча в 15']);
  await input.fill('Встреча в 16');
  await page.getByTestId('send-message').click();
  const resend = list.getByRole('button', { name: 'Отправить как новое' });
  await expect(resend).toBeVisible();
  await expect(saved).toHaveText(['Встреча в 15']);
  await input.fill('Следующий черновик');
  await resend.click();
  await expect(resend).toHaveCount(0);
  await expect(input).toHaveValue('Следующий черновик');
  await expect(saved).toHaveText(['Встреча в 15', 'Встреча в 16']);
  await page.reload();
  await expect(saved).toHaveText(['Встреча в 15', 'Встреча в 16']);
});

test('shows messages from both senders when their client IDs match', async ({ browser, page }) => {
  const name = await openDirect(page);
  const peer = await browser.newPage({ baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173' });
  try {
    await peer.goto('/login');
    await peer.getByTestId('login-username').fill('maria');
    await peer.getByTestId('login-password').fill('Demo12345');
    await peer.getByTestId('login-submit').click();
    await peer.locator(`[data-testid="chat-list-item"][data-chat-title="${name}"]`).click();
    await expect(peer.getByTestId('socket-status')).toContainText('В сети');

    const key = await page.evaluate(() => crypto.randomUUID());
    for (const client of [page, peer]) {
      await client.evaluate((id) => {
        crypto.randomUUID = () => id;
      }, key);
    }
    const saved = (client: Page) => client.getByTestId('message-list').locator('article:not([data-message-id^="pending:"]) p');
    await peer.bringToFront();
    await peer.getByTestId('message-composer').fill('От второго');
    await expect(peer.getByTestId('send-message')).toBeEnabled();
    await page.bringToFront();
    await page.getByTestId('message-composer').fill('От первого');
    await page.getByTestId('send-message').click();
    await expect(saved(peer)).toHaveText(['От первого']);
    await peer.bringToFront();
    await expect(peer.getByTestId('message-composer')).toHaveValue('От второго');
    await peer.getByTestId('send-message').click();
    for (const client of [page, peer]) {
      await expect(saved(client)).toHaveText(['От первого', 'От второго']);
    }
  } finally {
    await peer.close();
  }
});
