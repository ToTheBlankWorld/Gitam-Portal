-- ============================================
-- DevTools ban store
-- ============================================
-- Applied to the live InsForge database. Kept here so the schema is
-- reproducible on a fresh backend.
--
-- One row per detection. A ban carries both identifiers - the IP the request
-- arrived from and the device fingerprint the client reported - and a lookup
-- matches on either, so changing network keeps the device banned and changing
-- browser keeps the connection banned.
--
-- On device_id: a MAC address is not readable from a browser, by any API, in
-- any engine. device_id is a SHA-256 of stable hardware traits (GPU model,
-- screen geometry, CPU/memory class, timezone, canvas rasterisation) computed
-- in src/lib/device-id.ts. It survives cleared site data and private windows
-- because it is derived rather than stored - but unlike a MAC it can collide
-- between identical machines, which is why the window is only 10 minutes.

CREATE TABLE IF NOT EXISTS devtools_bans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id VARCHAR(64),
    ip_address VARCHAR(64),
    user_email VARCHAR(255),
    user_agent TEXT,
    platform VARCHAR(128),
    reason VARCHAR(64) NOT NULL DEFAULT 'devtools',
    detection_method VARCHAR(64),
    banned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    -- A row that identifies nothing can never be matched, so reject it.
    CONSTRAINT devtools_bans_identifier_present
        CHECK (device_id IS NOT NULL OR ip_address IS NOT NULL)
);

-- Both lookups filter on expires_at, so it rides along in the index.
CREATE INDEX IF NOT EXISTS idx_devtools_bans_device ON devtools_bans (device_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_devtools_bans_ip ON devtools_bans (ip_address, expires_at);
CREATE INDEX IF NOT EXISTS idx_devtools_bans_expires ON devtools_bans (expires_at);

-- Expired rows carry no meaning; the app purges them after each write.
-- To clear by hand:
--   DELETE FROM devtools_bans WHERE expires_at <= NOW();
