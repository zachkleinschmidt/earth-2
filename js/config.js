// Publishable browser key. Safe to ship. Never put a secret key here.
export const supabaseUrl = "https://qcebzqartvqebcjnvzvr.supabase.co";
export const supabaseKey = "sb_publishable_487ZW6Wwm-VsxfZmexuQ7Q_I54qXSoG";

// Supabase provider id for X (OAuth 2.0) is "x".
// Google and X use the provider default scopes. Facebook asks only for email.
export const enabledProviders = ["google", "x", "facebook"];

export const providers = [
  { id: "google", label: "Continue with Google" },
  { id: "x", label: "Continue with X" },
  { id: "facebook", label: "Continue with Facebook", scopes: "email" },
];
