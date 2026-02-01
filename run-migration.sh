#!/bin/bash
# Run Supabase migration to create user_logins table
# This script applies the migration to your Supabase project

echo "Running Supabase migrations..."

# Make sure you have supabase CLI installed
# npm install -g supabase

# Run the migrations
supabase db push

echo "Migration complete! ✅"
