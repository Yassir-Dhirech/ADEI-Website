'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    if (!tables.includes('rate_limits')) {
      await queryInterface.createTable('rate_limits', {
        key: {
          type: Sequelize.STRING(255),
          primaryKey: true,
          allowNull: false
        },
        hits: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0
        },
        resetAt: {
          type: Sequelize.DATE,
          allowNull: false
        }
      });

      await queryInterface.addIndex('rate_limits', ['resetAt'], {
        name: 'idx_rate_limits_reset_at'
      });
    }
  },

  async down(queryInterface) {
    const tables = await queryInterface.showAllTables();
    if (tables.includes('rate_limits')) {
      await queryInterface.dropTable('rate_limits');
    }
  }
};
