import app from './app';
import env from './config/env';
import sequelize from './config/database';
const logger = require('./utils/logger');

const PORT = env.PORT || 5001;

async function startServer(): Promise<void> {
  const maxRetries = 5;
  let retries = 0;

  while (retries < maxRetries) {
    try {
      await sequelize.authenticate();
      console.log(`Base de données (${sequelize.getDialect()}) connectée avec succès`);
      break;
    } catch (err) {
      retries++;
      console.log(`Tentative de connexion (${sequelize.getDialect()}) ${retries}/${maxRetries}...`);
      logger.error(`Erreur de connexion (${sequelize.getDialect()})`, err);
      if (retries >= maxRetries) {
        logger.error(`Impossible de se connecter à la base après ${maxRetries} tentatives`);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  app.listen(PORT, () => {
    console.log(`🚀 Serveur backend TypeScript démarré sur le port ${PORT} (${env.NODE_ENV})`);
  });
}

startServer();
