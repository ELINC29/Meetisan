import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";

const SUPABASE_URL = "https://npiviflakgxciacgfixf.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5waXZpZmxha2d4Y2lhY2dmaXhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwMTE0MDYsImV4cCI6MjA4OTU4NzQwNn0.61-udTmS8TIxH0BeUrxVU_1gbpdeJcMuFrjuWUGi0Lo";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});