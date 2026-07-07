export interface Transaction {
  id: string;
  timestamp: string;
  type: "spend" | "claim" | "purchase" | "subscription";
  amount: number;
  description: string;
}

export interface UserAccount {
  email: string;
  username: string;
  coins: number;
  subscription: "free" | "monthly" | "annual";
  subscriptionExpires?: string;
  lastDailyClaim?: string; // ISO date
  history: Transaction[];
  isAdmin?: boolean;
  isBanned?: boolean;
  password?: string;
  emailVerified?: boolean;
}

const DEFAULT_ACCOUNTS_KEY = "video_to_json_accounts";
const ACTIVE_USER_KEY = "video_to_json_active_user";

// Pre-populate some dummy accounts for testing
const INITIAL_USERS: Record<string, UserAccount> = {
  "gihan4707@gmail.com": {
    email: "gihan4707@gmail.com",
    username: "Gihan_Admin",
    coins: 9999,
    subscription: "annual",
    isAdmin: true,
    password: "2002g20s002",
    history: [
      {
        id: "tx-admin-init",
        timestamp: new Date().toISOString(),
        type: "claim",
        amount: 9999,
        description: "Admin Initial Allocation"
      }
    ]
  },
  "creator@example.com": {
    email: "creator@example.com",
    username: "cinematic_expert",
    coins: 75,
    subscription: "free",
    password: "password",
    lastDailyClaim: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(), // > 24 hours ago
    history: [
      {
        id: "tx-init-1",
        timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        type: "claim",
        amount: 20,
        description: "Welcome Daily Bonus Coins"
      },
      {
        id: "tx-init-2",
        timestamp: new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString(),
        type: "spend",
        amount: 5,
        description: "Deconstructed Neon Cyberpunk video"
      }
    ]
  },
  "pro@example.com": {
    email: "pro@example.com",
    username: "premium_director",
    coins: 1000,
    subscription: "annual",
    password: "password",
    history: [
      {
        id: "tx-init-3",
        timestamp: new Date().toISOString(),
        type: "subscription",
        amount: 1000,
        description: "Subscribed to Annual Unlimited Plan"
      }
    ]
  }
};

export function getAccounts(): Record<string, UserAccount> {
  const data = localStorage.getItem(DEFAULT_ACCOUNTS_KEY);
  if (!data) {
    localStorage.setItem(DEFAULT_ACCOUNTS_KEY, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  }
  try {
    const parsed = JSON.parse(data);
    // Dynamic enforcement of admin account presence & correct credentials
    if (!parsed["gihan4707@gmail.com"]) {
      parsed["gihan4707@gmail.com"] = INITIAL_USERS["gihan4707@gmail.com"];
      localStorage.setItem(DEFAULT_ACCOUNTS_KEY, JSON.stringify(parsed));
    } else {
      // Guarantee password is correct even if user changes it or starts fresh
      parsed["gihan4707@gmail.com"].isAdmin = true;
      parsed["gihan4707@gmail.com"].password = "2002g20s002";
    }
    return parsed;
  } catch (e) {
    return INITIAL_USERS;
  }
}

export function saveAccounts(accounts: Record<string, UserAccount>) {
  localStorage.setItem(DEFAULT_ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getActiveUser(): UserAccount | null {
  const data = localStorage.getItem(ACTIVE_USER_KEY);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    // Fetch fresh details from main accounts storage to avoid desync
    const accounts = getAccounts();
    if (accounts[parsed.email]) {
      return accounts[parsed.email];
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

export function setActiveUser(user: UserAccount | null) {
  if (user === null) {
    localStorage.removeItem(ACTIVE_USER_KEY);
  } else {
    localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    // Also update in accounts map
    const accounts = getAccounts();
    accounts[user.email] = user;
    saveAccounts(accounts);
  }
}
