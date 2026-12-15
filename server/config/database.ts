import { Sequelize } from 'sequelize';
// @ts-ignore
import pg from 'pg';
import env from './env';
import { postgresTls } from './postgresTls';

const tls = postgresTls({ url: env.DATABASE_URL, host: env.DB.host, production: env.isProduction });
const dialectOptions = env.DB.dialect === 'postgres' || env.DATABASE_URL ? tls.dialectOptions : {};
const sequelize = env.DATABASE_URL
  ? new Sequelize(tls.url!, {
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