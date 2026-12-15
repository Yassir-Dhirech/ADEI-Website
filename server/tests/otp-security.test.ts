import { Op } from 'sequelize';
import { Otp } from '../models';
import { generateAndSendOtp, hashOtp, verifyOtpCode } from '../services/otp.service';

describe('Sécurité des codes OTP', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, NODE_ENV: 'test' };
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env = originalEnv;
  });

  test('refuse de générer un code en production sans SMTP', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.SMTP_HOST;
    const create = jest.spyOn(Otp, 'create');
    await expect(generateAndSendOtp('student@example.com', 'reset')).rejects.toThrow('Service email indisponible');
    expect(create).not.toHaveBeenCalled();
  });

  test('limite la recherche au type de code demandé et le consomme une seule fois', async () => {
    const find = jest.spyOn(Otp, 'findOne').mockResolvedValue({ id: 7, code: hashOtp('123456'), attempts: 0 } as never);
    const update = jest.spyOn(Otp, 'update').mockResolvedValueOnce([1]).mockResolvedValueOnce([0]);
    await expect(verifyOtpCode(' Student@Example.com ', '123456', 'reset')).resolves.toBe(true);
    await expect(verifyOtpCode('student@example.com', '123456', 'reset')).resolves.toBe(false);
    expect(find).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ email: 'student@example.com', purpose: 'reset', verified: false })
    }));
    expect(update).toHaveBeenCalledWith({ verified: true }, expect.objectContaining({
      where: expect.objectContaining({ id: 7, purpose: 'reset', verified: false, attempts: { [Op.lt]: 5 } })
    }));
  });

  test('refuse les codes stockés en clair et compte les erreurs', async () => {
    jest.spyOn(Otp, 'findOne').mockResolvedValue({ id: 8, code: '123456', attempts: 0 } as never);
    const increment = jest.spyOn(Otp, 'increment').mockResolvedValue([] as never);
    await expect(verifyOtpCode('student@example.com', '123456', 'register')).resolves.toBe(false);
    expect(increment).toHaveBeenCalledWith('attempts', expect.objectContaining({
      where: expect.objectContaining({ id: 8, verified: false, attempts: { [Op.lt]: 5 } })
    }));
  });
});
