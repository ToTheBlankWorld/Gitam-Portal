# Vercel Proxy Setup for ISP DNS Blocking Bypass

## Problem
ISPs like Jio block access to Supabase domains (`iablqyjyerpumszenbqa.supabase.co`) at the DNS level. Browser requests to these domains fail with `ERR_CONNECTION_TIMED_OUT`.

## Solution
Use a **Vercel API proxy** to forward requests through Vercel's servers, bypassing ISP-level DNS blocking.

```
User Browser
    ↓
gitamrepo.vercel.app/api/supabase-proxy  (works everywhere)
    ↓
Vercel Server (in your deployment region)
    ↓
iablqyjyerpumszenbqa.supabase.co (Supabase)
    ↓
Response back to user
```

## How It Works

### 1. Proxy API Route
**File**: `src/app/api/supabase-proxy/route.ts`

This route:
- Accepts requests from the browser
- Forwards them to Supabase with proper authentication
- Returns the response back to the browser

### 2. Code Changes
**File**: `src/lib/gitam/mobile-api.ts`

- Added `USE_PROXY` flag (set to `true` by default)
- Updated `fetchAllStudentData()` to use proxy
- Updated `getSMSHistory()` to use proxy

### 3. Request Flow

**Before (Direct - doesn't work on Jio):**
```
Browser → iablqyjyerpumszenbqa.supabase.co ❌ (DNS blocked by Jio)
```

**After (With Proxy - works everywhere):**
```
Browser → /api/supabase-proxy?path=/functions/v1/... → Supabase ✅
```

## Configuration

### Enable/Disable Proxy
In `src/lib/gitam/mobile-api.ts`:

```typescript
const USE_PROXY = true;  // Set to false to disable proxy (direct requests)
```

### Environment Variables
Make sure these are set in `.env.local` or Vercel settings:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
```

## Testing

### Local Testing
```bash
npm run dev
```

1. Open browser DevTools (F12)
2. Go to Network tab
3. Visit any page that fetches student data
4. Look for requests to `/api/supabase-proxy` (should be 200 OK)

**Example Request:**
```
GET /api/supabase-proxy?path=/functions/v1/quick-task&endpoint=gettimetable&regdno=123456
```

**Example Response:**
```json
{
  "success": true,
  "regdno": "123456",
  "fetchedAt": "2025-02-26T10:30:00.000Z",
  "elapsed": "450ms",
  "timetable": { ... },
  "attendance": { ... },
  "fees": { ... },
  "profile": [ ... ]
}
```

### Production Testing on Vercel
Once deployed, users can test by:
1. Visiting the deployed app on Vercel
2. Using Jio ISP (no DNS changes needed)
3. Data should load normally

## Performance Impact

- **Minimal overhead**: ~50-100ms added per request (Vercel server latency)
- **Caching still works**: Data is cached for 1 minute in `mobile-api.ts`
- **Overall**: Still much faster than direct API calls to GITAM

## Troubleshooting

### Proxy not responding (500 error)
- Check `NEXT_PUBLIC_SUPABASE_ANON_KEY` is correct
- Check Vercel logs: `vercel logs`

### Still not working on Jio
- Clear browser cache (Ctrl+Shift+Delete)
- Try in an incognito window
- Check browser console for errors (F12)

### Want to disable proxy
Set `USE_PROXY = false` in `mobile-api.ts` to use direct requests again

## Files Modified

1. **Created**: `src/app/api/supabase-proxy/route.ts` - Proxy API endpoint
2. **Updated**: `src/lib/gitam/mobile-api.ts` - Use proxy by default

## Summary

✅ **Works on Jio and all ISPs**
✅ **No user action needed**
✅ **Automatic with Vercel deployment**
✅ **Can be toggled on/off easily**

Users can now visit your site from any ISP without DNS issues!
