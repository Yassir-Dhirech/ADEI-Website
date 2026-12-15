import User from '../models/User';
import { AuthUserPayload } from '../types/express';

export async function getActiveSessionUser(id: number, sessionVersion: number): Promise<AuthUserPayload | null> {
  const user = await User.findOne({
    where: { id, status: 'active', sessionVersion },
    attributes: ['id', 'username', 'email', 'role', 'sessionVersion', 'is_president', 'is_representant']
  });
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    is_president: user.is_president,
    is_representant: user.is_representant
  };
}
