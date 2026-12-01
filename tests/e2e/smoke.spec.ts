import { expect, test } from '@playwright/test';

test.describe('AirNest Smoke Suite', () => {
  test('renders hero without Three.js errors, toggles Demo AQI 380, and scrolls smoothly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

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

    // Verify Why? popover opens via Portal without clipping
    await page.getByRole('button', { name: 'Why: PM2.5 in Plain Language' }).click();
    await expect(page.getByRole('dialog', { name: 'PM2.5 in Plain Language' })).toBeVisible();
    await page.getByRole('button', { name: 'Close explanation' }).click();

    // Verify Inhaled Dose Meter & Home Air Twin signature sections
    await page.locator('#dose-meter').scrollIntoViewIfNeeded();
    await expect(page.getByText('Family Inhaled Dose Meter')).toBeVisible();

    await page.locator('#home-twin').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Home Air Twin' })).toBeVisible();

    // Verify Smog Replay & Calendar Auto-Shield & Mohalla Mesh render cleanly
    await page.locator('#smog-replay').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Smog Replay' })).toBeVisible();

    await page.locator('#calendar-shield').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Calendar Auto-Shield' })).toBeVisible();

    await page.locator('#mohalla-mesh').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: /Mohalla Mesh/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in map' })).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Zoom in map' }).click();
    await page.getByRole('button', { name: 'Satellite' }).click();
    await page.getByRole('button', { name: 'Map', exact: true }).click();

    // Check Indoor Air Lab section renders interactive hotspot buttons
    await page.locator('#indoor-lab').scrollIntoViewIfNeeded();
    await expect(page.getByText('DIY Corsi-Rosenthal Build Guide')).toBeVisible();

    // Check Impact Simulator section
    await page.locator('#simulator').scrollIntoViewIfNeeded();
    await expect(page.getByText(/Cigarette-Eq Avoided/i)).toBeVisible();

    // Switch locale to Hinglish and back to EN
    await page.getByRole('button', { name: 'Hinglish' }).click();
    await expect(page.getByText(/Aapke Aaspaas Ki Hawa/i)).toBeVisible();
    await page.getByRole('button', { name: 'EN', exact: true }).click();

    expect(pageErrors).toEqual([]);
  });

  test('navigates to /brief and /assistant routes and receives AI action card', async ({
    page,
  }) => {
    await page.goto('/brief');
    await expect(page.getByText(/AirNest One-Tap Family Safety Brief/i)).toBeVisible();
    await page.getByRole('button', { name: /GenAI Summary/i }).click();
    await expect(page.getByText(/GenAI Personalized Daily Summary/i)).toBeVisible({ timeout: 15000 });

    await page.goto('/assistant');
    const input = page.getByRole('textbox', { name: /Ask AirNest AI/i });
    await expect(input).toBeVisible();
    await input.fill('Which mask should I buy?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByText(/N95 \/ FFP2/i).first()).toBeVisible();
    await expect(page.getByText(/Engine:/i).first()).toBeVisible();
  });
});
