import { Sequelize } from 'sequelize';
// @ts-ignore
import pg from 'pg';
import env from './env';

const isSslEnabled =
  process.env.DB_SSL === 'true' ||
  Boolean(env.DATABASE_URL && !env.DB.host.includes('localhost') && !env.DB.host.includes('127.0.0.1')) ||
  (env.isProduction && !env.DB.host.includes('localhost') && !env.DB.host.includes('postgres'));

const dialectOptions =
  env.DB.dialect === 'postgres' && isSslEnabled
    ? { ssl: { require: true, rejectUnauthorized: false } }
    : {};

const sequelize = env.DATABASE_URL
  ? new Sequelize(env.DATABASE_URL, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: false,
      dialectOptions,
      pool: {
        max: 2,
        min: 0,
        acquire: 30000,
        idle: 10000
      },
      define: {
        timestamps: true,
        underscored: false,
        freezeTableName: true
      }
    })
  : new Sequelize({
      dialect: env.DB.dialect,
      dialectModule: env.DB.dialect === 'postgres' ? pg : undefined,
      host: env.DB.host,
      port: env.DB.port,
      database: env.DB.name,
      username: env.DB.user,
      password: env.DB.password,
      logging: false,
      dialectOptions,
      pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000
      },
      define: {
        timestamps: true,
        underscored: false,
        freezeTableName: true
      }
    });

export = sequelize;