import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export type DriveReportStatus = 'open' | 'resolved' | 'dismissed';

export interface DriveLinkReportAttributes {
  id: number;
  filiereId: number;
  level: string;
  label: string;
  url: string;
  semester?: string | null;
  module?: string | null;
  reason?: string | null;
  reportedBy?: number | null;
  status: DriveReportStatus;
  resolvedBy?: number | null;
  resolvedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type DriveLinkReportCreationAttributes = Optional<
  DriveLinkReportAttributes,
  'id' | 'semester' | 'module' | 'reason' | 'reportedBy' | 'status' | 'resolvedBy' | 'resolvedAt'
>;

export class DriveLinkReport
  extends Model<DriveLinkReportAttributes, DriveLinkReportCreationAttributes>
  implements DriveLinkReportAttributes {
  declare id: number;
  declare filiereId: number;
  declare level: string;
  declare label: string;
  declare url: string;
  declare semester: string | null;
  declare module: string | null;
  declare reason: string | null;
  declare reportedBy: number | null;
  declare status: DriveReportStatus;
  declare resolvedBy: number | null;
  declare resolvedAt: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

DriveLinkReport.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    filiereId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'filieres', key: 'id' }
    },
    level: { type: DataTypes.STRING(30), allowNull: false },
    label: { type: DataTypes.STRING(255), allowNull: false },
    url: { type: DataTypes.STRING(1000), allowNull: false },
    semester: { type: DataTypes.STRING(50), allowNull: true },
    module: { type: DataTypes.STRING(150), allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: true },
    reportedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' }
    },
    status: {
      type: DataTypes.ENUM('open', 'resolved', 'dismissed'),
      allowNull: false,
      defaultValue: 'open'
    },
    resolvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' }
    },
    resolvedAt: { type: DataTypes.DATE, allowNull: true }
  },
  {
    sequelize,
    tableName: 'drive_link_reports',
    timestamps: true,
    indexes: [
      { fields: ['filiereId'] },
      { fields: ['status'] }
    ]
  }
);

export default DriveLinkReport;
