import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';

export interface RateLimitAttributes {
  key: string;
  hits: number;
  resetAt: Date;
}

export class RateLimit extends Model<RateLimitAttributes> implements RateLimitAttributes {
  declare key: string;
  declare hits: number;
  declare resetAt: Date;
}

RateLimit.init(
  {
    key: {
      type: DataTypes.STRING(255),
      primaryKey: true,
      allowNull: false
    },
    hits: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    resetAt: {
      type: DataTypes.DATE,
      allowNull: false
    }
  },
  {
    sequelize,
    tableName: 'rate_limits',
    timestamps: false,
    indexes: [
      {
        fields: ['resetAt'],
        name: 'idx_rate_limits_reset_at'
      }
    ]
  }
);

export default RateLimit;
