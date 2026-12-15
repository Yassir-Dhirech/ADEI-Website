import { expect, test } from '@playwright/test';

test.describe('Authentification étudiante (/login)', () => {
  test('permet la connexion d’un étudiant et affiche l’erreur sur mauvais identifiants', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('adei_intro_last_seen_at', String(Date.now()));
    });

    let authenticated = false;
    let csrfHeader: string | undefined;
    const student = {
      id: 7,
      username: 'Sara El Amrani',
      email: 'sara@usmba.ac.ma',
      role: 'user',
      status: 'active',
      filiere: 'GI',
      classe: '2A'
    };

    await page.route('**/api/events**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.route('**/api/clubs/my-applications', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.route('**/api/users/me', async (route) => {
      if (authenticated) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: student }) });
      } else {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Non authentifié' } })
        });
      }
    });

    await page.route('**/api/login', async (route) => {
      csrfHeader = route.request().headers()['x-requested-with'];
      const payload = route.request().postDataJSON() as { email: string; password: string };
      if (payload.password === 'SecretPass123!') {
        authenticated = true;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { token: 'mock', user: student } }) });
      } else {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Email ou mot de passe incorrect' } })
        });
      }
    });

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();

    await page.locator('#login-email').fill('sara@usmba.ac.ma');
    await page.locator('#login-password').fill('WrongPassword!');
    await page.getByRole('button', { name: /Se connecter/i }).click();
    await expect(page.getByText('Email ou mot de passe incorrect').first()).toBeVisible();

    await page.locator('#login-password').fill('SecretPass123!');
    await page.getByRole('button', { name: /Se connecter/i }).click();

    await expect(page).toHaveURL(/\/profile$/);
    expect(csrfHeader).toBe('ADEI-Web');
  });
});
