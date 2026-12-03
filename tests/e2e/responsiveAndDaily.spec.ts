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
      const isSplashTest = window.location.search.includes('splash-first-visit=1');
      if (!isSplashTest) window.sessionStorage.setItem('airnest_nature_splash_seen', 'true');
      if (isSplashTest || window.location.search.includes('tour-first-visit=1')) return;
      (window as Window & { __airnestTourStartedThisPage?: boolean }).__airnestTourStartedThisPage =
        true;
    });
  });

  test('shows the Nature splash on a fresh visit and browser reload only', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/?splash-first-visit=1', { waitUntil: 'domcontentloaded' });
    const splash = page.getByRole('status', { name: 'AirNest clean-air welcome' });
    await expect(splash).toBeVisible();
    await expect(splash.locator('p')).toBeVisible();
    await expect(page.locator('#main-content')).toHaveCSS('visibility', 'hidden');
    await expect(page.getByRole('dialog', { name: 'AirNest dashboard guide' })).toHaveCount(0);
    const splashBounds = await splash.boundingBox();
    const thoughtBounds = await splash.locator('p').boundingBox();
    const skipBounds = await splash
      .getByRole('button', { name: 'Skip welcome screen' })
      .boundingBox();
    expect(splashBounds && thoughtBounds && skipBounds).toBeTruthy();
    expect(thoughtBounds!.x).toBeGreaterThanOrEqual(splashBounds!.x);
    expect(thoughtBounds!.y).toBeGreaterThanOrEqual(splashBounds!.y);
    expect(skipBounds!.y + skipBounds!.height).toBeLessThanOrEqual(568);

    await splash.getByRole('button', { name: 'Skip welcome screen' }).click();
    await expect(splash).toBeHidden();
    await expect(page.locator('#main-content')).toHaveCSS('visibility', 'visible');
    await expect(page.getByRole('dialog', { name: 'AirNest dashboard guide' })).toHaveCount(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('status', { name: 'AirNest clean-air welcome' })).toBeVisible();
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
        .getByText(/• \d{1,2}:\d{2} (AM|PM)/)
        .first(),
    ).toBeVisible();
    expect(hydrationErrors).toEqual([]);
  });

  test('auto-opens and scrolls the guide on page load for desktop and mobile', async ({ page }) => {
    const viewports = [
      { width: 1280, height: 900 },
      { width: 375, height: 812 },
    ];
    for (let index = 0; index < viewports.length; index += 1) {
      const viewport = viewports[index];
      await page.setViewportSize(viewport);
      await page.goto('/?tour-first-visit=1', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
      await expect(page.locator('html')).toHaveAttribute('data-theme', /dark|light/);
      const dialog = page.getByRole('dialog', { name: 'AirNest dashboard guide' });
      await expect(dialog).toBeVisible({ timeout: 20000 });
      await expect(dialog.getByText('Daily Action')).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 })
        .toBeGreaterThan(0);
      await expect
        .poll(() =>
          page.locator('#daily-toolkit-heading').evaluate((el) => el.getBoundingClientRect().top),
        )
        .toBeGreaterThanOrEqual(0);
      await expect
        .poll(() =>
          page.locator('#daily-toolkit-heading').evaluate((el) => el.getBoundingClientRect().top),
        )
        .toBeLessThan(180);

      await dialog.getByRole('button', { name: 'Skip Tour' }).click();
      await expect(dialog).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('airnest_daily_action_seen'))).toBe(
        'true',
      );
      if (index === 0) {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('dialog', { name: 'AirNest dashboard guide' })).toBeVisible({
          timeout: 20000,
        });
        await page
          .getByRole('dialog', { name: 'AirNest dashboard guide' })
          .getByRole('button', { name: 'Skip Tour' })
          .click();
      }
      await page.getByRole('button', { name: 'Restart dashboard guide' }).click();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('Daily Action')).toBeVisible();
    }
  });

  test('right outdoor window card fits its content without overlapping the AI button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });

    const heroCards = page.locator('#hero .air-reveal-card');
    await expect(heroCards).toHaveCount(2);
    const leftCard = await heroCards.nth(0).boundingBox();
    const outdoorCard = await heroCards.nth(1).boundingBox();
    const aiButton = await page.getByRole('button', { name: 'Open AirNest AI Chat' }).boundingBox();

    if (!leftCard || !outdoorCard || !aiButton) {
      throw new Error('Hero cards or the AirNest AI button are not visible.');
    }
    expect(outdoorCard.height).toBeLessThan(leftCard.height);
    expect(outdoorCard.y + outdoorCard.height).toBeLessThan(aiButton.y);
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
      page
        .getByText(
          'Voice output uses the selected language when your device or configured TTS service has a matching voice.',
        )
        .first(),
    ).toBeVisible();
  });

  test('falls back to Hindi before English when the selected regional voice is unavailable', async ({
    page,
  }) => {
    await page.route('**/api/tts', (route) =>
      route.fulfill({
        status: 503,
        headers: {
          'content-type': 'application/json',
          'x-airnest-tts-offline': 'true',
        },
        body: JSON.stringify({ error: 'Offline for browser speech test.' }),
      }),
    );
    await page.addInitScript(() => {
      const speechLog: string[] = [];
      (window as Window & { __airnestSpeechLog?: string[] }).__airnestSpeechLog = speechLog;
      class MockSpeechSynthesisUtterance extends EventTarget {
        lang = '';
        voice: { lang: string; name: string; voiceURI: string } | null = null;
        rate = 1;
        pitch = 1;
        constructor(public text: string) {
          super();
        }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: MockSpeechSynthesisUtterance,
      });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [
            { lang: 'en-IN', name: 'English Natural', voiceURI: 'english-natural' },
            { lang: 'hi-IN', name: 'Hindi Natural', voiceURI: 'hindi-natural' },
          ],
          speak: (utterance: MockSpeechSynthesisUtterance) =>
            speechLog.push(`${utterance.lang}|${utterance.voice?.lang}`),
          cancel: () => {},
          pause: () => {},
          resume: () => {},
        },
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    const languageSelect = page
      .getByRole('combobox', {
        name: 'Select an Indian language for the city summary and voice input',
      })
      .first();
    await expect(languageSelect).toBeVisible();
    await page.waitForTimeout(1500);
    await languageSelect.selectOption('ta');
    await expect(languageSelect).toHaveValue('ta');
    await page.getByRole('button', { name: 'Read city update aloud in Tamil' }).first().click();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as Window & { __airnestSpeechLog?: string[] }).__airnestSpeechLog?.[0],
        ),
      )
      .toBe('ta-IN|hi-IN');
    await page.getByRole('button', { name: 'Stop reading aloud' }).first().click();
  });

  test('falls back to browser speech with the selected language when internal TTS is offline', async ({
    page,
  }) => {
    await page.route('**/api/tts', (route) =>
      route.fulfill({
        status: 503,
        headers: {
          'content-type': 'application/json',
          'x-airnest-tts-offline': 'true',
        },
        body: JSON.stringify({ error: 'Offline for browser speech test.' }),
      }),
    );
    await page.addInitScript(() => {
      class MockSpeechSynthesisUtterance extends EventTarget {
        lang = '';
        voice: { lang: string; name: string; voiceURI: string } | null = null;
        rate = 1;
        pitch = 1;
        constructor(public text: string) {
          super();
        }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: MockSpeechSynthesisUtterance,
      });
      const speechLog: {
        lang: string;
        voiceLang: string | null;
        text: string;
        rate: number;
        pitch: number;
      }[] = [];
      (
        window as Window & {
          __airnestSpeechLog?: {
            lang: string;
            voiceLang: string | null;
            text: string;
            rate: number;
            pitch: number;
          }[];
        }
      ).__airnestSpeechLog = speechLog;

      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () =>
            ['en-IN', 'hi-IN', 'mr-IN', 'ta-IN'].map((lang) => ({
              lang,
              name: `Test ${lang} Natural`,
              voiceURI: `test-${lang}`,
            })),
          speak: (utterance: SpeechSynthesisUtterance) => {
            speechLog.push({
              lang: utterance.lang,
              voiceLang: utterance.voice?.lang ?? null,
              text: utterance.text,
              rate: utterance.rate,
              pitch: utterance.pitch,
            });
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
      { code: 'hi', name: 'Hindi', lang: 'hi-IN', rate: 1, pitch: 1 },
      { code: 'mr', name: 'Marathi', lang: 'mr-IN', rate: 1, pitch: 1 },
      { code: 'en', name: 'English', lang: 'en-IN', rate: 1, pitch: 1 },
      { code: 'ta', name: 'Tamil', lang: 'ta-IN', rate: 0.92, pitch: 1 },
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
                window as Window & {
                  __airnestSpeechLog?: {
                    lang: string;
                    voiceLang: string | null;
                    text: string;
                    rate: number;
                    pitch: number;
                  }[];
                }
              ).__airnestSpeechLog?.at(-1)?.lang,
          ),
        )
        .toBe(language.lang);
      const speech = await page.evaluate(() =>
        (
          window as Window & {
            __airnestSpeechLog?: {
              lang: string;
              voiceLang: string | null;
              text: string;
              rate: number;
              pitch: number;
            }[];
          }
        ).__airnestSpeechLog?.at(-1),
      );
      expect(speech?.rate).toBeCloseTo(language.rate);
      expect(speech?.pitch).toBe(language.pitch);
      expect(speech?.voiceLang).toBe(language.lang);
      if (language.code === 'ta') {
        expect(speech?.text).toContain('air quality index');
        expect(speech?.text).toContain('degrees Celsius');
        expect(speech?.text).toContain('micrograms per cubic meter');
        expect(speech?.text).toContain('kilometers per hour');
      }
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
              window as Window & {
                __airnestSpeechLog?: {
                  lang: string;
                  text: string;
                  rate: number;
                  pitch: number;
                }[];
              }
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

  test('site language defaults to English and offers every scheduled language', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1500);
    const siteLanguage = page.getByLabel('Site language').first();
    await expect(siteLanguage).toHaveValue('en');
    await expect(siteLanguage.locator('option')).toHaveCount(24);
    await siteLanguage.selectOption('hi');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(page.locator('h1')).toContainText('आपके आसपास की हवा');

    await siteLanguage.selectOption('ta');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta-IN');
    await expect(
      page.getByRole('navigation', { name: 'Primary Navigation' }).getByRole('link', {
        name: 'நேரலை காற்று',
      }),
    ).toBeVisible();
    await page.locator('#daily-toolkit').scrollIntoViewIfNeeded();
    await expect(page.locator('#daily-toolkit-heading')).toContainText('காலை எச்சரிக்கைகள், பட்டியல்');
    await expect(page.getByRole('heading', { name: 'ஒலி சுருக்கம்' })).toBeVisible();
    await expect(
      page
        .getByRole('combobox', {
          name: 'Select an Indian language for the city summary and voice input',
        })
        .first(),
    ).toHaveValue('en');
  });

  test('scheduled browser alerts fire once after permission is granted', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.removeItem('airnest-daily-v1');
      window.localStorage.removeItem('airnest-daily-reminder-target-epoch-ms');
      window.localStorage.removeItem('airnest-daily-reminder-delivered-epoch-ms');
      window.localStorage.removeItem('airnest-daily-reminder-schedule');
      const notificationLog: { title: string; body: string }[] = [];
      const permissionRequests: number[] = [];
      (
        window as Window & {
          __airnestNotificationLog?: { title: string; body: string }[];
          __airnestPermissionRequests?: number[];
          __airnestReminderTarget?: number;
          __airnestWorkerRegistrations?: number;
          __airnestNotificationOptions?: NotificationOptions[];
          __airnestNotificationConstructions?: number;
        }
      ).__airnestNotificationLog = notificationLog;
      (window as Window & { __airnestWorkerRegistrations?: number }).__airnestWorkerRegistrations =
        0;
      (
        window as Window & { __airnestNotificationOptions?: NotificationOptions[] }
      ).__airnestNotificationOptions = [];
      (
        window as Window & { __airnestNotificationConstructions?: number }
      ).__airnestNotificationConstructions = 0;
      (
        window as Window & {
          __airnestPermissionRequests?: number[];
        }
      ).__airnestPermissionRequests = permissionRequests;

      class MockNotification {
        static permission: NotificationPermission = 'default';

        static async requestPermission() {
          permissionRequests.push(1);
          MockNotification.permission = 'granted';
          return 'granted' as NotificationPermission;
        }

        constructor(title: string, options?: NotificationOptions) {
          const state = window as Window & { __airnestNotificationConstructions?: number };
          state.__airnestNotificationConstructions =
            (state.__airnestNotificationConstructions ?? 0) + 1;
          notificationLog.push({ title, body: options?.body ?? '' });
        }
      }

      Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 1 });
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        value: MockNotification,
      });
      const registration = {
        active: {
          postMessage: (message: { schedule?: { targetEpochMs: number } }) => {
            (
              window as Window & {
                __airnestReminderTarget?: number;
              }
            ).__airnestReminderTarget = message.schedule?.targetEpochMs;
          },
        },
        getNotifications: async () => [],
        showNotification: async (title: string, options?: NotificationOptions) => {
          notificationLog.push({ title, body: options?.body ?? '' });
          (
            window as Window & { __airnestNotificationOptions?: NotificationOptions[] }
          ).__airnestNotificationOptions?.push(options ?? {});
        },
      };
      Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
          register: async () => {
            const state = window as Window & { __airnestWorkerRegistrations?: number };
            state.__airnestWorkerRegistrations = (state.__airnestWorkerRegistrations ?? 0) + 1;
            return registration;
          },
          getRegistration: async () => registration,
          ready: Promise.resolve(registration),
        },
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    const timeGroup = page.getByRole('group', {
      name: 'Daily morning alert notification time',
    });
    const notifyButton = page.getByRole('button', { name: 'Notify Me' });
    await expect(notifyButton).toBeVisible();
    await page.getByRole('button', { name: 'Test Notification' }).click();
    await expect(page.getByRole('status')).toHaveText('Reminder delivered!');
    const reminderBanner = page.getByRole('alert').filter({ hasText: 'Reminder delivered!' });
    await expect(reminderBanner).toBeVisible();
    await reminderBanner.getByRole('button', { name: 'Dismiss reminder alert' }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as Window & { __airnestPermissionRequests?: number[] })
              .__airnestPermissionRequests?.length ?? 0,
        ),
      )
      .toBe(1);
    const workerState = await page.evaluate(() => ({
      registrations: (window as Window & { __airnestWorkerRegistrations?: number })
        .__airnestWorkerRegistrations,
      options: (window as Window & { __airnestNotificationOptions?: NotificationOptions[] })
        .__airnestNotificationOptions?.[0],
      notificationConstructions: (
        window as Window & { __airnestNotificationConstructions?: number }
      ).__airnestNotificationConstructions,
    }));
    expect(workerState.registrations).toBe(0);
    expect(workerState.notificationConstructions).toBe(0);
    expect(workerState.options).toMatchObject({
      badge: '/icons/icon-192.svg',
      icon: '/icons/icon-192.svg',
      renotify: true,
      tag: 'airnest-test',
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

    await timeGroup.getByLabel('Alert hour').selectOption('12');
    await timeGroup.getByLabel('Alert minute').selectOption('00');
    await timeGroup.getByLabel('Alert AM or PM').selectOption('AM');
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('airnest-daily-v1') ?? '{}').state?.alertNotifyTime,
        ),
      )
      .toBe('00:00');
    await timeGroup.getByLabel('Alert AM or PM').selectOption('PM');
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('airnest-daily-v1') ?? '{}').state?.alertNotifyTime,
        ),
      )
      .toBe('12:00');

    const now = new Date();
    const hour24 = now.getHours();
    const hour12 = hour24 % 12 || 12;
    await timeGroup.getByLabel('Alert hour').selectOption(String(hour12));
    await timeGroup
      .getByLabel('Alert minute')
      .selectOption(String(now.getMinutes()).padStart(2, '0'));
    await timeGroup.getByLabel('Alert AM or PM').selectOption(hour24 >= 12 ? 'PM' : 'AM');
    await notifyButton.click();
    await expect(page.getByRole('status')).toHaveText('Reminder delivered!');
    const reminderState = await page.evaluate(() => ({
      target: Number(localStorage.getItem('airnest-daily-reminder-target-epoch-ms')),
      delivered: Number(localStorage.getItem('airnest-daily-reminder-delivered-epoch-ms')),
      schedule: JSON.parse(localStorage.getItem('airnest-daily-reminder-schedule') ?? '{}'),
      workerTarget: (window as Window & { __airnestReminderTarget?: number })
        .__airnestReminderTarget,
    }));
    expect(reminderState.schedule.active).toBe(true);
    expect(reminderState.schedule.hour).toBe(hour12);
    expect(reminderState.schedule.minute).toBe(now.getMinutes());
    expect(reminderState.schedule.period).toBe(hour24 >= 12 ? 'PM' : 'AM');
    expect(reminderState.target).toBeGreaterThan(Date.now());
    expect(reminderState.delivered).toBeGreaterThan(0);
    expect(reminderState.workerTarget).toBe(reminderState.target);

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
      .toBe(2);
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

  test('community standings use the checklist score and real local member entries', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const community = page.locator('#community');
    await expect(community).toBeVisible({ timeout: 20000 });
    await community.scrollIntoViewIfNeeded();

    await expect(community).toContainText('Group: Not set up');
    await page.waitForTimeout(1500);
    await expect(community).not.toContainText(/Sharma Family|Sunrise RWA|Mehta Family|Iyer Family/);
    const familyNameInput = community.getByLabel('Your family or user name');
    await familyNameInput.fill('Kaur Household');
    await expect(familyNameInput).toHaveValue('Kaur Household');
    await community.getByRole('button', { name: 'Create a new group' }).click();
    await expect(community).toContainText(/Group: NEST-\d{3}/);

    await community.getByLabel('Group member name').fill('Patel Home');
    await community.getByLabel('Member clean-air points').fill('35');
    await community.getByLabel('Member checklist streak').fill('3');
    await community.getByRole('button', { name: 'Add member' }).click();
    await expect(community.getByTestId('community-members-list')).toContainText('Patel Home');

    const checklist = page.locator('#daily-toolkit');
    await checklist.scrollIntoViewIfNeeded();
    await checklist.getByRole('checkbox').first().click();
    await community.scrollIntoViewIfNeeded();
    await expect(community.getByTestId('community-own-standing')).toContainText('Kaur Household');
    await expect(community.getByTestId('community-own-standing')).toContainText('10 pts');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#community')).toContainText('Patel Home');
    await expect(page.locator('#community')).toContainText('Kaur Household');
  });

  test('one calendar clash card remains and uses responsive 12-hour manual time fields', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const toolkit = page.locator('#daily-toolkit');
    await expect(toolkit).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('heading', { name: '48h Outdoor Clash Check' })).toHaveCount(1);
    await toolkit.getByRole('button', { name: "Don't have an .ics file? Check one time" }).click();

    const form = toolkit.getByTestId('d4-manual-check-form');
    await expect(form.getByLabel('Event date')).toBeVisible();
    await expect(form.getByLabel('Event hour')).toBeVisible();
    await expect(form.getByLabel('AM or PM')).toBeVisible();
    const controls = await Promise.all(
      ['Event name', 'Event date', 'Event hour', 'AM or PM'].map(async (label) =>
        form.getByLabel(label).boundingBox(),
      ),
    );
    expect(controls.every((box) => box && box.width > 0 && box.height > 0)).toBe(true);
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
    const manualTime = await page.evaluate(() => {
      const date = new Date(Date.now() + 4 * 60 * 60_000);
      const pad = (part: number) => String(part).padStart(2, '0');
      const hour = date.getHours();
      return {
        date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        hour: String(hour % 12 || 12),
        minute: String(date.getMinutes()),
        period: hour >= 12 ? 'PM' : 'AM',
      };
    });
    await manualForm.getByLabel('Event date').fill(manualTime.date);
    await manualForm.getByLabel('Event hour').fill(manualTime.hour);
    await manualForm.getByLabel('Event minute').fill(manualTime.minute);
    await manualForm.getByLabel('AM or PM').selectOption(manualTime.period);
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
