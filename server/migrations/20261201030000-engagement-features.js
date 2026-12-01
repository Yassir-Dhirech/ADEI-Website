'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const feedbackDesc = await queryInterface.describeTable('feedbacks');
    if (!feedbackDesc.status) {
      await queryInterface.addColumn('feedbacks', 'status', {
        type: Sequelize.ENUM('received', 'in_progress', 'answered'),
        allowNull: false,
        defaultValue: 'received'
      });
    }
    if (!feedbackDesc.adminResponse) {
      await queryInterface.addColumn('feedbacks', 'adminResponse', {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
    if (!feedbackDesc.answeredAt) {
      await queryInterface.addColumn('feedbacks', 'answeredAt', {
        type: Sequelize.DATE,
        allowNull: true
      });
    }

    const tables = await queryInterface.showAllTables();

    if (!tables.includes('drive_link_reports')) {
      await queryInterface.createTable('drive_link_reports', {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true
        },
        filiereId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'filieres', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        level: {
          type: Sequelize.STRING(30),
          allowNull: false
        },
        label: {
          type: Sequelize.STRING(255),
          allowNull: false
        },
        url: {
          type: Sequelize.STRING(1000),
          allowNull: false
        },
        semester: {
          type: Sequelize.STRING(50),
          allowNull: true
        },
        module: {
          type: Sequelize.STRING(150),
          allowNull: true
        },
        reason: {
          type: Sequelize.TEXT,
          allowNull: true
        },
        reportedBy: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL'
        },
        status: {
          type: Sequelize.ENUM('open', 'resolved', 'dismissed'),
          allowNull: false,
          defaultValue: 'open'
        },
        resolvedBy: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL'
        },
        resolvedAt: {
          type: Sequelize.DATE,
          allowNull: true
        },
        createdAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW')
        },
        updatedAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW')
        }
      });

      await queryInterface.addIndex('drive_link_reports', ['filiereId']);
      await queryInterface.addIndex('drive_link_reports', ['status']);
    }

    if (!tables.includes('event_photos')) {
      await queryInterface.createTable('event_photos', {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true
        },
        eventId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'events', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        imageUrl: {
          type: Sequelize.STRING(1000),
          allowNull: false
        },
        caption: {
          type: Sequelize.STRING(500),
          allowNull: true
        },
        uploadedBy: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL'
        },
        createdAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW')
        },
        updatedAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW')
        }
      });

      await queryInterface.addIndex('event_photos', ['eventId']);
    }
  },

  async down(queryInterface) {
    const tables = await queryInterface.showAllTables();
    if (tables.includes('event_photos')) {
      await queryInterface.dropTable('event_photos');
    }
    if (tables.includes('drive_link_reports')) {
      await queryInterface.dropTable('drive_link_reports');
    }

    const feedbackDesc = await queryInterface.describeTable('feedbacks');
    if (feedbackDesc.answeredAt) await queryInterface.removeColumn('feedbacks', 'answeredAt');
    if (feedbackDesc.adminResponse) await queryInterface.removeColumn('feedbacks', 'adminResponse');
    if (feedbackDesc.status) await queryInterface.removeColumn('feedbacks', 'status');

    try {
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_feedbacks_status";');
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_drive_link_reports_status";');
    } catch {
      // ignore on non-Postgres
    }
  }
};
