import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export type OtpPurpose = 'register' | 'reset';

export interface OtpAttributes {
  id: number;
  email: string;
  code: string;
  purpose: OtpPurpose;
  expires_at: Date;
  verified: boolean;
  attempts?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export type OtpCreationAttributes = Optional<OtpAttributes, 'id' | 'verified' | 'attempts'>;

export class Otp extends Model<OtpAttributes, OtpCreationAttributes> implements OtpAttributes {
  declare id: number;
  declare email: string;
  declare code: string;
  declare purpose: OtpPurpose;
  declare expires_at: Date;
  declare verified: boolean;
  declare attempts: number;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

Otp.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    email: { type: DataTypes.STRING(255), allowNull: false },
    code: { type: DataTypes.STRING(255), allowNull: false },
    purpose: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: [['register', 'reset']] } },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    verified: { type: DataTypes.BOOLEAN, defaultValue: false },
    attempts: { type: DataTypes.INTEGER, defaultValue: 0, allowNull: false }
  },
  {
    sequelize,
    tableName: 'otps',
    timestamps: true
  }
);

export default Otp;
