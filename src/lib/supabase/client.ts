import { createBrowserClient } from "@supabase/ssr";

console.log("[Supabase Init] Setting up browser client with auth proxy");

// Intercept fetch calls to redirect Supabase auth requests through our proxy
if (typeof window !== "undefined") {
  const originalFetch = window.fetch;
  
  window.fetch = function(...args) {
    let url = args[0];
    
    // If it's a Supabase auth request, redirect through proxy
    if (typeof url === "string" && url.includes("iablqyjyerpumszenbqa.supabase.co/auth")) {
      const originalUrl = url;
      url = url.replace(
        "https://iablqyjyerpumszenbqa.supabase.co/auth",
        "/api/auth-proxy/auth"
      );
      console.log(`[Auth Interceptor] Redirecting auth request through proxy`);
      console.log(`[Auth Interceptor] Original: ${originalUrl}`);
      console.log(`[Auth Interceptor] Proxied: ${url}`);
      args[0] = url;
    }
    
    return originalFetch.apply(this, args);
  };
}

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  console.log("[Supabase Client] ✅ Creating browser client");
  console.log("[Supabase Client] 🌐 URL:", supabaseUrl);
  console.log("[Supabase Client] 🔒 Auth requests will be proxied through /api/auth-proxy");

  return createBrowserClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
}
