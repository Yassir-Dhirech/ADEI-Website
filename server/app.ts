import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import env from './config/env';
import sequelize from './config/database';
import { UPLOAD_DIR } from './config/upload';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorHandler';
import { csrfProtection, isAllowedOrigin } from './middleware/csrf';
import { securityHeaders } from './middleware/securityHeaders';

import filieresRoutes from './routes/filieres.routes';
import adeiMembersRoutes from './routes/adeiMembers.routes';
import partnersRoutes from './routes/partners.routes';
import clubsRoutes from './routes/clubs.routes';
import feedbacksRoutes from './routes/feedbacks.routes';
import authRoutes from './routes/auth.routes';
import usersRoutes from './routes/users.routes';
import newsRoutes from './routes/news.routes';
import eventsRoutes from './routes/events.routes';
import adeiRolesRoutes from './routes/adeiRoles.routes';
import academicRoutes from './routes/academic.routes';
import auditRoutes from './routes/audit.routes';
import ogRoutes from './routes/og.routes';
import searchRoutes from './routes/search.routes';
import cronRoutes from './routes/cron.routes';
import * as cronController from './controllers/cron.controller';

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);

if (process.env.TRUST_PROXY) {
  const hops = parseInt(process.env.TRUST_PROXY, 10);
  app.set('trust proxy', isNaN(hops) ? (process.env.TRUST_PROXY === 'true') : hops);
}

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    return callback(null, isAllowedOrigin(origin, true));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 200
}));

app.use(cookieParser());
app.use(csrfProtection);
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// Interception de sécurité : Si des erreurs de configuration existent sur Vercel, les afficher clairement
if (env.configErrors && env.configErrors.length > 0) {
  app.use((_req, res) => {
    res.status(500).json({
      success: false,
      error: 'CONFIGURATION_ERROR',
      message: 'Erreur de configuration des variables d\'environnement sur le serveur.',
      details: env.configErrors
    });
  });
}

app.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    name: 'ADEI ENSA Fès API',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

app.get('/health', async (_req, res) => {
  try {
    await sequelize.authenticate();
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      message: 'API ADEI is running',
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: 'Database unavailable',
      timestamp: new Date().toISOString()
    });
  }
});

app.use('/api', authRoutes);
app.use('/api/og', ogRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/cron', cronRoutes);
app.get('/api/unsubscribe', cronController.unsubscribeDigest);
app.post('/api/unsubscribe', cronController.unsubscribeDigest);
app.use('/api/news', newsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/clubs', clubsRoutes);
app.use('/api/feedbacks', feedbacksRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/adei-members', adeiMembersRoutes);
app.use('/api/filieres', filieresRoutes);
app.use('/api/partners', partnersRoutes);
app.use('/api/adei-roles', adeiRolesRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/audit', auditRoutes);

app.use(errorMiddleware);
app.use('*', notFoundMiddleware);

export = app;
