import { test, expect } from '@playwright/test';

const REQUIRED_WIDTHS = [
  { width: 320, height: 568, label: 'small-phone-320' },
  { width: 375, height: 812, label: 'phone-375' },
  { width: 768, height: 1024, label: 'tablet-768' },
  { width: 1024, height: 768, label: 'laptop-1024' },
  { width: 1440, height: 900, label: 'desktop-1440' },
  { width: 1920, height: 1080, label: 'tv-1920' },
  { width: 3840, height: 2160, label: 'tv-4k-3840' },
] as const;

test.describe('Responsive Matrix & Daily Toolkit D1-D7', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('airnest_onboarded', 'true');
    });
  });

  for (const vp of REQUIRED_WIDTHS) {
    test(`layout fits cleanly with zero horizontal overflow at ${vp.width}px`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
      await expect(page.locator('#daily-toolkit')).toBeVisible({ timeout: 20000 });

      await page.waitForTimeout(700);

      const layoutMetrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const header = document.querySelector('header');
        const settingsBtn = document.querySelector('button[aria-label="Accessibility preferences"]');
        const mainContainer = document.querySelector('#daily-toolkit > div');
        const computedFontPx = parseFloat(getComputedStyle(doc).fontSize);
        return {
          innerWidth: window.innerWidth,
          scrollWidth: doc.scrollWidth,
          headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
          settingsRight: settingsBtn ? Math.round(settingsBtn.getBoundingClientRect().right) : 0,
          toolkitContainerWidth: mainContainer
            ? Math.round(mainContainer.getBoundingClientRect().width)
            : 0,
          computedFontPx,
        };
      });

      expect(layoutMetrics.scrollWidth).toBeLessThanOrEqual(layoutMetrics.innerWidth);
      expect(layoutMetrics.headerHeight).toBeLessThan(110);
      expect(layoutMetrics.settingsRight).toBeLessThanOrEqual(layoutMetrics.innerWidth);

      if (vp.width >= 1920) {
        expect(layoutMetrics.toolkitContainerWidth).toBeLessThanOrEqual(1480);
        expect(layoutMetrics.computedFontPx).toBeGreaterThanOrEqual(18);
      }

      await page.screenshot({
        path: `test-results/responsive-${vp.label}.png`,
        fullPage: false,
      });
    });
  }

  test('mobile landscape orientation (667x375) fits with zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#daily-toolkit')).toBeVisible({ timeout: 20000 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('200% text-scale and TV ArrowRight D-pad focus navigation work without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const toolkit = page.locator('#daily-toolkit');
    await expect(toolkit).toBeVisible({ timeout: 20000 });
    await toolkit.scrollIntoViewIfNeeded();

    // Simulate 200% user text scaling (--a11y-scale: 2)
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--a11y-scale', '2');
    });
    await page.waitForTimeout(200);
    const hasOverflow200 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow200).toBe(false);

    // Reset scale and verify TV/keyboard ArrowRight D-pad focus moves between toolkit buttons
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--a11y-scale', '1');
    });
    const copyBtn = toolkit.getByRole('button', { name: 'Copy', exact: true });
    await copyBtn.focus();
    await page.keyboard.press('ArrowRight');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    const isSame = await page.evaluate(
      (btnText) => document.activeElement?.textContent?.trim() === btnText,
      'Copy',
    );
    expect(['A', 'BUTTON']).toContain(focusedTag);
    expect(isSame).toBe(false);
  });

  test('D1-D7 DONE WHEN end-to-end verification', async ({ page }) => {
    // Mock speechSynthesis with an English voice only so we verify both Play brief (en)
    // and graceful hiding + text display when Marathi voice is missing
    await page.addInitScript(() => {
      const voices = [{ lang: 'en-US', name: 'Mock English' }];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          paused: false,
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          pause: () => undefined,
          resume: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        },
      });
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const toolkit = page.locator('#daily-toolkit');
    await expect(toolkit).toBeVisible({ timeout: 20000 });
    await toolkit.scrollIntoViewIfNeeded();

    // D1: Message + WhatsApp link present
    await expect(toolkit.getByTestId('d1-alert-message')).toBeVisible();
    await expect(toolkit.getByTestId('d1-whatsapp-link')).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/\?text=/,
    );

    // D2: Checklist tick increments streak + persists across reload
    const firstCheckbox = toolkit.getByRole('checkbox').first();
    await expect(firstCheckbox).toHaveAttribute('aria-checked', 'false');
    await firstCheckbox.click();
    await expect(firstCheckbox).toHaveAttribute('aria-checked', 'true');
    await expect(toolkit.getByTestId('d2-streak-badge')).toContainText('1d');

    // D3: Play brief shows for English voice, hides & shows fallback notice + text for missing Marathi
    await expect(toolkit.getByTestId('d3-play-brief')).toBeVisible();
    await toolkit.getByRole('button', { name: 'मराठी' }).click();
    await expect(toolkit.getByTestId('d3-play-brief')).toHaveCount(0);
    await expect(toolkit.getByTestId('d3-voice-missing-fallback')).toBeVisible();
    await expect(toolkit.getByTestId('d3-voice-text')).toBeVisible();

    // D4: Sample .ics flags at least one clash
    await toolkit.getByTestId('d4-load-sample-ics').click();
    await expect(toolkit.getByTestId('d4-clash-list')).toBeVisible();
    await expect(toolkit.getByTestId('d4-clash-list')).toContainText('Kids Outdoor Sports Practice');

    // D5: School / Society letter renders city/AQI and switches cleanly to Hindi
    await toolkit.getByRole('button', { name: 'हिंदी (Hindi)' }).click();
    await expect(toolkit.getByText(/वायु गुणवत्ता सुरक्षा अनुरोध/)).toBeVisible();

    // D6: Cost guide recalculates Best Value dynamically when user prices change
    const maskInput = toolkit.locator('#d6-price-n95_mask');
    const diyInput = toolkit.locator('#d6-price-diy_box_fan_filter');
    await maskInput.fill('200');
    await diyInput.fill('1500');
    await expect(toolkit.locator('text=Best value for my budget').first()).toBeVisible();
    await maskInput.fill('5000');
    const diyCard = diyInput.locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
    await expect(diyCard).toContainText('Best value for my budget');

    // D7: Helplines ships empty, adds user entry, and persists across reload
    await expect(toolkit.getByText(/No saved numbers or links yet/i)).toBeVisible();
    await toolkit.getByLabel('Helpline or office name').fill('Ward Clean Air Desk');
    await toolkit.getByLabel('Phone number or portal URL').fill('https://example.org/air');
    await toolkit.getByRole('button', { name: 'Add Helpline or Link' }).click();
    await expect(toolkit.getByText('Ward Clean Air Desk')).toBeVisible();

    // Verify D2 + D7 survive page reload
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(toolkit).toBeVisible({ timeout: 20000 });
    await toolkit.scrollIntoViewIfNeeded();
    await expect(toolkit.getByRole('checkbox').first()).toHaveAttribute('aria-checked', 'true');
    await expect(toolkit.getByTestId('d2-streak-badge')).toContainText('1d');
    await expect(toolkit.getByText('Ward Clean Air Desk')).toBeVisible();
  });
});
