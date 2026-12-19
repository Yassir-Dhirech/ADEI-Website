import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export type ProfileChangeValues = {
  username: string;
  phone: string | null;
  filiere: string | null;
  classe: string | null;
};

export interface ProfileChangeRequestAttributes {
  id: number;
  userId: number;
  proposedProfile: ProfileChangeValues;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: number | null;
  reviewedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProfileChangeRequestCreationAttributes = Optional<
  ProfileChangeRequestAttributes,
  'id' | 'status' | 'reviewedBy' | 'reviewedAt'
>;

export class ProfileChangeRequest extends Model<
  ProfileChangeRequestAttributes,
  ProfileChangeRequestCreationAttributes
> implements ProfileChangeRequestAttributes {
  declare id: number;
  declare userId: number;
  declare proposedProfile: ProfileChangeValues;
  declare status: 'pending' | 'approved' | 'rejected';
  declare reviewedBy: number | null;
  declare reviewedAt: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

ProfileChangeRequest.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  proposedProfile: { type: DataTypes.JSONB, allowNull: false },
  status: { type: DataTypes.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
  reviewedBy: { type: DataTypes.INTEGER, allowNull: true },
  reviewedAt: { type: DataTypes.DATE, allowNull: true }
}, {
  sequelize,
  tableName: 'profile_change_requests',
  timestamps: true
});

export default ProfileChangeRequest;
