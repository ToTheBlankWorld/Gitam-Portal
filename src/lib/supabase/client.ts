import { createBrowserClient } from "@supabase/ssr";

console.log("[Supabase Init] Setting up browser client");

export function createClient() {
  // ⚠️ CRITICAL: Use proxy URL instead of absolute Supabase URL
  // This forces ALL requests through our proxy endpoint
  // So browser never tries to connect directly to iablqyjyerpumszenbqa.supabase.co
  
  // Construct full HTTP URL that includes current origin
  // Browser: https://gitamrepo.vercel.app/api/supabase-proxy-endpoint
  // Local dev: http://localhost:3000/api/supabase-proxy-endpoint
  const proxyUrl = typeof window !== "undefined" 
    ? `${window.location.origin}/api/supabase-proxy-endpoint`
    : "http://localhost:3000/api/supabase-proxy-endpoint";
  
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  console.log("[Supabase Client] ✅ Creating browser client");
  console.log("[Supabase Client] 🌐 Using proxy URL:", proxyUrl);
  console.log("[Supabase Client] 🔒 All requests will go through proxy");

  return createBrowserClient(proxyUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
}
