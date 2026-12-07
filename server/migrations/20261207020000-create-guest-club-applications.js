'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    if (tables.includes('guest_club_applications')) return;

    await queryInterface.createTable('guest_club_applications', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      clubId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clubs', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      filiereId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'filieres', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      classLevel: { type: Sequelize.STRING(3), allowNull: false },
      firstName: { type: Sequelize.STRING(80), allowNull: false },
      lastName: { type: Sequelize.STRING(80), allowNull: false },
      phone: { type: Sequelize.STRING(20), allowNull: false },
      motivation: { type: Sequelize.STRING(1200), allowNull: false },
      requestedPosition: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'member' },
      academicYear: { type: Sequelize.STRING(20), allowNull: false },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
      consentedAt: { type: Sequelize.DATE, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });

    await queryInterface.addIndex('guest_club_applications', ['clubId', 'status', 'createdAt'], {
      name: 'guest_club_applications_club_status_created_idx'
    });
    await queryInterface.addIndex('guest_club_applications', ['clubId', 'phone', 'academicYear'], {
      name: 'guest_club_applications_club_phone_year_idx'
    });
  },

  async down(queryInterface) {
    const tables = await queryInterface.showAllTables();
    if (tables.includes('guest_club_applications')) {
      await queryInterface.dropTable('guest_club_applications');
    }
  }
};
