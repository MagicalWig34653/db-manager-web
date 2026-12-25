"""Patch the audit capture: mark the point under review and scroll the dialog message into view."""
import sys

p = sys.argv[1]
s = open(p).read()
needle = "      await page.screenshot({ path: `${OUT}/${file}`, fullPage: true });"
assert needle in s
marks = """      const selector = {
        '07-connect-wrong-password': '[role=dialog] .form-message',
        '10-server-benutzer': '.table-scroll',
        '40-table-daten': '.table-scroll',
        '32-sql-error': '[role=alert]',
        '40-table-export': '[data-testid=aliases]',
        '40-table-spalten': '[data-testid=column-list] tbody td:nth-child(3)',
        '40-table-indizes': '.scroll-hint',
        '20-db-tabelle-anlegen': '[data-testid=create-issues]',
        '59-dialog-bulk-delete': '.plan-hash',
        '60-loading-table': '.skeleton',
        '61-error-table': '[role=alert]',
      }[name];
      if (selector)
        await page.evaluate((selector) => {
          const found = [...document.querySelectorAll(selector)];
          for (const e of found) e.style.outline = '4px solid #d32f2f';
          if (selector.includes('dialog')) found[0]?.scrollIntoView({ block: 'center' });
        }, selector);
"""
crops = """
      const crop = {
        '59-dialog-bulk-delete': '[data-testid=bulk-dialog]',
        '40-table-export': '[data-testid=export-panel]',
        '40-table-indizes': '.indexes-panel',
        '40-table-spalten': '[data-testid=column-list]',
      }[name];
      if (crop && (await page.locator(crop).count())) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: size.width, height: 2600 });
        await page.evaluate(() => { const d = document.querySelector('[data-testid=bulk-dialog]'); if (d) d.style.maxHeight = 'none'; });
        await page.waitForTimeout(300);
        await page.locator(crop).first().screenshot({ path: `${OUT}/crop__${file}` });
        await page.setViewportSize(size);
      }
"""
open(p, 'w').write(s.replace(needle, marks + needle + "\n" + crops))
