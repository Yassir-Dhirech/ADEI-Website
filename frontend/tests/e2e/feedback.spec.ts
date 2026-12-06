import { expect, test } from '@playwright/test';

test.describe('Boîte à idées & réalisations (/feedbacks)', () => {
  test('affiche "Vous avez demandé, nous l’avons fait" et permet d’envoyer un feedback', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('adei_intro_last_seen_at', String(Date.now()));
    });

    let submittedPayload: Record<string, unknown> | null = null;

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false }) });
    });

    // Generic feedbacks route FIRST so specific sub-routes below take priority
    await page.route('**/api/feedbacks**', async (route) => {
      if (route.request().method() === 'POST') {
        submittedPayload = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { id: 205, ...submittedPayload, status: 'received', createdAt: new Date().toISOString() }
          })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [
              {
                id: 101,
                name: 'Yassir D.',
                type: 'recommandation',
                message: 'Ajouter des prises électriques dans la salle de lecture.',
                status: 'answered',
                adminResponse: '20 multiprises installées au bloc B.',
                isPublished: true,
                createdAt: '2026-11-10T10:00:00.000Z'
              }
            ]
          })
        });
      }
    });

    await page.route('**/api/feedbacks/achievements', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 101,
              name: 'Yassir D.',
              type: 'recommandation',
              message: 'Ajouter des prises électriques dans la salle de lecture.',
              status: 'answered',
              adminResponse: '20 multiprises installées au bloc B.',
              answeredAt: '2026-11-20T12:00:00.000Z',
              isPublished: true,
              createdAt: '2026-11-10T10:00:00.000Z'
            }
          ]
        })
      });
    });

    await page.route('**/api/feedbacks/likes-summary', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });

    await page.goto('/feedbacks');

    await expect(page.getByRole('heading', { name: /Vous avez demandé, nous l'avons fait/i })).toBeVisible();
    await expect(page.getByText('20 multiprises installées au bloc B.').first()).toBeVisible();

    await page.locator('form').getByRole('button', { name: 'Recommandation' }).click();
    await page.locator('#fb-name').fill('Amina K.');
    await page.locator('#fb-email').fill('amina@usmba.ac.ma');
    await page.locator('#fb-message').fill('Organiser un atelier préparatoire PFE pour les 3A.');
    await page.getByRole('button', { name: /Envoyer à l'ADEI/i }).click();

    await expect.poll(() => submittedPayload).toMatchObject({
      name: 'Amina K.',
      email: 'amina@usmba.ac.ma',
      type: 'recommandation'
    });
  });
});
