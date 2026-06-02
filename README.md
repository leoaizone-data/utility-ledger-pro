# Utility Ledger Pro

A mission-critical web application designed for calculating Account Numbers (AC NO) from Consumer Numbers (CS NUMBER) using piece-wise linear offsets.

## 🌟 Advanced Features

- **Smart-Lock Verification System:** Automatically flags newly learned offsets as "Unverified". Requires a second, mathematically matching CS/AC pair to upgrade the status to "Verified" (Green Badge). 
- **Batch Processing:** Upload a CSV or TXT file with hundreds of CS Numbers. The tool instantly calculates all AC Numbers and provides a downloadable CSV result sheet.
- **Sequence Intelligence:** Automatically tracks the historical "Lowest CS" and "Highest CS" ever calculated or learned for a given prefix, mapping out your database coverage over time.
- **Interactive Dashboard:** Explore your dataset using "Group View" (which groups prefixes sharing identical offset rules) or standard List View.
- **Mobile PWA Ready:** Beautiful, dark-themed responsive UI tailored for field operations, with instant "Copy to Clipboard" functionality.
- **Precision Mathematics:** Built with JavaScript `BigInt` to guarantee absolutely zero floating-point rounding errors when processing 12-digit numbers.

## 📖 The Offset Theory (10-Digit Prefix Rule)

In utility billing systems, sequence numbering relies on a **10-Digit Prefix Rule**:
- Every standard CS Number contains exactly **12 digits**.
- Numbers are issued in sequential blocks of 100 (e.g., `00` through `99`).
- Therefore, the **first 10 digits** act as the block's unique **Prefix**.
- Within any given 10-digit block, the arithmetic difference between the CS Number and the AC Number is perfectly constant. This constant is called the **Offset**.

**Formula:**
`AC_NUMBER = CS_NUMBER - OFFSET`

By dynamically determining and storing the Offset mapped to a 10-Digit Prefix, the calculator correctly resolves any CS Number inside that mathematical block.

## 🧑‍🏫 User Guide

### 1. The Calculator
Navigate to the **Calc** tab. Enter any valid 12-digit CS Number starting with "91". The tool extracts the prefix, queries the database, applies the offset, and outputs the AC Number. Click "Copy" to instantly grab the result.

### 2. Batch Processing
Navigate to the **Batch** tab.
- Prepare a simple text or CSV file containing your CS Numbers. 
- The system uses regex to automatically find any valid 12-digit number starting with "91" on each line.
- Click "Download Results" to receive a clean, compiled CSV containing `CS_NUMBER, AC_NUMBER, STATUS`.

### 3. Learning Mode (Unlocking New Areas)
If the calculator encounters a block it doesn't recognize, you can teach it:
1. Go to the **Learn** tab.
2. Enter a known, valid CS Number and its known AC Number from the new area.
3. Click Calculate. The system determines the offset and saves it.
4. **Note:** It will be flagged as "Unverified". Enter a *different* CS/AC pair from the exact same prefix block to upgrade its status to "Verified".

## 🚀 Deployment (GitHub & Vercel)

Deploying this React application is entirely free.

### Step 1: Upload to GitHub
1. Create a free account at [GitHub](https://github.com/).
2. Create a **New Repository** (e.g., `utility-ledger-pro`).
3. If you have Git installed, push your code:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/utility-ledger-pro.git
   git push -u origin main
   ```

### Step 2: Deploy on Vercel
1. Create a free account at [Vercel](https://vercel.com/).
2. Click **Add New...** -> **Project**.
3. Import your `utility-ledger-pro` repository from GitHub.
4. Vercel automatically detects the **Vite** framework. 
5. Leave all settings default and click **Deploy**.
6. Within a minute, you'll receive a live URL.

## 🗄️ Database Setup (Supabase Cloud Sync)

This app is currently configured to use `localStorage`. It is intentionally architected to easily attach to a PostgreSQL cloud database for real-time multi-user syncing.

**To transition to Supabase:**
1. Create a project at [Supabase](https://supabase.com/).
2. Create a table named `offsets` with columns: `prefix` (text, primary key), `offset_value` (text), `verified` (boolean), `lowest_cs` (text), `highest_cs` (text), `known_cs` (text array).
3. Install the Supabase client: `npm install @supabase/supabase-js`.
4. In `src/utils/storage.ts`, replace the `localStorage` calls with Supabase API calls (`supabase.from('offsets').select()`, etc.) using your Supabase URL and Anon Key.