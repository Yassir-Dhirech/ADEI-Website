import { expect, test } from '@playwright/test';

test.describe('Inscription événement (/news?tab=events)', () => {
  test('affiche le modal, conserve Google Agenda sans export .ics et valide une inscription invité', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('adei_intro_last_seen_at', String(Date.now()));
    });

    let registrationPayload: Record<string, unknown> | null = null;

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false }) });
    });

    await page.route('**/api/news**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    // Generic /api/events route registered FIRST so specific sub-routes below take priority
    await page.route('**/api/events**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 42,
              title: 'Forum ADEI 2026',
              description: 'Rencontre étudiants-entreprises à l’ENSA Fès.',
              date: '2099-05-15',
              time: '10:00',
              location: 'Amphi A',
              category: 'Forum Entreprises',
              organizer: 'ADEI',
              status: 'approved',
              registrationsCount: 12
            }
          ]
        })
      });
    });

    await page.route('**/api/events/42/photos', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.route('**/api/events/42/register-guest', async (route) => {
      registrationPayload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { count: 13 } })
      });
    });

    await page.goto('/news?tab=events');

    const sortSelect = page.locator('#feed-sort');
    await sortSelect.selectOption('organizer');
    await expect(page.getByRole('button', { name: /Ordre décroissant/i })).toBeVisible();
    await page.getByRole('button', { name: /Ordre décroissant/i }).click();
    await expect(page.getByRole('button', { name: /Ordre croissant/i })).toBeVisible();
    await page.getByRole('button', { name: /Réinitialiser le tri/i }).click();
    await expect(sortSelect).toHaveValue('date');
    await expect(page.getByRole('button', { name: /Ordre décroissant/i })).toBeVisible();
    await page.getByText('Forum ADEI 2026').first().click();

    await expect(page.getByRole('link', { name: /Ajouter à Google Agenda/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Calendrier \(\.ics\)/i })).toHaveCount(0);

    await page.locator('#guest-name').fill('Karim Benali');
    await page.locator('#guest-email').fill('karim@usmba.ac.ma');
    await page.locator('#guest-phone').fill('0612345678');
    await page.locator('#guest-cndp-consent').check();
    await page.getByRole('button', { name: /Valider mon inscription/i }).click();

    await expect.poll(() => registrationPayload).toMatchObject({
      guestName: 'Karim Benali',
      guestEmail: 'karim@usmba.ac.ma',
      guestPhone: '0612345678'
    });
  });
});
