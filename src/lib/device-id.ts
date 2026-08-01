/**
 * Device identity for the DevTools ban system.
 *
 * A MAC address cannot be read from a browser. There is no API for it, in any
 * engine, with or without a permission prompt - it is one of the identifiers
 * the web platform deliberately never exposed. Only a native app or something
 * on the same LAN can see it.
 *
 * What replaces it here is a fingerprint derived from traits that belong to the
 * hardware and its configuration rather than to the browsing session: GPU model,
 * screen geometry, CPU count, memory class, timezone, and the exact pixel output
 * of a canvas draw (which varies with GPU, driver and font stack). Those are
 * hashed into a stable id.
 *
 * The important property is that it is *derived*, not stored: clearing site
 * data, using a private window, or signing out gives the same id back, which is
 * the MAC-like behaviour the ban system needs. localStorage is used only as a
 * cache so the canvas work does not repeat on every page load.
 *
 * The limit worth knowing: a fingerprint is not unique the way a MAC is. Two
 * identical laptop models with the same OS build, resolution and timezone can
 * hash to the same id. See the note in src/lib/devtools-ban.ts on why the ban
 * window is deliberately short.
 */

const CACHE_KEY = "device_fingerprint_v1";

/** Canvas draw whose rasterisation differs by GPU, driver and font rendering. */
function canvasSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 60;

    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-canvas";

    ctx.textBaseline = "top";
    ctx.font = "16px 'Arial'";
    ctx.fillStyle = "#f60";
    ctx.fillRect(10, 5, 80, 30);
    ctx.fillStyle = "#069";
    ctx.fillText("GitamRepo-❤️", 4, 8);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
    ctx.fillText("GitamRepo-❤️", 6, 20);

    return canvas.toDataURL();
  } catch {
    return "canvas-blocked";
  }
}

/** GPU vendor and model, as reported through the debug renderer extension. */
function gpuSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return "no-webgl";

    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (!debugInfo) return gl.getParameter(gl.VERSION) ?? "no-debug-info";

    const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
    const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    return `${vendor}|${renderer}`;
  } catch {
    return "webgl-blocked";
  }
}

function collectTraits(): string {
  const nav = navigator as Navigator & { deviceMemory?: number };

  return [
    nav.userAgent,
    nav.language,
    (nav.languages || []).join(","),
    nav.hardwareConcurrency ?? "?",
    nav.deviceMemory ?? "?",
    nav.maxTouchPoints ?? "?",
    // Screen geometry is a property of the panel, not the window, so resizing
    // the browser (or opening DevTools) does not change it.
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    window.devicePixelRatio,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    new Date().getTimezoneOffset(),
    gpuSignature(),
    canvasSignature(),
  ].join("~~");
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // Insecure contexts (plain-http dev boxes) have no crypto.subtle. FNV-1a is
  // not cryptographic, but this path only needs a stable bucket, not secrecy.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv${hash.toString(16).padStart(8, "0")}`;
}

/**
 * Stable id for this device. Same value across sessions, private windows and
 * cleared site data, because it is recomputed from the hardware traits rather
 * than read back from storage.
 */
export async function getDeviceId(): Promise<string> {
  if (typeof window === "undefined") return "";

  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) return cached;
  } catch {
    // Storage blocked (private mode, cookies off). Recompute below.
  }

  const deviceId = await sha256Hex(collectTraits());

  try {
    localStorage.setItem(CACHE_KEY, deviceId);
  } catch {
    // Cache is an optimisation, not a requirement.
  }

  return deviceId;
}

/** Coarse platform label, stored alongside a ban so the admin view is readable. */
export function getPlatformLabel(): string {
  if (typeof navigator === "undefined") return "unknown";

  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Macintosh/.test(ua)) return "macOS";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "unknown";
}
