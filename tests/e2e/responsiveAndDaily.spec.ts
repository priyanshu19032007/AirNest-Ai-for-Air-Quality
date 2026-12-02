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

const TTS_LANGUAGES = [
  ['en', 'English'],
  ['as', 'Assamese'],
  ['bn', 'Bengali'],
  ['brx', 'Bodo'],
  ['doi', 'Dogri'],
  ['gu', 'Gujarati'],
  ['hi', 'Hindi'],
  ['kn', 'Kannada'],
  ['ks', 'Kashmiri'],
  ['kok', 'Konkani'],
  ['mai', 'Maithili'],
  ['ml', 'Malayalam'],
  ['mni', 'Manipuri'],
  ['mr', 'Marathi'],
  ['ne', 'Nepali'],
  ['or', 'Odia'],
  ['pa', 'Punjabi'],
  ['sa', 'Sanskrit'],
  ['sat', 'Santali'],
  ['sd', 'Sindhi'],
  ['ta', 'Tamil'],
  ['te', 'Telugu'],
  ['ur', 'Urdu'],
] as const;

test.describe('Responsive Matrix & Daily Toolkit D1-D7', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('airnest_onboarded', 'true');
    });
  });

  test('hero clock hydrates without server/client time mismatches', async ({ page }) => {
    const hydrationErrors: string[] = [];
    page.on('console', (message) => {
      if (
        message.type() === 'error' &&
        /hydration|did not match|server-rendered HTML/i.test(message.text())
      ) {
        hydrationErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => {
      if (/hydration|did not match|server-rendered HTML/i.test(error.message)) {
        hydrationErrors.push(error.message);
      }
    });
    const clientTime = new Date();
    clientTime.setMinutes((clientTime.getMinutes() + 1) % 60, 0, 0);
    await page.clock.install({ time: clientTime });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    await expect(
      page
        .locator('#hero')
        .getByText(/• \d{2}:\d{2}/)
        .first(),
    ).toBeVisible();
    expect(hydrationErrors).toEqual([]);
  });

  test('city summary exposes TTS voices for all Indian languages and English', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1500);
    const languageSelect = page
      .getByRole('combobox', {
        name: 'Select an Indian language for the city summary and voice input',
      })
      .first();
    const voiceSelect = page.getByRole('combobox', { name: 'Select speech voice' }).first();
    await expect(
      page.getByRole('button', { name: 'Read city update aloud in English' }).first(),
    ).toBeEnabled();

    for (const [code, language] of TTS_LANGUAGES) {
      await languageSelect.selectOption(code);
      await expect(languageSelect).toHaveValue(code);
      await expect(voiceSelect).toBeEnabled();
      await expect(voiceSelect.locator('option', { hasText: 'Not available' })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: `Read city update aloud in ${language}` }).first(),
      ).toBeEnabled();
    }

    await expect(
      page.getByText('TTS is available for all 22 scheduled Indian languages and English.').first(),
    ).toBeVisible();
  });

  test('uses browser speech with the selected language when no TTS endpoint is set', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const speechLog: { lang: string; text: string }[] = [];
      (
        window as Window & {
          __airnestSpeechLog?: { lang: string; text: string }[];
        }
      ).__airnestSpeechLog = speechLog;

      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [],
          speak: (utterance: SpeechSynthesisUtterance) => {
            speechLog.push({ lang: utterance.lang, text: utterance.text });
          },
          cancel: () => {},
          pause: () => {},
          resume: () => {},
        },
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1500);
    const languageSelect = page
      .getByRole('combobox', {
        name: 'Select an Indian language for the city summary and voice input',
      })
      .first();
    const languageSamples = [
      { code: 'hi', name: 'Hindi', lang: 'hi-IN' },
      { code: 'mr', name: 'Marathi', lang: 'mr-IN' },
      { code: 'en', name: 'English', lang: 'en-IN' },
    ];

    for (const language of languageSamples) {
      await languageSelect.selectOption(language.code);
      await expect(
        page.getByRole('button', { name: `Read city update aloud in ${language.name}` }).first(),
      ).toBeVisible();
      await page
        .getByRole('button', { name: `Read city update aloud in ${language.name}` })
        .first()
        .click();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              (
                window as Window & { __airnestSpeechLog?: { lang: string; text: string }[] }
              ).__airnestSpeechLog?.at(-1)?.lang,
          ),
        )
        .toBe(language.lang);
      await page.getByRole('button', { name: 'Stop reading aloud' }).first().click();
    }

    await page
      .getByRole('group', { name: 'Voice brief language' })
      .getByRole('button', { name: 'मराठी' })
      .click();
    await page.getByTestId('d3-play-brief').click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as Window & { __airnestSpeechLog?: { lang: string; text: string }[] }
            ).__airnestSpeechLog?.at(-1)?.lang,
        ),
      )
      .toBe('mr-IN');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Resume brief' }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();

    await expect(
      page.getByText('Language speech is not configured for this deployment.'),
    ).toHaveCount(0);
  });

  test('scheduled browser alerts fire once after permission is granted', async ({ page }) => {
    await page.addInitScript(() => {
      const notificationLog: { title: string; body: string }[] = [];
      (
        window as Window & {
          __airnestNotificationLog?: { title: string; body: string }[];
        }
      ).__airnestNotificationLog = notificationLog;

      class MockNotification {
        static permission: NotificationPermission = 'granted';

        constructor(title: string, options?: NotificationOptions) {
          notificationLog.push({ title, body: options?.body ?? '' });
        }
      }

      Object.defineProperty(window, 'Notification', {
        configurable: true,
        value: MockNotification,
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    const timeInput = page.getByLabel('Daily morning alert notification time');
    const notifyButton = page.getByRole('button', { name: 'Notify Me' });
    await expect(notifyButton).toBeVisible();

    const now = new Date();
    const scheduledTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    await timeInput.fill(scheduledTime);
    await notifyButton.click();
    await expect(page.getByText(`Alert sent for ${scheduledTime}.`)).toBeVisible();

    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as Window & { __airnestNotificationLog?: unknown[] }).__airnestNotificationLog
              ?.length ?? 0,
        ),
      )
      .toBe(1);
  });

  test('clean-air plan saves locally and confirms the update', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const onboarding = page.locator('#family-risk');
    await onboarding.scrollIntoViewIfNeeded();

    for (let step = 0; step < 3; step += 1) {
      await onboarding.getByRole('button', { name: 'Next Step' }).click();
    }

    await onboarding.getByRole('button', { name: 'Save and Update Plan' }).click();
    await expect(onboarding.getByRole('status')).toContainText(
      'Your clean-air plan has been saved on this device.',
    );
    const planSaved = await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('airnest-profile-v1') ?? '{}').state;
      return state?.profile?.onboardingComplete === true;
    });
    expect(planSaved).toBe(true);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#family-risk')).toContainText('Plan personalized');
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
        const settingsBtn = document.querySelector(
          'button[aria-label="Accessibility preferences"]',
        );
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

    // D3: The configured local TTS voices are available for English and Marathi.
    await expect(toolkit.getByTestId('d3-play-brief')).toBeVisible();
    await toolkit.getByRole('button', { name: 'मराठी' }).click();
    await expect(toolkit.getByTestId('d3-play-brief')).toBeVisible();
    await expect(toolkit.getByTestId('d3-voice-missing-fallback')).toHaveCount(0);
    await expect(toolkit.getByTestId('d3-voice-text')).toBeVisible();

    // D4: Sample .ics flags at least one clash
    await toolkit.getByTestId('d4-load-sample-ics').click();
    await expect(toolkit.getByTestId('d4-clash-list')).toBeVisible();
    await expect(toolkit.getByTestId('d4-clash-list')).toContainText(
      'Kids Outdoor Sports Practice',
    );
    await toolkit.getByLabel('Upload iCalendar .ics file').setInputFiles({
      name: 'not-a-calendar.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a calendar'),
    });
    await expect(toolkit.getByRole('alert')).toContainText('.ics file extension');
    await toolkit.getByRole('button', { name: "Don't have an .ics file? Check one time" }).click();
    const manualForm = toolkit.getByTestId('d4-manual-check-form');
    const manualDateTime = await page.evaluate(() => {
      const date = new Date(Date.now() + 4 * 60 * 60_000);
      const pad = (part: number) => String(part).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    });
    await manualForm.locator('input[type="datetime-local"]').fill(manualDateTime);
    await manualForm.getByRole('button', { name: 'Check time' }).click();
    await expect(toolkit.getByText('Manual time check: Outdoor activity')).toBeVisible();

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

    // D7: Show local-use guidance, add a user entry, and persist it across reload
    await expect(
      toolkit.getByText(/Save a local ward, school, or family contact here/i),
    ).toBeVisible();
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
