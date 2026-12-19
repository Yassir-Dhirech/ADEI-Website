'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('profile_change_requests', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      proposedProfile: { type: Sequelize.JSONB, allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending'
      },
      reviewedBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      reviewedAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });

    await queryInterface.addIndex('profile_change_requests', ['userId'], {
      name: 'profile_change_requests_one_pending_per_user',
      unique: true,
      where: { status: 'pending' }
    });
    await queryInterface.addIndex('profile_change_requests', ['status', 'createdAt'], {
      name: 'profile_change_requests_status_created_at'
    });

    // Grant only the access required by the API role; development databases may not define it.
    await queryInterface.sequelize.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'adei_app') THEN
          GRANT USAGE ON SCHEMA public TO adei_app;
          GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profile_change_requests TO adei_app;
          GRANT USAGE, SELECT ON SEQUENCE public.profile_change_requests_id_seq TO adei_app;
        END IF;
      END
      $$;
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('profile_change_requests');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_profile_change_requests_status";');
  }
};
