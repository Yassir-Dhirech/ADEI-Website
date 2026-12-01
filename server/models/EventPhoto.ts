import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface EventPhotoAttributes {
  id: number;
  eventId: number;
  imageUrl: string;
  caption?: string | null;
  uploadedBy?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type EventPhotoCreationAttributes = Optional<
  EventPhotoAttributes,
  'id' | 'caption' | 'uploadedBy'
>;

export class EventPhoto
  extends Model<EventPhotoAttributes, EventPhotoCreationAttributes>
  implements EventPhotoAttributes {
  declare id: number;
  declare eventId: number;
  declare imageUrl: string;
  declare caption: string | null;
  declare uploadedBy: number | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

EventPhoto.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    eventId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'events', key: 'id' }
    },
    imageUrl: { type: DataTypes.STRING(1000), allowNull: false },
    caption: { type: DataTypes.STRING(500), allowNull: true },
    uploadedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' }
    }
  },
  {
    sequelize,
    tableName: 'event_photos',
    timestamps: true,
    indexes: [{ fields: ['eventId'] }]
  }
);

export default EventPhoto;
