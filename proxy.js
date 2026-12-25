import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server.js";

const ROLE_DASHBOARDS = {
  admin: "/dashboard/admin",
  hod: "/dashboard/hod",
  faculty: "/dashboard/faculty",
  student: "/dashboard/student",
};

const PROTECTED_ROUTES = [
  { prefix: "/dashboard/admin", roles: ["admin"] },
  { prefix: "/dashboard/hod", roles: ["admin", "hod"] },
  { prefix: "/dashboard/faculty", roles: ["hod", "faculty"] },
  { prefix: "/dashboard/student", roles: ["student"] },
];

const AUTH_ROUTES = new Set(["/login", "/signUp"]);

function getUserRole(claims) {
  return typeof claims?.user_role === "string"
    ? claims.user_role.toLowerCase()
    : null;
}

function redirectTo(request, pathname, searchParams) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = searchParams ?? "";
  return NextResponse.redirect(url, request.method === "POST" ? 303 : 307);
}

export async function proxy(request) {
  const pathname = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const protectedPage = pathname === "/" || dashboard;
  const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const key = `sb-${project}-auth-token`;
  const sessionCookies = request.cookies.getAll().filter(({ name }) =>
    name === key || (name.startsWith(key + ".") && /^\d+$/.test(name.slice(key.length + 1))),
  );

  // Apply refreshes and deletions to whichever response routing selects.
  const changes = new Map();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies) {
          for (const cookie of cookies) {
            changes.set(cookie.name, cookie);
            if (cookie.options.maxAge === 0) request.cookies.delete(cookie.name);
            else request.cookies.set(cookie.name, cookie.value);
          }
        },
      },
    },
  );

  let claims;
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error) throw error;
    claims = data?.claims;
  } catch (error) {
    // A temporary auth outage doesn't invalidate the user's refresh token.
    if (error?.name === "AuthRetryableFetchError" || error?.status === 429 ||
        error?.status >= 500 || error instanceof TypeError) {
      if (!protectedPage) return NextResponse.next();
      return new NextResponse("Unable to verify your session. Please try again.", {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "5" },
      });
    }
  }

  let response;
  if (!claims?.sub) {
    for (const { name } of sessionCookies) {
      request.cookies.delete(name);
      changes.set(name, { name, value: "", options: { path: "/", maxAge: 0 } });
    }
    if (protectedPage) {
      const params = new URLSearchParams({
        redirectTo: request.nextUrl.pathname + request.nextUrl.search,
      });
      if (sessionCookies.length) params.set("session", "expired");
      response = redirectTo(request, "/login", params.toString());
    }
  } else {
    const role = getUserRole(claims);
    const destination = Object.hasOwn(ROLE_DASHBOARDS, role)
      ? ROLE_DASHBOARDS[role]
      : null;
    const route = PROTECTED_ROUTES.find(({ prefix }) =>
      pathname === prefix || pathname.startsWith(prefix + "/"),
    );
    if (AUTH_ROUTES.has(pathname) && destination) {
      response = redirectTo(request, destination);
    } else if (dashboard && !route?.roles.includes(role)) {
      response = redirectTo(request, destination ?? "/");
    }
  }

  response ??= NextResponse.next({ request: { headers: request.headers } });
  for (const { name, value, options } of changes.values()) {
    response.cookies.set(name, value, options);
  }
  if (changes.size || response.headers.has("location")) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
