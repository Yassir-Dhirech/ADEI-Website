import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';

export type GuestClassLevel = 'CP1' | 'CP2' | '1A' | '2A' | '3A';
export type GuestApplicationStatus = 'pending' | 'active' | 'rejected';

export class GuestClubApplication extends Model {
  declare id: number;
  declare clubId: number;
  declare filiereId: number;
  declare classLevel: GuestClassLevel;
  declare firstName: string;
  declare lastName: string;
  declare phone: string;
  declare motivation: string;
  declare requestedPosition: 'member' | 'bureau';
  declare academicYear: string;
  declare status: GuestApplicationStatus;
  declare consentedAt: Date;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

GuestClubApplication.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clubId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'clubs', key: 'id' },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  filiereId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'filieres', key: 'id' },
    onUpdate: 'CASCADE',
    onDelete: 'RESTRICT'
  },
  classLevel: { type: DataTypes.STRING(3), allowNull: false },
  firstName: { type: DataTypes.STRING(80), allowNull: false },
  lastName: { type: DataTypes.STRING(80), allowNull: false },
  phone: { type: DataTypes.STRING(20), allowNull: false },
  motivation: { type: DataTypes.STRING(1200), allowNull: false },
  requestedPosition: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'member' },
  academicYear: { type: DataTypes.STRING(20), allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
  consentedAt: { type: DataTypes.DATE, allowNull: false },
  createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
}, {
  sequelize,
  tableName: 'guest_club_applications',
  timestamps: true,
  indexes: [
    { fields: ['clubId', 'status', 'createdAt'] },
    { fields: ['clubId', 'phone', 'academicYear'] }
  ]
});

export default GuestClubApplication;
