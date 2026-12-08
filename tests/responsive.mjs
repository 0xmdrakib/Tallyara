import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { encode } from 'next-auth/jwt';

const base = process.env.TALLYARA_TEST_URL;
const secret = process.env.NEXTAUTH_SECRET;
const email = process.env.TALLYARA_OWNER_EMAIL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !secret || !email) {
  throw new Error('Use the isolated loopback workspace test server.');
}

const snapshots = 'outputs/responsive';
await mkdir(snapshots, { recursive: true });
const browser = await chromium.launch();
const ownerCookie = await encode({
  secret, maxAge: 1200,
  token: { sub: 'workspace-integration-test', ownerEmail: email, signedInUntil: Date.now() / 1000 + 1200 },
});
const views = [
  ['Overview', 'Overview'], ['Apps', 'Applications'], ['Events', 'Events'],
  ['Transactions', 'Transactions'], ['Funnels', 'Funnels'], ['Retention', 'Retention'],
  ['Acquisition', 'Acquisition'], ['Integration guide', 'Integration guide'], ['Settings', 'Settings'],
];

async function checkViewport(page, width, label) {
  const size = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    return {
      viewport,
      width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      candidates: [...document.querySelectorAll('main *')].filter((element) => {
        if (element.closest('.table-scroll, pre')) return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.right > viewport + 2;
      }).slice(0, 8).map((element) => element.className?.baseVal || element.className || element.tagName),
    };
  });
  assert.equal(size.viewport, width, label + ' did not use the device viewport');
  assert.ok(size.width <= size.viewport + 1, label + ' has page overflow: ' + JSON.stringify(size));
}

async function capture(page, width, label) {
  await checkViewport(page, width, width + 'px ' + label);
  await page.screenshot({ path: snapshots + '/' + width + '-' + label + '.png', animations: 'disabled' });
}

async function press(page, locator, touch) {
  if (touch) await locator.tap();
  else await locator.click();
}

try {
  for (const [width, height] of [[320, 720], [390, 844], [768, 1024], [1440, 950]]) {
    const touch = width <= 850;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(base + '/sign-in');
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.match(await page.locator('.signin-brand .brand-mark').evaluate((element) => getComputedStyle(element).backgroundImage), /tallyara-mark\.svg/);
    assert.equal(await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href'), '/tallyara-mark.svg');
    await capture(page, width, 'sign-in');

    await context.addCookies([{ name: 'next-auth.session-token', value: ownerCookie, url: base }]);
    await page.goto(base + '/');
    await page.locator('.workspace-shell[data-ready=true]').waitFor();
    await page.locator('.workspace-notice').getByText('Your workspace', { exact: true }).waitFor();

    const switchView = async (name, heading) => {
      const menu = page.getByRole('button', { name: 'Open navigation' });
      if (touch) await press(page, menu, true);
      const nav = page.locator('.sidebar nav');
      await press(page, nav.getByRole('button', { name: new RegExp('^' + name + '(?:\\s|$)') }), touch);
      await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor();
      await page.evaluate(() => window.scrollTo(0, 0));
    };

    if (touch) await press(page, page.getByRole('button', { name: 'Open navigation' }), true);
    const brand = page.getByRole('button', { name: 'Tallyara overview' });
    await brand.waitFor();
    assert.equal(await brand.locator('.brand-mark').count(), 1);
    assert.equal(await brand.locator(':scope > span').count(), 2);
    assert.match(await brand.locator('.brand-mark').evaluate((element) => getComputedStyle(element).backgroundImage), /tallyara-mark\.svg/);
    await press(page, page.locator('.workspace-trigger'), touch);
    await page.getByRole('group', { name: 'Workspace actions' }).waitFor();
    await capture(page, width, 'workspace-menu');
    await press(page, brand, touch);
    if (touch) assert.equal(await page.locator('.sidebar.mobile-open').count(), 0);

    for (const [name, heading] of views) {
      await switchView(name, heading);
      await capture(page, width, name.toLowerCase().replace(/ /g, '-'));
    }

    await switchView('Apps', 'Applications');
    await press(page, page.locator('main .heading-actions').getByRole('button', { name: 'Connect an app' }), touch);
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Application name').fill('LongWorkspaceNameUsedToCheckWrappingAtPhoneWidths');
    await dialog.getByLabel('App URL').fill('https://a-long-tested-application-domain-name.example/first-page');
    await capture(page, width, 'connect-app');
    await press(page, dialog.getByRole('button', { name: 'Review application' }), touch);
    await dialog.getByRole('heading', { name: 'Everything look right?' }).waitFor();
    const dialogWidth = await dialog.evaluate((element) => element.scrollWidth - element.clientWidth);
    assert.ok(dialogWidth <= 1, width + 'px signup review dialog overflows');
    await capture(page, width, 'connect-review');
    await press(page, dialog.getByRole('button', { name: 'Close dialog' }), touch);

    await switchView('Integration guide', 'Integration guide');
    const plain = page.getByRole('button', { name: 'Plain JavaScript', exact: true });
    await plain.waitFor({ timeout: 8000 });
    await press(page, plain, touch);
    assert.match(await page.locator('pre').nth(1).textContent(), /Tallyara\.createTallyara/);
    await capture(page, width, 'integration-code');
    if (!touch) {
      await page.getByRole('button', { name: 'Workspace connection status' }).click();
      await page.getByRole('button', { name: 'Sign out' }).click();
      await page.getByText('Sign in to manage your apps and view private analytics.', { exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Verified production UI at ' + width + 'px.');
  }
} finally {
  await browser.close();
}
