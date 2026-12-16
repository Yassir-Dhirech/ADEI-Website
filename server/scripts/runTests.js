/**
 * Lanceur de tests multi-plateforme (Windows / Linux / CI).
 * Garantit NODE_ENV=test, DB_NAME=adei_test et supprime DATABASE_URL du contexte enfant
 * pour empêcher tout test d'atteindre la base Neon de production.
 */
const { spawnSync } = require('child_process');
const path = require('path');

const jestBin = require.resolve('jest/bin/jest');
const childEnv = { ...process.env };
delete childEnv.DATABASE_URL;
childEnv.NODE_ENV = 'test';
// Ne jamais hériter du nom de la base applicative (p. ex. adei_pg) du conteneur.
// setup.js vérifie ensuite ce nom avant tout sync({ force: true }).
childEnv.DB_NAME = 'adei_test';

const args = ['--runInBand', '--forceExit', ...process.argv.slice(2)];
const result = spawnSync(process.execPath, ['--experimental-vm-modules', jestBin, ...args], {
  stdio: 'inherit',
  env: childEnv,
  cwd: path.resolve(__dirname, '..')
});

if (result.error) {
  console.error('[runTests error]:', result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
