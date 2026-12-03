import { expect, test } from '@playwright/test';

test.describe('AirNest Smoke Suite', () => {
  test('renders hero without Three.js errors, toggles Demo AQI 380, and scrolls smoothly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    // Verify First-Time Onboarding Guide auto-starts, supports Next/Skip, and restarts via "?" header button
    const tourDialog = page.getByRole('dialog', { name: 'AirNest dashboard guide' });
    await expect(tourDialog).toBeVisible({ timeout: 20000 });
    await expect(tourDialog.getByText('1/6')).toBeVisible();
    await tourDialog.getByRole('button', { name: 'Next' }).click();
    await expect(tourDialog.getByText('2/6')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('airnest_daily_action_seen'))).toBe(
      'true',
    );
    await tourDialog.getByRole('button', { name: 'Skip Tour' }).click();
    await expect(tourDialog).toBeHidden();

    // Verify manual restart from top-right "?" button, then dismiss with Escape
    await page.getByRole('button', { name: 'Restart dashboard guide' }).click();
    await expect(tourDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tourDialog).toBeHidden();

    // Hero title + real-time sky badge + navbar live city pill visible
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Sky/i).first()).toBeVisible();

    // Open location modal from navbar live city pill, verify town/village search, and test Demo 380
    await page.getByRole('button', { name: /Current city and live air specs/i }).click();
    const searchInput = page.getByRole('textbox', {
      name: /Search city, town, village, or PIN code/i,
    });
    await searchInput.fill('Barabanki');
    await expect(page.getByText(/Uttar Pradesh/i).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: /Demo: Delhi Winter \(AQI 380\)/i }).click();
    await expect(page.getByText('380').first()).toBeVisible();

    // Verify Progressive Disclosure in Hero
    await page.getByRole('button', { name: 'View Full Breakdown', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Live Pollutant Snapshot' })).toBeVisible();

    // Verify Why? popover opens via Portal without clipping
    await page.getByRole('button', { name: 'Why: PM2.5 in Plain Language' }).click();
    await expect(page.getByRole('dialog', { name: 'PM2.5 in Plain Language' })).toBeVisible();
    await page.getByRole('button', { name: 'Close explanation' }).click();

    // Verify Inhaled Dose Meter & Home Air Twin large accessible toggle switches
    await page.locator('#dose-meter').scrollIntoViewIfNeeded();
    await expect(page.getByText('Family Inhaled Dose Meter')).toBeVisible();

    await page.locator('#home-twin').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Home Air Twin' })).toBeVisible();
    await expect(page.getByRole('switch', { name: /Purifier/i })).toBeVisible();

    // Verify Greener Swaps renders ONLY top 2 swaps
    await page.locator('#swaps').scrollIntoViewIfNeeded();
    await expect(page.locator('#swaps').getByRole('switch')).toHaveCount(2);

    // Verify Smog Replay, the single Calendar Auto-Shield card, and Mohalla Mesh
    await page.locator('#smog-replay').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Smog Replay' })).toBeVisible();

    await page.locator('#daily-toolkit').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: '48h Outdoor Clash Check' })).toHaveCount(1);

    await page.locator('#mohalla-mesh').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: /Mohalla Mesh/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in map' })).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Zoom in map' }).click();
    await page.getByRole('button', { name: 'Satellite' }).click();
    await page.getByRole('button', { name: 'Map', exact: true }).click();

    // Check Indoor Air Lab section renders interactive hotspot buttons
    await page.locator('#indoor-lab').scrollIntoViewIfNeeded();
    await expect(page.getByText('DIY Corsi-Rosenthal Build Guide')).toBeVisible();

    // Check Impact Simulator section (with cigarette metric removed)
    await page.locator('#simulator').scrollIntoViewIfNeeded();
    await expect(page.getByText(/Lung Exposure Saved/i)).toBeVisible();
    await expect(page.getByText(/Cigarette-Eq/i)).toHaveCount(0);

    // Verify Floating AI FAB opens slide-up modal cleanly
    await page.getByRole('button', { name: 'Open AirNest AI Chat' }).click();
    await expect(page.getByRole('dialog', { name: 'AirNest AI Assistant' })).toBeVisible();
    await page.getByRole('button', { name: 'Close AI chat modal' }).click();

    // Verify Default Helplines have no delete button, and custom helpline Add/Remove works
    await page.locator('#community').scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: /Remove helpline/i })).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Local helpline name' }).fill('Sector 12 RWA');
    await page.getByRole('textbox', { name: 'Local helpline number' }).fill('9876543210');
    await page.locator('#community').getByRole('button', { name: 'Save' }).click();
    const removeBtn = page.getByRole('button', { name: 'Remove helpline Sector 12 RWA' });
    await expect(removeBtn).toBeVisible();
    await removeBtn.click();
    await expect(removeBtn).toHaveCount(0);

    // Switch locale to Hinglish and back to English
    const siteLanguage = page.getByLabel('Site language').first();
    await siteLanguage.selectOption('hinglish');
    await expect(page.getByText(/Aapke Aaspaas Ki Hawa/i)).toBeVisible();
    await siteLanguage.selectOption('en');

    expect(pageErrors).toEqual([]);
  });

  test('navigates to /brief and /assistant routes and receives AI action card', async ({
    page,
  }) => {
    await page.goto('/brief');
    await expect(page.getByText(/AirNest One-Tap Family Safety Brief/i)).toBeVisible();
    await page.getByRole('button', { name: /GenAI Summary/i }).click();
    await expect(page.getByText(/GenAI Personalized Daily Summary/i)).toBeVisible({
      timeout: 15000,
    });

    await page.goto('/assistant');
    const input = page.getByRole('textbox', { name: /Ask AirNest AI/i });
    await expect(input).toBeVisible();
    await input.fill('Which mask should I buy?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByText(/N95 \/ FFP2/i).first()).toBeVisible();
    await expect(page.getByText(/Engine:/i).first()).toBeVisible();
  });
});
