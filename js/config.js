// Publishable browser key. Safe to ship. Never put a secret key here.
export const supabaseUrl = "https://qcebzqartvqebcjnvzvr.supabase.co";
export const supabaseKey = "sb_publishable_487ZW6Wwm-VsxfZmexuQ7Q_I54qXSoG";

// Add an id to turn that button on: "google", "x", "facebook".
export const enabledProviders = [];

export const providers = [
  { id: "google", label: "Continue with Google", scopes: "openid email" },
  { id: "x", label: "Continue with X", scopes: "users.read users.email" },
  { id: "facebook", label: "Continue with Facebook", scopes: "email" },
];
