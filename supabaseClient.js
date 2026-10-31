// ==========================================================================
// TOHFEY — Supabase Client & Cloud Database Connector
// ==========================================================================

import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY_SUPABASE_URL = 'tohfey_supabase_url';
const STORAGE_KEY_SUPABASE_KEY = 'tohfey_supabase_anon_key';

const DEFAULT_SUPABASE_URL = 'https://jkscxwmiftidokiwbuzu.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_zhS3nbghrod4zWEzibHZVA_Ty4okA-a';

// Check environment variables first (permanent .env config), then localStorage fallback, then default cloud config
export function getSupabaseConfig() {
  const envUrl = (typeof import.meta !== 'undefined' && import.meta.env 
    ? (import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL) 
    : '') || '';
  const envKey = (typeof import.meta !== 'undefined' && import.meta.env 
    ? (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) 
    : '') || '';

  // If env vars are set (from .env file or Vercel environment variables), always use them
  if (envUrl.trim() && envKey.trim()) {
    return {
      url: envUrl.trim(),
      key: envKey.trim(),
      isConfigured: true,
      source: 'env'
    };
  }

  // Fallback to localStorage
  let storedUrl = '';
  let storedKey = '';
  try {
    storedUrl = localStorage.getItem(STORAGE_KEY_SUPABASE_URL) || '';
    storedKey = localStorage.getItem(STORAGE_KEY_SUPABASE_KEY) || '';
  } catch (_) {}

  const url = storedUrl.trim() || DEFAULT_SUPABASE_URL;
  const key = storedKey.trim() || DEFAULT_SUPABASE_KEY;

  return {
    url,
    key,
    isConfigured: Boolean(url && key && url.startsWith('http')),
    source: storedUrl && storedKey ? 'localStorage' : 'default'
  };
}

export function saveSupabaseConfig(url, key) {
  try {
    localStorage.setItem(STORAGE_KEY_SUPABASE_URL, (url || '').trim());
    localStorage.setItem(STORAGE_KEY_SUPABASE_KEY, (key || '').trim());
    supabaseInstance = null; // Reset instance so it reinitializes
    return true;
  } catch (err) {
    console.error('Failed to store Supabase configuration:', err);
    return false;
  }
}

export function clearSupabaseConfig() {
  try {
    localStorage.removeItem(STORAGE_KEY_SUPABASE_URL);
    localStorage.removeItem(STORAGE_KEY_SUPABASE_KEY);
    supabaseInstance = null;
    return true;
  } catch (_) {
    return false;
  }
}

let supabaseInstance = null;

export function getSupabase() {
  if (supabaseInstance) return supabaseInstance;

  const { url, key, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;

  try {
    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
    return supabaseInstance;
  } catch (err) {
    console.error('Error initializing Supabase client:', err);
    return null;
  }
}

export function isSupabaseConfigured() {
  return getSupabaseConfig().isConfigured;
}

// Test live connectivity with Supabase project
export async function testSupabaseConnection(overrideUrl = null, overrideKey = null) {
  try {
    let client = null;
    if (overrideUrl && overrideKey) {
      client = createClient(overrideUrl.trim(), overrideKey.trim(), { auth: { persistSession: false } });
    } else {
      client = getSupabase();
    }

    if (!client) {
      return { success: false, message: 'Supabase URL or Anon Key is missing.' };
    }

    // Try a simple ping query on categories or products table
    const { data, error } = await client.from('categories').select('id').limit(1);

    if (error) {
      // If table doesn't exist yet, error code is often 42P01
      if (error.code === '42P01') {
        return { 
          success: true, 
          message: 'Connected to Supabase! (Database tables need to be created using the SQL script).' 
        };
      }
      return { success: false, message: error.message || 'Unable to connect to Supabase.' };
    }

    return { 
      success: true, 
      message: 'Successfully connected to Supabase cloud database!' 
    };
  } catch (err) {
    return { success: false, message: err.message || 'Connection test failed.' };
  }
}
