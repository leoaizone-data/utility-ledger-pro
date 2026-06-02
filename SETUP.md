# 🚀 Deployment & Data Setup Guide

This guide explains how your data is stored, how to publish this application for free using GitHub and Vercel, and how to upgrade to a Live Cloud Database using Supabase.

---

## 💾 1. Where is My Data Stored Right Now?

Currently, your Offset Database is using **Local Storage (Browser Storage)**. 
* **What this means:** When you add or learn new offsets, they are safely saved directly inside your current web browser. 
* **Privacy:** Your data is completely private. It does not go to any third-party servers.
* **Backups:** Because data is tied to your specific device, **you should regularly go to the Database tab and click "Export"** to save a `.json` backup file. 

---

## 🌐 2. How to Publish (Go Live)

To get a live web link (e.g., `https://utility-ledger.vercel.app`) that you can open from your phone in the field:

### Step A: Upload your code to GitHub
1. Go to [GitHub.com](https://github.com/) and create a free account.
2. Click the **"+"** icon in the top right and select **New repository**.
3. Name it `utility-ledger-pro`, set it to **Private**, and click **Create repository**.
4. If you have Git installed, open your terminal in this project folder and run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/utility-ledger-pro.git
   git push -u origin main
   ```
   *(Alternatively, use the GitHub website to drag and drop your files).*

### Step B: Deploy to Vercel
1. Go to [Vercel.com](https://vercel.com/) and sign up for a free account (choose **"Continue with GitHub"**).
2. Click **Add New...** -> **Project**.
3. Import your `utility-ledger-pro` repository.
4. Leave all build settings as default. Click **Deploy**.
5. Wait 60 seconds. You now have a live, secure website!

---

## 🌩️ 3. How to Setup Supabase (Multi-User Cloud Sync)

If you want your data to instantly sync across your phone, your computer, and your coworkers' devices, you need a cloud database. **Supabase** is a free, powerful Postgres database. Here is how to set it up:

### Step A: Create the Database
1. Go to [Supabase.com](https://supabase.com/) and create a free account.
2. Click **New Project**, name it "Utility Ledger", and create a secure database password. Wait a few minutes for the database to provision.
3. On the left sidebar, click the **SQL Editor** menu.
4. Click **New Query**, paste the following SQL code, and click **Run** to create your database table:

```sql
create table offsets (
  prefix text primary key,
  offset_value text not null,
  verified boolean default false,
  lowest_cs text,
  highest_cs text,
  known_cs text[] default '{}'
);
```

### Step B: Get Your API Keys
1. In Supabase, go to **Project Settings** (the gear icon) -> **API**.
2. You need two things from this page:
   * **Project URL** (looks like `https://xxxxxx.supabase.co`)
   * **Project API Key (anon/public)**

### Step C: Setup Local `.env` File
To connect your local code to Supabase, you need to use environment variables.
1. In your project folder (next to `package.json`), create a new file named exactly `.env`.
2. Add your keys to the `.env` file like this:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-super-long-anon-key-here
```
*(Note: Never upload the `.env` file to GitHub. It is automatically ignored by the `.gitignore` file).*

### Step D: Add Keys to Vercel (For the Live Site)
Because Vercel doesn't have access to your local `.env` file, you must give it the keys directly:
1. Go to your project on the **Vercel Dashboard**.
2. Click **Settings** -> **Environment Variables**.
3. Add the two variables:
   * Key: `VITE_SUPABASE_URL` | Value: `[your URL]`
   * Key: `VITE_SUPABASE_ANON_KEY` | Value: `[your Anon Key]`
4. Click **Save**, then go to your Vercel Deployments tab and click **Redeploy** to apply them.

### Step E: Connect the Code!
Once your database and keys are ready, a developer just needs to do two things to activate it:
1. Install the client: Run `npm install @supabase/supabase-js` in the terminal.
2. Update `src/utils/storage.ts` to use Supabase instead of LocalStorage:

```typescript
// Example replacement for storage.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = createClient(supabaseUrl, supabaseKey);

export const loadOffsets = async () => {
  const { data } = await supabase.from('offsets').select('*');
  // Format data for the app...
};

export const saveOffsets = async (offsets) => {
  // Use supabase.from('offsets').upsert() to sync changes...
};
```
