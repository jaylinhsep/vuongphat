// Đọc biến môi trường tại runtime trên server, tránh bị Next.js đóng cứng
// giá trị placeholder khi build từ CI/CD (GitHub Actions).
export function getRuntimeEnv(name: string): string | undefined {
  const envObj = process.env;
  return envObj[name];
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    getRuntimeEnv("NEXT_PUBLIC_SUPABASE_URL") &&
      getRuntimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  );
}

export const DEMO_ROLE_COOKIE = "demo_role";

// Miền email của các tài khoản thử nghiệm; người dùng có thể đăng nhập bằng
// tên trần (admin, kho, …) và hệ thống tự ghép miền này.
export const DEFAULT_LOGIN_DOMAIN = "vuongphat.test";
