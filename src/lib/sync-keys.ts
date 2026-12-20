/**
 * Standardized keys for local storage and database synchronization.
 * Using a consistent 'finances_' prefix for all finance-related data.
 */

export const SYNC_KEYS = {
 // Habits & Productivity
 HABITS: 'os_habits',
 GOALS_PROJECTS: 'goals_projects',
 TASKS: 'os_tasks',
 JOURNAL_LOGS: 'os_journal_logs',
 CONTACTS: 'contacts',
 
 // Finances
 FINANCES_INCOME: 'finances_income',
 FINANCES_EXPENSES: 'finances_expenses',
 FINANCES_EMERGENCY_FUND: 'finances_emergency_fund',
 FINANCES_ASSETS: 'finances_assets',
 FINANCES_LIABILITIES: 'finances_liabilities',
 FINANCES_SAVINGS_TARGETS: 'finances_goals',
 FINANCES_EXCHANGE_RATE: 'finances_exchange_rate',
 FINANCES_SNAPSHOTS: 'finances_snapshots',
 FINANCES_BUSINESS: 'finances_business',
 FINANCES_BUSINESS_IDEAS: 'finances_business_ideas',
 FINANCES_BUSINESS_STATS: 'finances_business_stats',
 FINANCES_GROCERY_PLAN: 'finances_grocery_plan',
 FINANCES_INVENTORY: 'finances_inventory',
 // { monthlyBudget, subscriptionCap } in ₹, set on the Finances page. Used by the Money score.
 FINANCES_BUDGET: 'finances_budget',
 
 // Wardrobe
 WARDROBE_INVENTORY: 'os_wardrobe',
 
 // Books
 BOOKS_QUEUE: 'os_books_queue',
 BOOKS_YEARLY_LOG: 'os_books_yearly_log',
 BOOKS_COMPLETED: 'os_books_completed',
 BOOKS_LIBRARY: 'os_books_library',
 BOOKS_GOAL: 'os_books_goal',
 
 // Health System
 HEALTH_MEDICINE: 'MEDICINE_INVENTORY',
 HEALTH_TRAVEL_KIT: 'TRAVEL_MEDICAL_KIT',
 HEALTH_FIRST_AID_HOME: 'FIRST_AID_HOME',
 // Legacy: merged into TRAVEL_MEDICAL_KIT ("Carry / Travel Kit") on 2026-12-17.
 // Kept only so the old data stays loaded as a backup; no page shows or counts it.
 HEALTH_FIRST_AID_MOBILE: 'FIRST_AID_MOBILE',
 HEALTH_SUPPLEMENTS: 'SUPPLEMENTS',
 HEALTH_FAMILY_MEMBERS: 'HEALTH_FAMILY_MEMBERS',

 // Settings & UI
 DASHBOARD_QUOTES: 'dashboard_quotes',
 PANTRY_INVENTORY_VIEW: 'pantry-inventory-view',
 PANTRY_GROCERY_VIEW_MODE: 'pantry_grocery_view_mode',
 FINANCES_ASSETS_VIEW: 'finances-assets-view',
 FINANCES_LIABILITIES_VIEW: 'finances-liabilities-view',
 FINANCES_SAVINGS_VIEW: 'finances-savings-view',
 
 // Legacy / Migration Seeds
 GOALS_SEEDED_V2: 'goals_seeded_v2',
 GOALS_SEEDED_V3: 'goals_seeded_v3',
 MOCK_SEEDED_V1: 'MOCK_SEEDED_V1',
};

/**
 * Mapping of legacy keys to their new standardized counterparts.
 * This is used by the useSync hook to migrate old data automatically.
 */
export const LEGACY_KEY_MIGRATION: Record<string, string> = {
 'finance_income': SYNC_KEYS.FINANCES_INCOME,
 'finance_expenses': SYNC_KEYS.FINANCES_EXPENSES,
 'finance_emergency_fund': SYNC_KEYS.FINANCES_EMERGENCY_FUND,
 'finance_assets': SYNC_KEYS.FINANCES_ASSETS,
 'finance_liabilities': SYNC_KEYS.FINANCES_LIABILITIES,
 'finance_savings_goals': SYNC_KEYS.FINANCES_SAVINGS_TARGETS,
 'finance_exchange_rate': SYNC_KEYS.FINANCES_EXCHANGE_RATE,
};

export const ALL_SYNC_KEYS = Object.values(SYNC_KEYS);
