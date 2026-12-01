'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const regDesc = await queryInterface.describeTable('event_registrations');
    if (!regDesc.reminderSentAt) {
      await queryInterface.addColumn('event_registrations', 'reminderSentAt', {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null
      });
    }

    const userDesc = await queryInterface.describeTable('users');
    if (!userDesc.digestSubscribed) {
      await queryInterface.addColumn('users', 'digestSubscribed', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      });
    }
  },

  async down(queryInterface) {
    const regDesc = await queryInterface.describeTable('event_registrations');
    if (regDesc.reminderSentAt) {
      await queryInterface.removeColumn('event_registrations', 'reminderSentAt');
    }

    const userDesc = await queryInterface.describeTable('users');
    if (userDesc.digestSubscribed) {
      await queryInterface.removeColumn('users', 'digestSubscribed');
    }
  }
};
