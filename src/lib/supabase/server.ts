import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getRuntimeEnv } from "@/lib/config";

export async function createSupabaseServerClient() {
  const url = getRuntimeEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = getRuntimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (!url || !key) {
    throw new Error("Supabase chưa được cấu hình");
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component không được phép ghi cookie; middleware sẽ làm việc này.
        }
      },
    },
  });
}
