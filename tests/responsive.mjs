import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { encode } from 'next-auth/jwt';

const base = process.env.TALLYARA_TEST_URL;
const secret = process.env.NEXTAUTH_SECRET;
if (!base || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !secret) {
  throw new Error('Use the isolated loopback workspace test server.');
}

const snapshots = 'outputs/responsive';
await mkdir(snapshots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.TALLYARA_CHROMIUM });
const ownerCookie = await encode({
  secret, maxAge: 1200,
  token: { sub: 'workspace-integration-test', verifiedGoogle: true, signedInUntil: Date.now() / 1000 + 1200 },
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
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(base + '/dashboard');
    await page.waitForURL(base + '/sign-in');
    await page.goto(base + '/');
    await page.locator('.hero-copy').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await capture(page, width, 'landing');
    const header = page.locator('.site-bar');
    assert.equal(await header.evaluate(el=>el.offsetHeight), width <= 720 ? 56 : 64);
    const product = header.getByRole('navigation');
    if (width <= 720) {
      assert.equal(await product.isVisible(), false);
      await press(page, header.getByRole('button',{name:'Open menu'}), touch);
      await capture(page,width,'landing-menu');
      await page.keyboard.press('Escape');
      assert.equal(await product.isVisible(), false);
      await press(page, header.getByRole('button',{name:'Open menu'}), touch);
    }
    await press(page, product.getByRole('link',{name:'How it works'}), touch);
    await page.waitForFunction(()=>document.querySelector('#setup').getBoundingClientRect().top <= document.querySelector('.site-bar').offsetHeight+1);
    assert.equal(await product.isVisible(), width > 720);
    assert.equal(await header.evaluate(el=>el.getBoundingClientRect().top),0);
    assert.ok(await page.locator('#setup h2').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.site-bar').offsetHeight));
    await capture(page,width,'landing-sticky');
    await press(page,header.locator('.wordmark'),touch);
    await page.waitForFunction(()=>window.scrollY===0);

    await press(page, page.getByText('Which projects can I connect?'), touch);
    await capture(page, width, 'faq');
    await press(page, page.getByRole('link', {name:'Get started'}), touch);
    await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
    assert.match(await page.locator('.signin-brand .brand-mark').evaluate((element) => getComputedStyle(element).backgroundImage), /tallyara-mark\.svg/);
    assert.equal(await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href'), '/tallyara-mark.svg');
    const googleIcon = page.getByRole('button', {name:'Continue with Google'}).locator('.google-icon');
    assert.ok(await googleIcon.isVisible());
    assert.match(await googleIcon.evaluate(el => getComputedStyle(el).backgroundImage), /google\.svg/);
    assert.ok((await page.request.get(base + '/google.svg')).ok());
    await capture(page, width, 'sign-in');

    const emptyOwner = await encode({
      secret, maxAge: 1200,
      token: { sub: 'empty-workspace-' + width + '-' + crypto.randomUUID(), verifiedGoogle: true, signedInUntil: Date.now() / 1000 + 1200 },
    });
    await context.addCookies([{ name: 'next-auth.session-token', value: emptyOwner, url: base }]);
    await page.goto(base + '/dashboard');
    await page.getByRole('heading', {name:'Connect your first app'}).waitFor();
    await capture(page, width, 'first-project');
    await press(page, page.getByRole('button', {name:'Connect app', exact:true}), touch);
    const setup = page.getByRole('dialog');
    await setup.getByLabel('App URL').fill('https://swap.example/test?private=hidden');
    assert.equal(await setup.locator('input[type=radio]:checked').count(),0);
    await press(page,setup.getByRole('radio',{name:/Base Mainnet/}),touch);
    await press(page,setup.getByRole('button',{name:'Review application'}),touch);
    await setup.getByText(/Enter your Base Builder Code/).waitFor();
    await press(page,setup.getByRole('radio',{name:/Off-chain/}),touch);
    assert.equal(await setup.getByPlaceholder('bc_…').count(),0);
    await press(page, setup.getByRole('button', {name:'Review application'}), touch);
    await setup.getByText('Off-chain', {exact:true}).waitFor();
    await setup.locator('strong').filter({hasText:/^Swap$/}).waitFor();
    await press(page, setup.getByRole('button', {name:'Add application'}), touch);
    await setup.getByText('Swap is registered.').waitFor();
    const trackingId = await setup.locator('.success-app-id code').textContent();
    assert.match(trackingId, /^ta-[a-f0-9]{32}$/);
    await capture(page, width, 'registered');
    await press(page, setup.getByRole('button', {name:'Open integration guide'}), touch);
    await page.getByText(/offchain: true/).first().waitFor();
    assert.ok((await page.locator('pre').allTextContents()).some(code => code.includes(trackingId)));
    await capture(page, width, 'new-account-guide');
    await context.addCookies([{ name: 'next-auth.session-token', value: ownerCookie, url: base }]);
    await page.goto(base + '/dashboard');
    await page.locator('.workspace-shell[data-ready=true]').waitFor();
    assert.equal(await page.getByText('Tallyara v1.0').count(), 0);

    const switchView = async (name, heading) => {
      const menu = page.getByRole('button', { name: 'Open navigation' });
      if (touch) await press(page, menu, true);
      const nav = page.locator('.sidebar nav');
      await press(page, nav.getByRole('button', { name: new RegExp('^' + name + '(?:\\s|$)') }), touch);
      await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
    };

    if (touch) await press(page, page.getByRole('button', { name: 'Open navigation' }), true);
    const brand = page.getByRole('button', { name: 'Tallyara overview' });
    await brand.waitFor();
    assert.equal(await brand.locator('.brand-mark').count(), 1);
    assert.equal(await brand.locator(':scope > span').count(), 2);
    assert.match(await brand.locator('.brand-mark').evaluate((element) => getComputedStyle(element).backgroundImage), /tallyara-mark\.svg/);
    await press(page,page.locator('.sidebar').getByRole('button',{name:'Insights'}),touch);
    await capture(page, width, 'workspace-menu');
    await press(page, brand, touch);
    if (touch) assert.equal(await page.locator('.sidebar.mobile-open').count(), 0);

    for (const [name, heading] of views) {
      await switchView(name, heading);
      await capture(page, width, name.toLowerCase().replace(/ /g, '-'));
    }

    await switchView('Overview','Overview');
    await press(page,page.getByRole('combobox',{name:'Date range'}),touch);
    await capture(page,width,'date-options');
    await page.keyboard.press('Escape');
    await press(page,page.getByRole('button',{name:'Search workspace'}),touch);
    const finder=page.getByRole('dialog',{name:'Search workspace'});
    const field=finder.getByRole('combobox');
    await field.waitFor();
    await capture(page,width,'search');
    assert.ok(await finder.evaluate(el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1));
    const inputTop = await field.evaluate(el=>el.getBoundingClientRect().top);
    await field.fill('no such page');
    await finder.getByText(/No matches/).waitFor();
    assert.equal(await field.evaluate(el=>el.getBoundingClientRect().top),inputTop);
    await field.fill('qa.example');
    await finder.getByRole('option').first().waitFor();
    await field.fill('');
    await field.press('ArrowUp');
    await field.press('ArrowDown');
    assert.equal(await finder.locator('[aria-selected=true]').innerText(),'Overview');
    await page.keyboard.press('Escape');
    await switchView('Apps', 'Applications');
    await press(page, page.locator('main .heading-actions').getByRole('button', { name: 'Connect an app' }), touch);
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Application name').fill('LongWorkspaceNameUsedToCheckWrappingAtPhoneWidths');
    await dialog.getByLabel('App URL').fill('https://a-long-tested-application-domain-name.example/first-page');
    await press(page,dialog.getByRole('radio',{name:/Base Mainnet/}),touch);
    await dialog.getByPlaceholder('bc_…').fill('bc_ab12345');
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
    assert.match(await page.locator('pre').first().textContent(), /Tallyara\.createTallyara/);
    await capture(page, width, 'integration-code');
    await switchView('Settings', 'Settings');
    await page.getByRole('heading', { name: 'Account usage' }).waitFor();
    await press(page, page.getByRole('button', { name: 'Account menu' }), touch);
    await capture(page,width,'profile');
    await press(page, page.locator('.status-popover').getByRole('button', {name:'Sign out'}), touch);
    await page.locator('.hero-copy').waitFor();
    await page.goto(base + '/dashboard');
    await page.waitForURL(base + '/sign-in');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Verified production UI at ' + width + 'px.');
  }
} finally {
  await browser.close();
}
