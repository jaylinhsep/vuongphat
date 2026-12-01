import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeEnv } from "@/lib/config";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    getRuntimeEnv("NEXT_PUBLIC_SUPABASE_URL")!,
    getRuntimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // Xác thực trực tiếp qua getUser() (trên VPS chỉ mất <1ms) để tránh vòng lặp
  // redirect nếu cookie phiên cũ hết hạn hoặc không hợp lệ.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Giữ lại cookie phiên vừa được refresh khi redirect, nếu không trình duyệt
  // giữ token cũ hết hạn gây lặp redirect / mất phiên khi lưu dữ liệu.
  const redirectTo = (url: typeof request.nextUrl) => {
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie);
    });
    return redirect;
  };

  const pathname = request.nextUrl.pathname;
  const isLogin = pathname === "/login";

  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") {
      url.searchParams.set("next", pathname);
    }
    const redir = redirectTo(url);
    // Dọn cookie phiên lỗi (nếu có) để tránh lặp redirect
    request.cookies.getAll().forEach((c) => {
      if (c.name.startsWith("sb-")) redir.cookies.delete(c.name);
    });
    return redir;
  }

  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectTo(url);
  }

  return response;
}
