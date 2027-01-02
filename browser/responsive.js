const assert = require('node:assert/strict');

async function checkWidth(page, width, section) {
  const issues = await page.evaluate(() => {
    const failures = [];
    if (document.documentElement.scrollWidth > innerWidth) failures.push('page');
    for (const el of document.querySelectorAll('.table-wrap, .panel, .sheet, button, .tab-link, .kpi-card')) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) failures.push(el.id || el.className);
    }
    return failures;
  });
  assert.deepEqual(issues, [], section + ' overflow at ' + width + ': ' + issues);
}

exports.invoice = async page => {
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({width, height:900});
    await checkWidth(page, width, 'invoice');
  }
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#print-invoice').isVisible(), false);
  assert.equal(await page.locator('.sheet>table thead').evaluate(el => getComputedStyle(el).position), 'static');
};

exports.workspace = async page => {
  for (const [section, ready] of Object.entries({
    orders:'#orders .status-pill.pending', khata:'#customers-table button',
    audit:'#recon-table tbody tr', new:'#qty-1'
  })) {
    await page.click('#tab-' + section);
    await page.locator(ready).first().waitFor();
    for (const width of [1440, 1280, 1101, 1024, 768, 680, 414, 375, 320]) {
      await page.setViewportSize({width, height:844});
      await checkWidth(page, width, section);
      if (section === 'new') assert.equal(await page.locator('.bill-jump').isVisible(), width <= 1100);
    }
    if (section === 'khata') {
      await page.click('#customers-table button');
      assert.ok(await page.locator('#settle-amount').evaluate(el => document.activeElement === el));
    }
  }
  await page.click('[data-step="1"]');
  await page.locator('#products tr.selected').waitFor();
  await page.locator('#jump-total').filter({hasText:'105.00'}).waitFor();
  await page.click('#overview-toggle');
  await page.locator('#kpi-strip').waitFor();
  await checkWidth(page, 320, 'expanded overview');
  await page.click('#overview-toggle');
  assert.equal(await page.inputValue('#qty-1'), '1');
  await page.click('.bill-jump');
  assert.ok(await page.locator('#bill').evaluate(el => el.getBoundingClientRect().top < innerHeight));
  await page.click('.back-link');
  await page.click('#clear-cart');
  assert.equal(await page.inputValue('#qty-1'), '0');
  assert.equal(await page.locator('#products tr.selected').count(), 0);
  console.log('PASS Chrome: four views at nine widths, mobile bill navigation and settlement focus');
};
