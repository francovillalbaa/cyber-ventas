export interface AppUser {
  id: string;
  username: string;
  role: 'ADMIN' | 'SELLER';
  is_active: boolean;
}

export async function verifyPassword(password: string): Promise<boolean> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return false;
  return password === expected;
}

export function getDefaultUser(): AppUser {
  return {
    id: 'default',
    username: 'vendedor',
    role: 'ADMIN',
    is_active: true
  };
}
