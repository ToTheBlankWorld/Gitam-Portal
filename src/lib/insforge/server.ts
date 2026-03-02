import { createClient } from '@insforge/sdk';

// Server-side client for admin operations
export function createInsForgeServerClient() {
  return createClient({
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL!,
    // For server operations, we can use the service role key
    // if InsForge supports it, otherwise use the anon key
    anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY!,
  });
}

// Service role client for privileged operations
export function createInsForgeServiceClient() {
  return createClient({
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL!,
    anonKey: process.env.INSFORGE_SERVICE_KEY!,
  });
}
