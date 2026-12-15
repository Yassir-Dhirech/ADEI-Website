'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Les anciens codes sans usage connu restent invalides.
    await queryInterface.addColumn('otps', 'purpose', {
      type: Sequelize.STRING(16),
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('otps', 'purpose');
  }
};
