import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { sequelize, User, Club, ClubMember } from '../models';

async function seedTestAccounts() {
  try {
    // Safety checks run before connecting to or changing the database.
    const testDatabaseUrl = process.env.TEST_DATABASE_URL;

    if (process.env.NODE_ENV !== 'test' || !testDatabaseUrl) {
      throw new Error(
        'This script can only run with NODE_ENV=test and TEST_DATABASE_URL set.'
      );
    }

    const databaseName = new URL(testDatabaseUrl).pathname.replace(/^\//, '');

    if (databaseName !== 'adei_test') {
      throw new Error('TEST_DATABASE_URL must point to the adei_test database.');
    }

    // Supply unique test-only passwords through the environment.
    const adminPassword = process.env.ADMIN_PASSWORD;
    const presidentPassword = process.env.PRESIDENT_PASSWORD;
    const studentPassword = process.env.STUDENT_PASSWORD;

    if (!adminPassword || !presidentPassword || !studentPassword) {
      throw new Error(
        'Set ADMIN_PASSWORD, PRESIDENT_PASSWORD, and STUDENT_PASSWORD for test accounts.'
      );
    }

    await sequelize.authenticate();
    console.log('✅ Connected to the test database.');

    // Realign PostgreSQL sequences with the current maximum IDs.
    try {
      await sequelize.query(
        `SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE(max(id), 1)) FROM "users";`
      );
      await sequelize.query(
        `SELECT setval(pg_get_serial_sequence('clubs', 'id'), COALESCE(max(id), 1)) FROM "clubs";`
      );
      await sequelize.query(
        `SELECT setval(pg_get_serial_sequence('events', 'id'), COALESCE(max(id), 1)) FROM "events";`
      );
    } catch (seqErr) {
      console.warn('Could not realign database sequences:', seqErr);
    }

    const adminHash = await bcrypt.hash(adminPassword, 10);
    const presidentHash = await bcrypt.hash(presidentPassword, 10);
    const studentHash = await bcrypt.hash(studentPassword, 10);

    // 1. Super Administrator
    const [adminUser] = await User.findOrCreate({
      where: { email: 'admin@adei-ensaf.ma' },
      defaults: {
        username: 'admin_adei',
        email: 'admin@adei-ensaf.ma',
        password: adminHash,
        role: 'admin',
        is_bureau_adei: true
      }
    });

    await adminUser.update({
      password: adminHash,
      role: 'admin',
      is_bureau_adei: true
    });

    console.log('👑 Super Admin configured: admin@adei-ensaf.ma');

    // 2. Ensure a club exists for the club-president account.
    let targetClub = await Club.findOne();

    if (!targetClub) {
      targetClub = await Club.create({
        club: 'Club Informatique & IA (CIT)',
        president: 'Salma Benali',
        annees_etude: '2ème année Génie Informatique',
        tel: '0661234567',
        email: 'tech.ai@adei-ensaf.ma',
        description: "Club officiel de développement et IA de l'ENSAF"
      });
    }

    // 3. Club President
    const [presidentUser] = await User.findOrCreate({
      where: { email: 'president.tech@adei-ensaf.ma' },
      defaults: {
        username: 'pres_tech_ai',
        email: 'president.tech@adei-ensaf.ma',
        password: presidentHash,
        role: 'user',
        is_president: true
      }
    });

    await presidentUser.update({
      password: presidentHash,
      is_president: true
    });

    // Assign the active club-president membership.
    try {
      await ClubMember.findOrCreate({
        where: {
          userId: presidentUser.id,
          clubId: targetClub.id,
          academicYear: '2025-2026'
        },
        defaults: {
          userId: presidentUser.id,
          clubId: targetClub.id,
          role: 'president',
          status: 'active',
          academicYear: '2025-2026',
          pole: 'Bureau Exécutif'
        }
      });
    } catch (error) {
      console.warn(
        'Could not create club membership. Check that the club_members migration has run.',
        error
      );
    }

    console.log(
      '🏢 Club President configured: president.tech@adei-ensaf.ma'
    );

    // 4. Standard Student
    const [studentUser] = await User.findOrCreate({
      where: { email: 'etudiant@adei-ensaf.ma' },
      defaults: {
        username: 'etudiant_ensaf',
        email: 'etudiant@adei-ensaf.ma',
        password: studentHash,
        role: 'user'
      }
    });

    await studentUser.update({
      password: studentHash,
      role: 'user'
    });

    console.log('🎓 Student configured: etudiant@adei-ensaf.ma');
    console.log('✨ Test accounts are ready.');
  } catch (error) {
    console.error('❌ Could not configure test accounts:', error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedTestAccounts();