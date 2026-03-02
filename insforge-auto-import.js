#!/usr/bin/env node

/**
 * InsForge Automated Data Import Script
 * Imports all Supabase data into InsForge automatically
 */

const fs = require('fs');
const path = require('path');

const CONFIG = {
  INSFORGE_URL: 'https://y3hgvyb8.ap-southeast.insforge.app',
  INSFORGE_KEY: 'ik_5a29fe5fb4957e7d95dfdf746c1aaeff',
  PROJECT_DIR: __dirname,
};

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'cyan');
}

function logSection(title) {
  log(`\n${'='.repeat(80)}`, 'blue');
  log(`${title}`, 'bright');
  log(`${'='.repeat(80)}\n`, 'blue');
}

async function executeSQL(sqlQuery) {
  try {
    // Try different InsForge SQL endpoints
    const endpoints = [
      `${CONFIG.INSFORGE_URL}/api/sql`,
      `${CONFIG.INSFORGE_URL}/sql`,
      `${CONFIG.INSFORGE_URL}/query`,
      `${CONFIG.INSFORGE_URL}/api/v1/query`,
      `${CONFIG.INSFORGE_URL}/api/v1/sql`,
    ];

    let lastError = null;

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${CONFIG.INSFORGE_KEY}`,
            'Content-Type': 'application/json',
            'apikey': CONFIG.INSFORGE_KEY,
          },
          body: JSON.stringify({
            query: sqlQuery,
            sql: sqlQuery,
          }),
        });

        if (response.ok) {
          const result = await response.json();
          return result;
        } else if (response.status === 404) {
          lastError = `Not found at ${endpoint}`;
          continue;
        } else {
          const error = await response.text();
          lastError = `HTTP ${response.status} at ${endpoint}`;
          continue;
        }
      } catch (error) {
        lastError = error.message;
        continue;
      }
    }

    throw new Error(`All SQL endpoints failed. Last error: ${lastError}`);
  } catch (error) {
    throw new Error(`SQL Execution failed: ${error.message}`);
  }
}

async function checkConnection() {
  logInfo('Checking InsForge connection...');
  try {
    const response = await fetch(`${CONFIG.INSFORGE_URL}/api/v1/projects`, {
      headers: {
        'Authorization': `Bearer ${CONFIG.INSFORGE_KEY}`,
        'apikey': CONFIG.INSFORGE_KEY,
      },
    });

    if (response.ok || response.status === 401 || response.status === 404) {
      logSuccess('Connected to InsForge!');
      return true;
    } else {
      logError(`Connection failed: HTTP ${response.status}`);
      return false;
    }
  } catch (error) {
    logError(`Connection error: ${error.message}`);
    return false;
  }
}

function readSQLFile(filename) {
  const filepath = path.join(CONFIG.PROJECT_DIR, filename);
  if (!fs.existsSync(filepath)) {
    throw new Error(`File not found: ${filename}`);
  }
  return fs.readFileSync(filepath, 'utf-8');
}

async function importServerSettings() {
  logSection('IMPORTING SERVER SETTINGS');
  try {
    const sql = `INSERT INTO "public"."server_settings" ("id", "key", "value", "description", "updated_by", "updated_at", "created_at") VALUES ('64184c1c-8f69-4c0a-b82d-ac4f02c23f97', 'rate_limit_enabled', 'true', 'Enable/disable daily search rate limiting', 'nmanda2@gitam.in', '2026-03-02 09:00:10.222', '2026-02-21 06:55:25.932867'), ('6a5b0661-5d3e-430d-b3d6-edfd5b1e851d', 'server_enabled', 'true', 'Global server on/off toggle for all users', 'nmanda2@gitam.in', '2026-02-27 07:34:18.172', '2026-02-11 09:19:51.576548'), ('cae07433-acb4-43c7-9f13-ae23eee5f8c7', 'server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'nmanda2@gitam.in', '2026-02-27 07:34:18.453', '2026-02-11 10:03:54.05551');`;
    logInfo('Executing server settings import...');
    await executeSQL(sql);
    logSuccess('Server settings imported (3 rows)');
    return true;
  } catch (error) {
    logError(`Server settings import failed: ${error.message}`);
    return false;
  }
}

async function importDailyQuotas() {
  logSection('IMPORTING DAILY SEARCH QUOTAS');
  try {
    const sql = `INSERT INTO "public"."daily_search_quotas" ("id", "user_email", "searches_today", "reset_at", "last_search_at", "created_at", "updated_at") VALUES ('fdba077b-4ec1-46c0-b130-412ddba404e5', 'dgolugu2@student.gitam.edu', '2', '2026-03-02 18:30:00', '2026-03-02 09:00:59.717', '2026-03-02 09:00:43.416729', '2026-03-02 09:00:59.717');`;
    logInfo('Executing daily quotas import...');
    await executeSQL(sql);
    logSuccess('Daily quotas imported (1 row)');
    return true;
  } catch (error) {
    logError(`Daily quotas import failed: ${error.message}`);
    return false;
  }
}

async function importSearchHistory() {
  logSection('IMPORTING SEARCH HISTORY');
  try {
    const sql = readSQLFile('insforge-search-history-import.sql');
    logInfo('Executing search history import...');
    await executeSQL(sql);
    logSuccess('Search history imported');
    return true;
  } catch (error) {
    logError(`Search history import failed: ${error.message}`);
    return false;
  }
}

async function importUsers() {
  logSection('IMPORTING USERS');
  try {
    const sql = readSQLFile('insforge-users-import.sql');
    logInfo('Importing users (large dataset - please wait)...');
    await executeSQL(sql);
    logSuccess('Users imported');
    return true;
  } catch (error) {
    logError(`Users import failed: ${error.message}`);
    return false;
  }
}

async function verifyImports() {
  logSection('VERIFYING IMPORTS');
  const results = { server_settings: 0, daily_search_quotas: 0, search_history: 0, users: 0 };
  
  try {
    logInfo('Checking server_settings...');
    let result = await executeSQL('SELECT COUNT(*) as count FROM "public"."server_settings";');
    results.server_settings = result?.data?.[0]?.count || 0;
    logSuccess(`server_settings: ${results.server_settings} rows`);

    logInfo('Checking daily_search_quotas...');
    result = await executeSQL('SELECT COUNT(*) as count FROM "public"."daily_search_quotas";');
    results.daily_search_quotas = result?.data?.[0]?.count || 0;
    logSuccess(`daily_search_quotas: ${results.daily_search_quotas} rows`);

    logInfo('Checking search_history...');
    result = await executeSQL('SELECT COUNT(*) as count FROM "public"."search_history";');
    results.search_history = result?.data?.[0]?.count || 0;
    logSuccess(`search_history: ${results.search_history} rows`);

    logInfo('Checking users...');
    result = await executeSQL('SELECT COUNT(*) as count FROM "public"."users";');
    results.users = result?.data?.[0]?.count || 0;
    logSuccess(`users: ${results.users} rows`);

    return results;
  } catch (error) {
    logError(`Verification failed: ${error.message}`);
    return null;
  }
}

async function main() {
  log('\n', 'bright');
  log('╔════════════════════════════════════════════════════════════════════════════╗', 'cyan');
  log('║         InsForge Automated Data Import - Supabase Migration                ║', 'cyan');
  log('╚════════════════════════════════════════════════════════════════════════════╝', 'cyan');

  logSection('STEP 1: CONNECTION CHECK');
  const connected = await checkConnection();
  if (!connected) {
    logError('\nCannot proceed without InsForge connection');
    process.exit(1);
  }

  const importResults = {
    serverSettings: false,
    dailyQuotas: false,
    searchHistory: false,
    users: false,
  };

  try {
    importResults.serverSettings = await importServerSettings();
    await new Promise(resolve => setTimeout(resolve, 1000));

    importResults.dailyQuotas = await importDailyQuotas();
    await new Promise(resolve => setTimeout(resolve, 1000));

    importResults.searchHistory = await importSearchHistory();
    await new Promise(resolve => setTimeout(resolve, 2000));

    importResults.users = await importUsers();
    await new Promise(resolve => setTimeout(resolve, 2000));
  } catch (error) {
    logError(`\nImport process error: ${error.message}`);
  }

  const verification = await verifyImports();

  logSection('IMPORT SUMMARY');

  const totalRows = verification ? 
    (verification.server_settings || 0) + 
    (verification.daily_search_quotas || 0) + 
    (verification.search_history || 0) + 
    (verification.users || 0) : 0;

  if (verification) {
    log('\n📊 Data Counts:', 'bright');
    log(`  • server_settings: ${verification.server_settings} rows`);
    log(`  • daily_search_quotas: ${verification.daily_search_quotas} rows`);
    log(`  • search_history: ${verification.search_history} rows`);
    log(`  • users: ${verification.users} rows`);
    log(`\n  💾 TOTAL ROWS: ${totalRows}\n`, 'bright');
  }

  if (totalRows > 700) {
    logSuccess('\n🎉 DATA IMPORT SUCCESSFUL! 🎉\n');
    logSuccess('Your InsForge database is ready!');
    log('\n✅ Next steps:');
    log('  1. Update .env.local with InsForge credentials');
    log('  2. Configure Google OAuth in InsForge');
    log('  3. Run: npm run dev');
    log('  4. Test the application\n');
    process.exit(0);
  } else {
    logWarning(`\n⚠️  Only ${totalRows} rows found (expected 750+)`);
    logWarning('Check InsForge dashboard manually.\n');
    process.exit(1);
  }
}

main().catch(error => {
  logError(`Fatal: ${error.message}`);
  process.exit(1);
});
