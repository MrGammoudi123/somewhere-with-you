if (process.env.VERCEL_ENV === 'production' || process.env.CONTEXT === 'production') throw new Error('M014 public candidate is preview-only; integrate production release hooks before merging.');
