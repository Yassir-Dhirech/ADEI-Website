'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const adeiMembers = await queryInterface.describeTable('adei_members');
    if (!adeiMembers.phone) {
      await queryInterface.addColumn('adei_members', 'phone', {
        type: Sequelize.STRING(30),
        allowNull: true
      });
    }
    if (!adeiMembers.linkedin) {
      await queryInterface.addColumn('adei_members', 'linkedin', {
        type: Sequelize.STRING(500),
        allowNull: true
      });
    }

    const clubMembers = await queryInterface.describeTable('club_members');
    if (!clubMembers.requestedPosition) {
      await queryInterface.addColumn('club_members', 'requestedPosition', {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'member'
      });
    }
  },

  async down(queryInterface) {
    const clubMembers = await queryInterface.describeTable('club_members');
    if (clubMembers.requestedPosition) {
      await queryInterface.removeColumn('club_members', 'requestedPosition');
    }

    const adeiMembers = await queryInterface.describeTable('adei_members');
    if (adeiMembers.linkedin) {
      await queryInterface.removeColumn('adei_members', 'linkedin');
    }
    if (adeiMembers.phone) {
      await queryInterface.removeColumn('adei_members', 'phone');
    }
  }
};
