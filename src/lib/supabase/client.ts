import { createBrowserClient } from "@supabase/ssr";

console.log("[Supabase Init] Setting up browser client with auth proxy");

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  console.log("[Supabase Client] ✅ Creating browser client with custom fetch");
  console.log("[Supabase Client] 🌐 URL:", supabaseUrl);

  // Custom fetch that redirects auth requests through proxy
  const customFetch = async (url: string | Request, options?: RequestInit): Promise<Response> => {
    let finalUrl = typeof url === "string" ? url : url.url;
    let finalOptions = options;

    // If it's an auth request to Supabase, redirect through proxy
    if (typeof finalUrl === "string" && finalUrl.includes("iablqyjyerpumszenbqa.supabase.co/auth")) {
      const originalUrl = finalUrl;
      
      // Convert absolute URL to relative URL for proxy
      // e.g., https://iablqyjyerpumszenbqa.supabase.co/auth/v1/authorize?... 
      // becomes /api/auth-proxy/auth/v1/authorize?...
      const authPath = finalUrl.substring(finalUrl.indexOf("/auth"));
      finalUrl = `/api/auth-proxy${authPath}`;
      
      console.log(`[Custom Fetch] 🔄 Proxying auth request`);
      console.log(`[Custom Fetch] Original: ${originalUrl.substring(0, 100)}...`);
      console.log(`[Custom Fetch] Proxied: ${finalUrl}`);
    }

    // Use the global fetch with the (possibly modified) URL
    return fetch(finalUrl, finalOptions);
  };

  return createBrowserClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
    global: {
      fetch: customFetch,
    },
  });
}
