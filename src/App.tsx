import React, { useState, useRef, useEffect } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Upload, 
  Video, 
  Code, 
  Copy, 
  Check, 
  Loader2, 
  Sparkles, 
  AlertCircle, 
  FileJson, 
  Download, 
  Info, 
  Play, 
  RefreshCw, 
  Eye, 
  Camera, 
  Move, 
  Sun, 
  Map, 
  Sliders, 
  Compass,
  ArrowRight,
  Maximize2,
  X,
  User,
  LogIn,
  LogOut,
  Coins,
  History,
  CreditCard,
  Clock,
  Gift,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  Star,
  Zap,
  TrendingUp,
  ShieldAlert,
  Users,
  Trash2,
  Lock,
  Unlock,
  Settings,
  MessageSquare,
  Wand2,
  Image as ImageIcon,
  Layers as LayersIcon,
  Key
} from "lucide-react";
import { SAMPLE_VIDEOS, SampleVideo, AnalysisOutput, SWAP_PRESETS, SwapPreset, ObjectSwapOutput } from "./sampleData";
import { 
  UserAccount, 
  Transaction, 
  getAccounts, 
  saveAccounts, 
  getActiveUser, 
  setActiveUser 
} from "./userStorage";
import { auth } from "./lib/firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  sendEmailVerification, 
  GoogleAuthProvider, 
  signInWithPopup, 
  onAuthStateChanged 
} from "firebase/auth";
import { HeroAnimation } from "./components/HeroAnimation";
import { TRexRunnerGame } from "./components/TRexRunnerGame";

// Client-side fallback functions for Static Sites (e.g. on Render)
async function runAnalyzeVideoClientSide(frames: string[], apiKeyToUse: string): Promise<AnalysisOutput> {
  const ai = new GoogleGenAI({ apiKey: apiKeyToUse });
  
  const imageParts = frames.map((base64Str: string) => {
    const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
    return {
      inlineData: {
        mimeType: "image/jpeg",
        data: cleanBase64,
      },
    };
  });

  const userPrompt = `
    Below are sequential keyframes extracted from a video clip.
    Deconstruct these keyframes to extract narrative motion, physics, camera layout, atmosphere, and styling.
    
    Generate a highly detailed, professional prompt optimized for text-to-video diffusion models like Sora, Runway Gen-3, Kling, or Luma Dream Machine.
    
    In your full_optimized_prompt, ensure it flows beautifully as a cohesive description that guides the generator flawlessly. Do not use buzzwords like "photorealistic" or "ultra-high quality". Instead, describe concrete details that imply quality, such as camera lens depth of field (e.g. "shallow depth of field, filmed on 35mm lens"), exact light behavior (e.g. "volumetric light beams filtering through heavy condensation"), material physics, and human expressions.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [
      { text: userPrompt },
      ...imageParts,
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subject_details: { 
            type: Type.STRING, 
            description: "Vivid, rich description of the main subjects, characters, actions, clothing, physical details, and expressions." 
          },
          motion_and_action: { 
            type: Type.STRING, 
            description: "Detailed description of physical actions, environmental physics, natural movements, fluid dynamics, and motion speed." 
          },
          environment_and_setting: { 
            type: Type.STRING, 
            description: "Setting, background context, climate, season, era, architectural styles, props, and spatial details." 
          },
          lighting_and_color: { 
            type: Type.STRING, 
            description: "Lighting conditions, volumetric shadows, light sources, color grade, mood, contrast levels, and chromatic aesthetic." 
          },
          camera_composition: { 
            type: Type.STRING, 
            description: "Specific camera shot types (close-up, wide), camera movements (pan, glide, drone zoom), lens attributes (anamorphic, 50mm, shallow focus), and perspective." 
          },
          negative_prompt_suggestions: { 
            type: Type.STRING, 
            description: "Avoidance attributes: undesirable elements to filter out like morphing artifacts, text watermark overlay, unstable flickering, flat 2D rendering, or cartoon line-art (unless intended)." 
          },
          aspect_ratio_recommendation: { 
            type: Type.STRING, 
            description: "Recommended aspect ratio based on video format (e.g., 16:9 for cinematic landscape, 9:16 for vertical shorts, 1:1 square, or 21:9 ultra-wide) with a 1-sentence justification." 
          },
          full_optimized_prompt: { 
            type: Type.STRING, 
            description: "The complete, consolidated video prompt combining all sensory and camera cues into a masterfully crafted, single cohesive paragraph." 
          }
        },
        required: [
          "subject_details",
          "motion_and_action",
          "environment_and_setting",
          "lighting_and_color",
          "camera_composition",
          "negative_prompt_suggestions",
          "aspect_ratio_recommendation",
          "full_optimized_prompt"
        ],
      },
      systemInstruction: "You are a world-class AI video generation prompt engineer and cinematographer. Your task is to analyze keyframes to completely reverse-engineer the original scene. You provide highly precise, cinematic language that translates visual properties into descriptive text optimized for state-of-the-art text-to-video diffusion engines."
    },
  });

  const generatedText = response.text;
  if (!generatedText) {
    throw new Error("Empty response returned from the Gemini model.");
  }

  return JSON.parse(generatedText.trim()) as AnalysisOutput;
}

async function runObjectSwapClientSide(
  frames: string[], 
  replacementImage: string, 
  replacementDescription: string, 
  apiKeyToUse: string
): Promise<ObjectSwapOutput> {
  const ai = new GoogleGenAI({ apiKey: apiKeyToUse });

  const videoFrameParts = frames.map((base64Str: string) => {
    const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
    return {
      inlineData: {
        mimeType: "image/jpeg",
        data: cleanBase64,
      },
    };
  });

  const cleanReplacementBase64 = replacementImage.includes(",") ? replacementImage.split(",")[1] : replacementImage;
  const replacementPart = {
    inlineData: {
      mimeType: "image/jpeg",
      data: cleanReplacementBase64,
    },
  };

  const userPrompt = `
    You are given two sets of visual inputs:
    1. A series of sequential keyframes from a source video clip.
    2. A reference image of a replacement object (the target object).
    
    Your task is to:
    - Analyze the source video keyframes to identify the main subject/object, its placement, its movement path, physics, and interactions.
    - Analyze the replacement object reference image (and the optional description: "${replacementDescription || 'No additional description provided'}").
    - Devise a flawless visual translation strategy to swap/replace the main object in the video with this new replacement object.
    - Ensure the replacement object is styled to blend seamlessly into the existing video's lighting, reflections, atmospheric depth, camera lens depth, and physics.
    - Generate a highly optimized cinematic video prompt for diffusion models (e.g. Sora, Runway, Kling, Luma) that describes this transformed video sequence in perfect detail, with the swap fully integrated.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [
      { text: userPrompt },
      ...videoFrameParts,
      { text: "Here is the reference image of the object to be swapped in as the new main subject:" },
      replacementPart
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          original_subject_identified: { 
            type: Type.STRING, 
            description: "Identify the main object or subject detected in the original video, along with its color, material, and role." 
          },
          replacement_subject_details: { 
            type: Type.STRING, 
            description: "Describe the new replacement object from the uploaded image, analyzing its key physical details, texture, and visual signatures." 
          },
          unified_swap_strategy: { 
            type: Type.STRING, 
            description: "Step-by-step description of how the original object is swapped with the new object, matching its exact coordinate boundaries and 3D spatial orientation." 
          },
          lighting_and_interaction: { 
            type: Type.STRING, 
            description: "Detail how the replacement object is illuminated by the scene's ambient lights, cast shadows, dynamic highlights, and specular reflections." 
          },
          motion_preservation: { 
            type: Type.STRING, 
            description: "Specify how the replacement object inherits and follows the original motion path, momentum, camera tracking flow, and environmental collisions." 
          },
          full_optimized_swap_prompt: { 
            type: Type.STRING, 
            description: "The complete, master video generation prompt in a single, beautifully cohesive cinematic paragraph. This prompt instructs AI video generation tools to render the entire scene with the replacement object seamlessly integrated, maintaining the exact camera movement, lens properties, and atmospheric conditions of the original." 
          }
        },
        required: [
          "original_subject_identified",
          "replacement_subject_details",
          "unified_swap_strategy",
          "lighting_and_interaction",
          "motion_preservation",
          "full_optimized_swap_prompt"
        ],
      },
      systemInstruction: "You are an elite Hollywood visual effects (VFX) supervisor and multi-modal AI video prompt designer. Your specialty is taking existing footage and seamlessly substituting primary objects or characters with new ones, keeping physical and lighting integrity indistinguishable from reality."
    },
  });

  const generatedText = response.text;
  if (!generatedText) {
    throw new Error("Empty response returned from the Gemini model.");
  }

  return JSON.parse(generatedText.trim()) as ObjectSwapOutput;
}

async function runImprovePromptClientSide(prompt: string, apiKeyToUse: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: apiKeyToUse });
  const systemInstruction = `You are a cinematic prompt engineer. Your job is to take a simple, short description of an object and expand/polish it into a highly detailed description of that object, optimized for generating a pristine, detailed 3D asset or video insertion.
1. Add beautiful sensory adjectives (materials, texture, reflection, material qualities).
2. Describe lighting behavior on the object (e.g., iridescent under studio light, soft satin sheen, weathered wood with deep grains).
3. Do not change the fundamental nature of the object, only polish and amplify its visual details.
4. Keep the final output concise but dense with cinematic imagery, typically between 2 to 4 rich sentences.
5. Return ONLY the improved prompt. Do NOT include any explanations, preambles, introductory lines, or markdown formatting (like quotes or backticks). Start directly with the improved prompt content.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.7,
    }
  });

  return response.text ? response.text.trim() : prompt;
}

export default function App() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [extractedFrames, setExtractedFrames] = useState<string[]>([]);
  const [jsonOutput, setJsonOutput] = useState<AnalysisOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"json" | "cinematic">("json");
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [previewFrame, setPreviewFrame] = useState<string | null>(null);
  const [extractionProgress, setExtractionProgress] = useState<number>(0);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    return localStorage.getItem("gemini_custom_api_key") || "";
  });
  const [customClaudeApiKey, setCustomClaudeApiKey] = useState<string>(() => {
    return localStorage.getItem("claude_custom_api_key") || "";
  });
  const [provider, setProvider] = useState<"gemini" | "claude">(() => {
    return (localStorage.getItem("ai_provider") as "gemini" | "claude") || "gemini";
  });

  // --- OBJECT SWAP STATE ---
  const [workspaceMode, setWorkspaceMode] = useState<"deconstruct" | "swap">("deconstruct");
  const [numKeyframes, setNumKeyframes] = useState<number>(5);
  const [promptStyleGuidance, setPromptStyleGuidance] = useState<string>("");
  const [replacementImageFile, setReplacementImageFile] = useState<File | null>(null);
  const [replacementImageUrl, setReplacementImageUrl] = useState<string | null>(null);
  const [replacementDescription, setReplacementDescription] = useState<string>("");
  const [isImprovingPrompt, setIsImprovingPrompt] = useState<boolean>(false);
  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [swapOutput, setSwapOutput] = useState<ObjectSwapOutput | null>(null);
  const [selectedSwapPresetId, setSelectedSwapPresetId] = useState<string | null>(null);
  const replacementImageInputRef = useRef<HTMLInputElement>(null);

  // Save custom key to local storage
  useEffect(() => {
    localStorage.setItem("gemini_custom_api_key", customApiKey);
  }, [customApiKey]);

  useEffect(() => {
    localStorage.setItem("claude_custom_api_key", customClaudeApiKey);
  }, [customClaudeApiKey]);

  useEffect(() => {
    localStorage.setItem("ai_provider", provider);
  }, [provider]);

  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);
  const [forceClientSide, setForceClientSide] = useState<boolean>(() => {
    return localStorage.getItem("gemini_force_client_side") !== "false";
  });
  const [isTestingKey, setIsTestingKey] = useState<boolean>(false);
  const [testKeyStatus, setTestKeyStatus] = useState<"idle" | "success" | "error">("idle");
  const [testKeyError, setTestKeyError] = useState<string>("");

  useEffect(() => {
    localStorage.setItem("gemini_force_client_side", forceClientSide ? "true" : "false");
  }, [forceClientSide]);

  // --- USER ACCOUNTS & COINS STATE ---
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showCoinsModal, setShowCoinsModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  
  // Admin Console state
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [adminUsersList, setAdminUsersList] = useState<UserAccount[]>([]);
  const [adminSearchQuery, setAdminSearchQuery] = useState<string>("");
  const [selectedAdminUser, setSelectedAdminUser] = useState<UserAccount | null>(null);
  const [adminEditCoins, setAdminEditCoins] = useState<number>(0);
  const [adminEditSubscription, setAdminEditSubscription] = useState<"free" | "monthly" | "annual">("free");
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState<string>("");
  const [authPassword, setAuthPassword] = useState<string>("");
  const [authUsername, setAuthUsername] = useState<string>("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [showGoogleAuthGuide, setShowGoogleAuthGuide] = useState<boolean>(false);
  
  // Payment Simulator states
  const [selectedPackPrice, setSelectedPackPrice] = useState<number | null>(null);
  const [selectedPackName, setSelectedPackName] = useState<string>("");
  const [selectedPackCoins, setSelectedPackCoins] = useState<number>(0);
  const [paymentStep, setPaymentStep] = useState<"select" | "pay" | "success">("select");
  const [cardNumber, setCardNumber] = useState<string>("");
  const [cardExpiry, setCardExpiry] = useState<string>("");
  const [cardCvc, setCardCvc] = useState<string>("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentLoading, setPaymentLoading] = useState<boolean>(false);

  // Toast System
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const showToast = (type: "success" | "error" | "info", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };

  // Initialize Active User and sync database with server on load
  useEffect(() => {
    const initializeAndSync = async () => {
      const guestEmail = "guest@videotojson.com";
      let localAccounts = getAccounts();

      // Try to fetch latest accounts from server
      try {
        const response = await fetch("/api/admin/accounts");
        if (response.ok) {
          const serverAccountsArray: UserAccount[] = await response.json();
          if (Array.isArray(serverAccountsArray)) {
            const mergedAccounts = { ...localAccounts };
            serverAccountsArray.forEach(acc => {
              if (acc.email) {
                mergedAccounts[acc.email.toLowerCase().trim()] = acc;
              }
            });
            saveAccounts(mergedAccounts);
            localAccounts = mergedAccounts;
          }
        }
      } catch (err) {
        console.warn("Failed to synchronize accounts with server on load (normal for static sites):", err);
      }

      const active = getActiveUser();
      
      if (active && active.email !== guestEmail) {
        // Double check against merged localAccounts for latest ban state or updated coins
        const freshUser = localAccounts[active.email.toLowerCase().trim()] || active;
        if (freshUser.isBanned) {
          // Enforce online/offline block
          setActiveUser(null);
          setCurrentUser(null);
          showToast("error", "Your session has ended because this account has been banned.");
          
          // Boot to Guest Creator
          const accounts = getAccounts();
          accounts[guestEmail] = {
            email: guestEmail,
            username: "Guest_Creator",
            coins: 5,
            subscription: "free",
            lastDailyClaim: new Date().toISOString(),
            history: [
              {
                id: "tx-guest-1",
                timestamp: new Date().toISOString(),
                type: "claim",
                amount: 5,
                description: "Welcome Guest Free Coins"
              }
            ]
          };
          saveAccounts(accounts);
          setActiveUser(accounts[guestEmail]);
          setCurrentUser(accounts[guestEmail]);
        } else {
          setCurrentUser(freshUser);
        }
      } else {
        // Auto-create/reset a Guest account so they can play instantly
        const accounts = getAccounts();
        accounts[guestEmail] = {
          email: guestEmail,
          username: "Guest_Creator",
          coins: 5, // 5 free starting coins
          subscription: "free",
          lastDailyClaim: new Date().toISOString(),
          history: [
            {
              id: "tx-guest-1",
              timestamp: new Date().toISOString(),
              type: "claim",
              amount: 5,
              description: "Welcome Guest Free Coins"
            }
          ]
        };
        saveAccounts(accounts);
        setActiveUser(accounts[guestEmail]);
        setCurrentUser(accounts[guestEmail]);
        showToast("success", "Welcome! Signed in as Guest with 5 free starting coins.");
      }
    };

    initializeAndSync();
  }, []);

  // Sync state when Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const email = fbUser.email?.toLowerCase().trim();
        if (email) {
          const accounts = getAccounts();
          const localUser = accounts[email];
          if (localUser) {
            // Update emailVerified state if it changed
            if (localUser.emailVerified !== fbUser.emailVerified) {
              const updated = { ...localUser, emailVerified: fbUser.emailVerified };
              accounts[email] = updated;
              saveAccounts(accounts);
              await syncAccountToServer(updated);
              setCurrentUser(updated);
            }
          }
        }
      }
    });
    return () => unsubscribe();
  }, [currentUser?.email]);

  const handleResendVerification = async () => {
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
        showToast("success", "A new verification link has been sent to your Gmail inbox.");
      } catch (err: any) {
        showToast("error", `Failed to resend: ${err.message}`);
      }
    } else {
      showToast("error", "No active account found. Please sign in first.");
    }
  };

  const handleCheckVerification = async () => {
    if (auth.currentUser) {
      try {
        await auth.currentUser.reload();
        const isVerified = auth.currentUser.emailVerified;
        if (isVerified) {
          const email = auth.currentUser.email?.toLowerCase().trim();
          if (email) {
            const accounts = getAccounts();
            const localUser = accounts[email];
            if (localUser) {
              const updated = { ...localUser, emailVerified: true };
              accounts[email] = updated;
              saveAccounts(accounts);
              await syncAccountToServer(updated);
              setCurrentUser(updated);
            }
          }
          showToast("success", "Gmail verified successfully! All premium limits have been unlocked.");
        } else {
          showToast("error", "Gmail is still not verified. Please check your inbox (including spam) and click the verification link.");
        }
      } catch (err: any) {
        showToast("error", `Could not reload status: ${err.message}`);
      }
    } else {
      showToast("error", "No active account found. Please sign in first.");
    }
  };

  // Check if daily coins are ready to claim and notify
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.email === "guest@videotojson.com") return; // guests don't trigger the daily prompt unless they sign up

    const lastClaim = currentUser.lastDailyClaim ? new Date(currentUser.lastDailyClaim) : null;
    const now = new Date();
    if (!lastClaim || (now.getTime() - lastClaim.getTime() >= 24 * 60 * 60 * 1000)) {
      setTimeout(() => {
        showToast("info", "🎁 Your daily 20 free coins are ready to claim! Click claim in the wallet menu.");
      }, 1500);
    }
  }, [currentUser?.email]);

  // --- SYNC HELPERS ---
  const syncAccountToServer = async (user: UserAccount) => {
    // Avoid syncing transient guests
    if (user.email === "guest@videotojson.com") return;
    try {
      await fetch("/api/sync-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user)
      });
    } catch (err) {
      console.warn("Failed to sync account to server:", err);
    }
  };

  const syncDeleteAccountOnServer = async (email: string) => {
    try {
      await fetch("/api/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
    } catch (err) {
      console.warn("Failed to sync delete account on server:", err);
    }
  };

  // --- ADMIN PANEL FUNCTIONS ---
  const loadAdminUsers = async () => {
    // 1. Load local accounts first for immediate visual updates
    const localAccounts = getAccounts();
    setAdminUsersList(Object.values(localAccounts));

    // 2. Refresh from server to sync cross-device or other user signups
    try {
      const response = await fetch("/api/admin/accounts");
      if (response.ok) {
        const serverAccountsArray: UserAccount[] = await response.json();
        if (Array.isArray(serverAccountsArray)) {
          const mergedAccounts = { ...localAccounts };
          serverAccountsArray.forEach(acc => {
            if (acc.email) {
              mergedAccounts[acc.email.toLowerCase().trim()] = acc;
            }
          });
          saveAccounts(mergedAccounts);
          setAdminUsersList(Object.values(mergedAccounts));
        }
      }
    } catch (err) {
      console.warn("Failed to load admin users from server:", err);
    }
  };

  // Keep admin lists updated when console opens
  useEffect(() => {
    if (showAdminModal) {
      loadAdminUsers();
    }
  }, [showAdminModal]);

  const handleAdminSelectUser = (user: UserAccount) => {
    setSelectedAdminUser(user);
    setAdminEditCoins(user.coins);
    setAdminEditSubscription(user.subscription);
    setDeleteConfirmEmail(null);
  };

  const handleAdminSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdminUser) return;

    const accounts = getAccounts();
    const targetEmail = selectedAdminUser.email;

    if (!accounts[targetEmail]) {
      showToast("error", "Target user account not found.");
      return;
    }

    const coinDiff = adminEditCoins - accounts[targetEmail].coins;
    const subChanged = adminEditSubscription !== accounts[targetEmail].subscription;

    const updatedHistory = [...accounts[targetEmail].history];
    if (coinDiff !== 0) {
      updatedHistory.unshift({
        id: `tx-admin-adj-${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: coinDiff > 0 ? "claim" : "spend",
        amount: Math.abs(coinDiff),
        description: `Admin Adjusted Coins (${coinDiff > 0 ? "+" : "-"}${Math.abs(coinDiff)})`
      });
    }

    if (subChanged) {
      updatedHistory.unshift({
        id: `tx-admin-sub-${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: "subscription",
        amount: 0,
        description: `Admin Adjusted Subscription to ${adminEditSubscription.toUpperCase()}`
      });
    }

    const updatedUser: UserAccount = {
      ...accounts[targetEmail],
      coins: adminEditCoins,
      subscription: adminEditSubscription,
      history: updatedHistory
    };

    accounts[targetEmail] = updatedUser;
    saveAccounts(accounts);
    syncAccountToServer(updatedUser);
    loadAdminUsers();

    // If the edited user is currently logged in, sync their local state
    if (currentUser && currentUser.email === targetEmail) {
      setCurrentUser(updatedUser);
      setActiveUser(updatedUser);
    }

    setSelectedAdminUser(updatedUser);
    showToast("success", `Successfully updated account: ${targetEmail}`);
  };

  const handleAdminDeleteUser = (email: string) => {
    if (email === "gihan4707@gmail.com") {
      showToast("error", "You cannot delete your own Administrator account!");
      return;
    }

    if (deleteConfirmEmail !== email) {
      setDeleteConfirmEmail(email);
      showToast("info", "Please click again to confirm permanent account deletion.");
      return;
    }

    const accounts = getAccounts();
    delete accounts[email];
    saveAccounts(accounts);
    syncDeleteAccountOnServer(email);
    loadAdminUsers();

    if (selectedAdminUser && selectedAdminUser.email === email) {
      setSelectedAdminUser(null);
    }

    // If deleted user was currently active, logout and fall back to guest
    if (currentUser && currentUser.email === email) {
      handleLogout();
    }

    setDeleteConfirmEmail(null);
    showToast("success", `Account deleted: ${email}`);
  };

  const handleAdminToggleBan = (email: string) => {
    if (email === "gihan4707@gmail.com") {
      showToast("error", "You cannot ban your own Administrator account!");
      return;
    }

    const accounts = getAccounts();
    if (!accounts[email]) return;

    const currentBanStatus = !!accounts[email].isBanned;
    const updatedUser: UserAccount = {
      ...accounts[email],
      isBanned: !currentBanStatus
    };

    accounts[email] = updatedUser;
    saveAccounts(accounts);
    syncAccountToServer(updatedUser);
    loadAdminUsers();

    if (selectedAdminUser && selectedAdminUser.email === email) {
      setSelectedAdminUser(updatedUser);
    }

    // Force signout if currently active and newly banned
    if (currentUser && currentUser.email === email && !currentBanStatus) {
      handleLogout();
      showToast("info", "Active user account banned. Logged out automatically.");
    } else {
      showToast("success", `${email} has been ${!currentBanStatus ? "BANNED" : "UNBANNED"} successfully.`);
    }
  };

  const handleDailyClaim = () => {
    if (!currentUser) return;

    if (currentUser && !currentUser.emailVerified && currentUser.email !== "guest@videotojson.com") {
      showToast("error", "Gmail verification required. Please click the verification link in your inbox to claim daily coins.");
      return;
    }

    const now = new Date();
    const lastClaim = currentUser.lastDailyClaim ? new Date(currentUser.lastDailyClaim) : null;
    
    if (lastClaim && (now.getTime() - lastClaim.getTime() < 24 * 60 * 60 * 1000)) {
      const remainingMs = 24 * 60 * 60 * 1000 - (now.getTime() - lastClaim.getTime());
      const hours = Math.floor(remainingMs / (1000 * 60 * 60));
      const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
      showToast("error", `Daily coins already claimed. Please wait ${hours}h ${minutes}m.`);
      return;
    }

    const updatedUser: UserAccount = {
      ...currentUser,
      coins: currentUser.coins + 20,
      lastDailyClaim: now.toISOString(),
      history: [
        {
          id: `tx-claim-${Date.now()}`,
          timestamp: now.toISOString(),
          type: "claim" as const,
          amount: 20,
          description: "Claimed Daily 20 Free Coins"
        },
        ...currentUser.history
      ]
    };

    setActiveUser(updatedUser);
    setCurrentUser(updatedUser);
    syncAccountToServer(updatedUser);
    showToast("success", "20 free daily coins claimed successfully!");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const email = authEmail.trim().toLowerCase();
    const password = authPassword.trim();
    const username = authUsername.trim();

    if (!email || !password) {
      setAuthError("Email and Password are required.");
      return;
    }

    const accounts = getAccounts();

    if (authMode === "login") {
      let freshAccounts = accounts;
      // Try to fetch latest accounts from server first so a newly registered user from another browser can sign in
      try {
        const response = await fetch("/api/admin/accounts");
        if (response.ok) {
          const serverAccountsArray: UserAccount[] = await response.json();
          if (Array.isArray(serverAccountsArray)) {
            const merged = { ...accounts };
            serverAccountsArray.forEach(acc => {
              if (acc.email) {
                merged[acc.email.toLowerCase().trim()] = acc;
              }
            });
            saveAccounts(merged);
            freshAccounts = merged;
          }
        }
      } catch (err) {
        console.warn("Offline or static site: skipping login server accounts sync", err);
      }

      // Try Firebase Sign-in
      try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const fbUser = userCredential.user;

        let user = freshAccounts[email];
        if (!user) {
          user = {
            email,
            username: email.split("@")[0],
            coins: 20,
            subscription: "free",
            password,
            emailVerified: fbUser.emailVerified,
            lastDailyClaim: new Date().toISOString(),
            history: [
              {
                id: `tx-reg-${Date.now()}`,
                timestamp: new Date().toISOString(),
                type: "claim" as const,
                amount: 20,
                description: "New User Daily Welcome Bonus"
              }
            ]
          };
          freshAccounts[email] = user;
          saveAccounts(freshAccounts);
          await syncAccountToServer(user);
        } else {
          user.emailVerified = fbUser.emailVerified;
          user.password = password;
          freshAccounts[email] = user;
          saveAccounts(freshAccounts);
          await syncAccountToServer(user);
        }

        // Enforce ban check
        if (user.isBanned) {
          setAuthError("This account has been banned by the Administrator.");
          return;
        }

        setActiveUser(user);
        setCurrentUser(user);
        setShowAuthModal(false);
        if (fbUser.emailVerified) {
          showToast("success", `Welcome back, ${user.username}!`);
        } else {
          showToast("info", `Logged in! Please verify your Gmail to claim daily bonuses and use tools.`);
        }
      } catch (err: any) {
        // If the user exists locally (has correct password), but not in Firebase Auth yet, auto-migrate them
        const localUser = freshAccounts[email];
        const expectedPassword = localUser?.password || "password";
        if (localUser && expectedPassword === password) {
          try {
            const signupCred = await createUserWithEmailAndPassword(auth, email, password);
            await sendEmailVerification(signupCred.user);
            localUser.emailVerified = signupCred.user.emailVerified;
            freshAccounts[email] = localUser;
            saveAccounts(freshAccounts);
            await syncAccountToServer(localUser);

            setActiveUser(localUser);
            setCurrentUser(localUser);
            setShowAuthModal(false);
            showToast("success", `Security upgraded! Verified activation email has been sent to your Gmail.`);
            return;
          } catch (migrateErr: any) {
            setAuthError(`Upgrade failed: ${migrateErr.message}`);
            return;
          }
        } else {
          setAuthError(`Sign-in failed: ${err.message}`);
          return;
        }
      }
    } else {
      if (!username) {
        setAuthError("Username is required for sign up.");
        return;
      }

      let freshAccounts = accounts;
      // Try to fetch latest accounts from server first to prevent duplicate registrations across devices
      try {
        const response = await fetch("/api/admin/accounts");
        if (response.ok) {
          const serverAccountsArray: UserAccount[] = await response.json();
          if (Array.isArray(serverAccountsArray)) {
            const merged = { ...accounts };
            serverAccountsArray.forEach(acc => {
              if (acc.email) {
                merged[acc.email.toLowerCase().trim()] = acc;
              }
            });
            saveAccounts(merged);
            freshAccounts = merged;
          }
        }
      } catch (err) {
        console.warn("Offline or static site: skipping signup server accounts check", err);
      }

      if (freshAccounts[email]) {
        setAuthError("An account with this email already exists.");
        return;
      }

      // Try Firebase Sign-up
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(userCredential.user);

        const newUser: UserAccount = {
          email,
          username,
          coins: 20, // 20 free initial coins for signup
          subscription: "free",
          password, // set registration password
          emailVerified: false,
          lastDailyClaim: new Date().toISOString(),
          history: [
            {
              id: `tx-reg-${Date.now()}`,
              timestamp: new Date().toISOString(),
              type: "claim" as const,
              amount: 20,
              description: "New User Daily Welcome Bonus"
            }
          ]
        };

        freshAccounts[email] = newUser;
        saveAccounts(freshAccounts);
        setActiveUser(newUser);
        setCurrentUser(newUser);
        
        // Synchronize newly registered account to server database
        await syncAccountToServer(newUser);
        
        setShowAuthModal(false);
        showToast("success", `Account created! Please check your Gmail inbox to verify your account.`);
      } catch (err: any) {
        setAuthError(`Sign-up failed: ${err.message}`);
      }
    }

    // Reset fields
    setAuthEmail("");
    setAuthPassword("");
    setAuthUsername("");
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const fbUser = result.user;
      const email = fbUser.email?.toLowerCase().trim();
      if (!email) {
        setAuthError("No email associated with this Google account.");
        return;
      }

      const accounts = getAccounts();
      let freshAccounts = accounts;

      // Try to fetch latest accounts from server
      try {
        const response = await fetch("/api/admin/accounts");
        if (response.ok) {
          const serverAccountsArray: UserAccount[] = await response.json();
          if (Array.isArray(serverAccountsArray)) {
            const merged = { ...accounts };
            serverAccountsArray.forEach(acc => {
              if (acc.email) {
                merged[acc.email.toLowerCase().trim()] = acc;
              }
            });
            saveAccounts(merged);
            freshAccounts = merged;
          }
        }
      } catch (err) {
        console.warn("Offline or static site: skipping Google account server sync", err);
      }

      let user = freshAccounts[email];
      if (!user) {
        user = {
          email,
          username: fbUser.displayName || email.split("@")[0],
          coins: 20,
          subscription: "free",
          emailVerified: true, // Google accounts are pre-verified
          lastDailyClaim: new Date().toISOString(),
          history: [
            {
              id: `tx-reg-${Date.now()}`,
              timestamp: new Date().toISOString(),
              type: "claim" as const,
              amount: 20,
              description: "New User Daily Welcome Bonus"
            }
          ]
        };
        freshAccounts[email] = user;
        saveAccounts(freshAccounts);
        await syncAccountToServer(user);
      } else {
        user.emailVerified = true;
        freshAccounts[email] = user;
        saveAccounts(freshAccounts);
        await syncAccountToServer(user);
      }

      // Ban Check
      if (user.isBanned) {
        setAuthError("This account has been banned by the Administrator.");
        try {
          await auth.signOut();
        } catch {}
        return;
      }

      setActiveUser(user);
      setCurrentUser(user);
      setShowAuthModal(false);
      showToast("success", `Successfully logged in via Google! Welcome, ${user.username}!`);
    } catch (err: any) {
      console.error("Google Auth failed:", err);
      if (err.code === "auth/configuration-not-found" || err.message?.includes("configuration-not-found")) {
        setAuthError(
          "Google Sign-In has not been enabled in your Firebase Console yet."
        );
        setShowGoogleAuthGuide(true);
      } else {
        setAuthError(`Google Authentication failed: ${err.message}`);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (err) {
      console.warn("Firebase Sign Out failed:", err);
    }
    setActiveUser(null);
    setCurrentUser(null);
    showToast("info", "Logged out. Switched back to Guest session.");
    // Auto login as Guest
    const guestEmail = "guest@videotojson.com";
    const accounts = getAccounts();
    if (accounts[guestEmail]) {
      setActiveUser(accounts[guestEmail]);
      setCurrentUser(accounts[guestEmail]);
    }
  };

  const handleBuyPack = (packName: string, coins: number, price: number) => {
    if (!currentUser || currentUser.email === "guest@videotojson.com") {
      setShowCoinsModal(false);
      setAuthMode("signup");
      setShowAuthModal(true);
      showToast("error", "Please sign up or log in first to buy coin refills!");
      return;
    }
    // Directly open the WhatsApp group link
    window.open("https://chat.whatsapp.com/Ey7tU5T0NcpA9wjUSz4JnF?s=cl&p=a&ilr=1", "_blank");
    showToast("success", `Opening purchase inquiry for ${packName} on WhatsApp!`);
  };

  const handleSubscribe = (plan: "monthly" | "annual", price: number) => {
    if (!currentUser || currentUser.email === "guest@videotojson.com") {
      setShowCoinsModal(false);
      setAuthMode("signup");
      setShowAuthModal(true);
      showToast("error", "Please sign up or log in first to subscribe!");
      return;
    }
    // Directly open the WhatsApp group link
    window.open("https://chat.whatsapp.com/Ey7tU5T0NcpA9wjUSz4JnF?s=cl&p=a&ilr=1", "_blank");
    showToast("success", `Opening subscription inquiry for ${plan === "monthly" ? "Monthly Premium" : "Annual Unlimited"} Plan on WhatsApp!`);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);

    if (!cardNumber || !cardExpiry || !cardCvc) {
      setPaymentError("All payment fields are required.");
      return;
    }

    setPaymentLoading(true);

    // Simulate 1.5s secure server transaction
    setTimeout(() => {
      setPaymentLoading(false);
      setPaymentStep("success");

      if (!currentUser) return;

      const isSub = selectedPackName.includes("Unlimited Plan");
      const subType = selectedPackName.includes("Monthly") ? "monthly" as const : "annual" as const;

      const now = new Date();
      const updatedUser: UserAccount = {
        ...currentUser,
        coins: currentUser.coins + selectedPackCoins,
        subscription: isSub ? subType : currentUser.subscription,
        history: [
          {
            id: `tx-pay-${Date.now()}`,
            timestamp: now.toISOString(),
            type: isSub ? "subscription" as const : "purchase" as const,
            amount: selectedPackCoins,
            description: `Purchased ${selectedPackName} ($${selectedPackPrice})`
          },
          ...currentUser.history
        ]
      };

      setActiveUser(updatedUser);
      setCurrentUser(updatedUser);
      syncAccountToServer(updatedUser);
      showToast("success", `Successfully credited ${selectedPackCoins} coins for ${selectedPackName}!`);
    }, 1500);
  };
  // ------------------------------------

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Clean up object URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      if (videoUrl && !videoUrl.startsWith("http")) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("video/")) {
      loadVideo(file);
    } else if (file) {
      setError("Please upload a valid video file (MP4, WebM, or MOV).");
    }
  };

  const loadVideo = (file: File) => {
    setVideoFile(file);
    setVideoUrl(URL.createObjectURL(file));
    setJsonOutput(null);
    setExtractedFrames([]);
    setError(null);
    setSelectedSampleId(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("video/")) {
      loadVideo(file);
    } else {
      setError("Please drop a valid video file.");
    }
  };

  const extractFrames = async (file: File, onProgress: (percent: number, text: string) => void): Promise<string[]> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      video.preload = "auto";
      
      const frames: string[] = [];
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        reject(new Error("Failed to initialize canvas 2D context."));
        return;
      }

      // Attach event listeners BEFORE setting video.src to avoid race conditions
      video.addEventListener("loadedmetadata", () => {
        // Scale down canvas significantly to reduce payload size to prevent fetch body issues
        const MAX_WIDTH = 480;
        let width = video.videoWidth;
        let height = video.videoHeight;
        
        if (width > MAX_WIDTH) {
          height = Math.floor(height * (MAX_WIDTH / width));
          width = MAX_WIDTH;
        }
        
        canvas.width = width;
        canvas.height = height;
      });

      video.addEventListener("loadeddata", async () => {
        try {
          const duration = video.duration || 10; // Fallback if duration is NaN
          // Extract N frames spaced evenly across the duration dynamically, spanning from start to end
          const timestamps: number[] = [];
          if (numKeyframes === 1) {
            timestamps.push(duration * 0.5);
          } else {
            // Use a tiny safe padding of 0.05 seconds or 1% of duration to cover from absolute start to absolute end
            const padding = Math.min(0.05, duration * 0.01);
            const start = padding;
            const end = duration - padding;
            const step = (end - start) / (numKeyframes - 1);
            for (let i = 0; i < numKeyframes; i++) {
              timestamps.push(start + i * step);
            }
          }

          onProgress(10, "Initializing video frames stream...");

          for (let i = 0; i < timestamps.length; i++) {
            const time = timestamps[i];
            const currentPercent = 10 + Math.floor((i / timestamps.length) * 80);
            onProgress(currentPercent, `Extracting frame ${i + 1} of ${timestamps.length} (${time.toFixed(1)}s)...`);
            
            video.currentTime = time;
            
            try {
              await new Promise<void>((resolveSeek, rejectSeek) => {
                const handleSeeked = () => {
                  clearTimeout(timeoutId);
                  video.removeEventListener("seeked", handleSeeked);
                  resolveSeek();
                };
                
                const timeoutId = setTimeout(() => {
                  video.removeEventListener("seeked", handleSeeked);
                  rejectSeek(new Error(`Seeking to ${time.toFixed(1)}s timed out.`));
                }, 4000); // 4 seconds timeout is generous for local blobs

                video.addEventListener("seeked", handleSeeked);
              });
            } catch (seekErr) {
              console.warn(`[Frame Extraction] Non-fatal seek issue at ${time.toFixed(1)}s:`, seekErr);
              // Do not abort; continue and capture the closest frame state
            }
            
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            // Get base64 data at a highly optimized quality level to keep total payload size around 150-250KB total
            const base64 = canvas.toDataURL("image/jpeg", 0.55);
            frames.push(base64);
            
            // Render intermediate frame preview in real-time
            setExtractedFrames([...frames]);

            const postPercent = 10 + Math.floor(((i + 1) / timestamps.length) * 80);
            onProgress(postPercent, `Captured frame ${i + 1} of ${timestamps.length}...`);
          }

          onProgress(100, "Frame extraction complete!");
          URL.revokeObjectURL(video.src);
          resolve(frames);
        } catch (err) {
          reject(err);
        }
      });

      video.addEventListener("error", () => {
        reject(new Error("Failed to load video file. Your browser may not support this video codec/format (e.g., HEVC, MKV). Please try a standard MP4 H.264 video."));
      });

      // Now set the source
      video.src = URL.createObjectURL(file);
    });
  };

  const generatePrompt = async () => {
    if (!videoFile && !selectedSampleId) return;

    if (!currentUser) {
      setShowAuthModal(true);
      showToast("info", "Please log in or sign up to deconstruct scenes.");
      return;
    }

    if (currentUser && !currentUser.emailVerified && currentUser.email !== "guest@videotojson.com") {
      showToast("error", "Gmail verification required. Please click the verification link in your inbox to unlock reverse engineering.");
      return;
    }

    const isSubscribed = currentUser.subscription === "annual";
    if (!isSubscribed && currentUser.coins < 5) {
      setShowCoinsModal(true);
      showToast("error", "You need at least 5 coins to deconstruct scenes. Please buy coins or subscribe.");
      return;
    }

    setIsProcessing(true);
    setIsExtracting(false);
    setError(null);
    setJsonOutput(null);
    setExtractionProgress(0);

    try {
      let framesToSend: string[] = [];

      if (videoFile) {
        setIsExtracting(true);
        setProgressText("Initializing local frame extractor...");
        setExtractionProgress(5);
        const extracted = await extractFrames(videoFile, (percent, text) => {
          setExtractionProgress(percent);
          setProgressText(text);
        });
        framesToSend = extracted;
        setIsExtracting(false);
      }

      setProgressText("Uploading frames to AI & analyzing cinematography...");
      
      let parsedJson: AnalysisOutput;
      const apiKeyToUse = (customApiKey as string || "").trim() || ((import.meta as any).env.VITE_GEMINI_API_KEY as string || "").trim();

      if (forceClientSide && provider === "gemini" && apiKeyToUse) {
        setProgressText("Running analysis directly in-browser using your Gemini API key...");
        parsedJson = await runAnalyzeVideoClientSide(framesToSend, apiKeyToUse);
      } else {
        let isNetworkError = true;
        try {
          const response = await fetch("/api/analyze-video", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              frames: framesToSend,
              provider: provider,
              customApiKey: customApiKey,
              customClaudeApiKey: customClaudeApiKey,
              promptStyleGuidance: promptStyleGuidance
            })
          });

          isNetworkError = false;

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || `Server returned error status: ${response.status}`);
          }

          parsedJson = await response.json();
        } catch (fetchErr: any) {
          if (!isNetworkError) {
            throw fetchErr;
          }
          console.warn("Backend API fetch failed. Attempting client-side fallback...", fetchErr);
          
          if (!apiKeyToUse) {
            throw new Error(
              "The backend server is not available (typical for static hosting sites like Render) and no browser-side Gemini API key is configured. " +
              "Please paste your Gemini API Key in the 'Gemini API Configuration' box on the left, or configure the 'VITE_GEMINI_API_KEY' environment variable in your dashboard."
            );
          }
          
          setProgressText("Server API unavailable. Running analysis directly in-browser using your Gemini API key...");
          parsedJson = await runAnalyzeVideoClientSide(framesToSend, apiKeyToUse);
        }
      }

      setJsonOutput(parsedJson);

      // Deduct coins if not subscribed
      if (!isSubscribed) {
        const updatedUser: UserAccount = {
          ...currentUser!,
          coins: currentUser!.coins - 5,
          history: [
            {
              id: `tx-spend-${Date.now()}`,
              timestamp: new Date().toISOString(),
              type: "spend" as const,
              amount: 5,
              description: `Deconstructed video: ${videoFile ? videoFile.name : "Preset Sample"}`
            },
            ...currentUser!.history
          ]
        };
        setActiveUser(updatedUser);
        setCurrentUser(updatedUser);
        syncAccountToServer(updatedUser);
        showToast("success", "Deconstruction complete! 5 coins deducted.");
      } else {
        showToast("success", "Deconstruction complete! (Pro Subscription Active)");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while reverse engineering the video.");
    } finally {
      setIsProcessing(false);
      setProgressText("");
    }
  };

  const selectSample = (sample: SampleVideo) => {
    setSelectedSampleId(sample.id);
    setVideoFile(null);
    setVideoUrl(sample.videoUrl);
    setExtractedFrames([
      sample.thumbnailUrl, // Use thumbnail as a reference point for UI
    ]);
    setJsonOutput(sample.output);
    setError(null);
  };

  // --- OBJECT SWAP HANDLERS ---
  const handleReplacementImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReplacementImageFile(file);
    setSelectedSwapPresetId(null);
    const url = URL.createObjectURL(file);
    setReplacementImageUrl(url);
  };

  const resetReplacementImage = () => {
    setReplacementImageFile(null);
    setReplacementImageUrl(null);
    setSelectedSwapPresetId(null);
    if (replacementImageInputRef.current) {
      replacementImageInputRef.current.value = "";
    }
  };

  const selectSwapPreset = (preset: SwapPreset) => {
    setSelectedSwapPresetId(preset.id);
    setReplacementImageUrl(preset.replacementUrl);
    setReplacementDescription(preset.description);
    setSwapOutput(preset.output);
    
    const matchingSample = SAMPLE_VIDEOS.find(v => v.id === "cyberpunk" && preset.id === "swap-tiger-cyberpunk") || 
                           SAMPLE_VIDEOS.find(v => v.id === "nature-drone" && preset.id === "swap-crystal-ridge");
    
    if (matchingSample) {
      setSelectedSampleId(matchingSample.id);
      setVideoFile(null);
      setVideoUrl(matchingSample.videoUrl);
      setExtractedFrames([
        matchingSample.thumbnailUrl,
      ]);
    }
  };

  const handleImprovePrompt = async () => {
    if (!replacementDescription.trim()) {
      showToast("error", "Please write a simple description first, then let AI improve it!");
      return;
    }

    setIsImprovingPrompt(true);
    try {
      const apiKeyToUse = (customApiKey as string || "").trim() || ((import.meta as any).env.VITE_GEMINI_API_KEY as string || "").trim();
      let improvedResult: string;

      if (forceClientSide && provider === "gemini" && apiKeyToUse) {
        improvedResult = await runImprovePromptClientSide(replacementDescription, apiKeyToUse);
      } else {
        let isNetworkError = true;
        try {
          const response = await fetch("/api/improve-prompt", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              prompt: replacementDescription,
              provider: provider,
              customApiKey: customApiKey || undefined,
              customClaudeApiKey: customClaudeApiKey || undefined,
            }),
          });

          isNetworkError = false;

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || `HTTP error! Status: ${response.status}`);
          }

          const data = await response.json();
          if (data.improvedPrompt) {
            improvedResult = data.improvedPrompt;
          } else {
            throw new Error("No improved prompt was returned.");
          }
        } catch (fetchErr: any) {
          if (!isNetworkError) {
            throw fetchErr;
          }
          console.warn("Backend API fetch for improve-prompt failed. Attempting client-side fallback...", fetchErr);
          if (!apiKeyToUse) {
            throw new Error("The backend server is not available and no client-side Gemini API key is configured.");
          }
          improvedResult = await runImprovePromptClientSide(replacementDescription, apiKeyToUse);
        }
      }

      setReplacementDescription(improvedResult);
      showToast("success", "AI polished your description into a cinematic masterpiece!");
    } catch (err: any) {
      console.error("Error improving prompt:", err);
      showToast("error", `Failed to improve prompt: ${err.message || "Unknown error"}`);
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  const generateObjectSwapPrompt = async () => {
    if (!videoUrl && !selectedSampleId) {
      setError("Please select a video source first.");
      return;
    }
    if (!replacementImageUrl) {
      setError("Please upload a replacement object reference image first.");
      return;
    }

    if (!currentUser) {
      setShowAuthModal(true);
      showToast("info", "Please log in or sign up to perform object swapping.");
      return;
    }

    if (currentUser && !currentUser.emailVerified && currentUser.email !== "guest@videotojson.com") {
      showToast("error", "Gmail verification required. Please click the verification link in your inbox to unlock object swapping.");
      return;
    }

    const isSubscribed = currentUser.subscription === "annual";
    if (!isSubscribed && currentUser.coins < 8) {
      setShowCoinsModal(true);
      showToast("error", "You need at least 8 coins to perform complex object swaps. Please buy coins or subscribe.");
      return;
    }

    setIsProcessing(true);
    setIsSwapping(true);
    setError(null);
    setSwapOutput(null);
    setExtractionProgress(0);

    try {
      let framesToSend: string[] = [];

      if (videoFile) {
        setIsExtracting(true);
        setProgressText("Initializing local frame extractor...");
        setExtractionProgress(5);
        const extracted = await extractFrames(videoFile, (percent, text) => {
          setExtractionProgress(percent);
          setProgressText(text);
        });
        framesToSend = extracted;
        setIsExtracting(false);
      } else if (selectedSampleId) {
        const currentSample = SAMPLE_VIDEOS.find(v => v.id === selectedSampleId);
        if (currentSample) {
          try {
            setProgressText("Fetching sample reference frame...");
            const res = await fetch(currentSample.thumbnailUrl);
            const blob = await res.blob();
            const base64 = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            framesToSend = [base64];
          } catch (corsErr) {
            console.warn("CORS issue fetching thumbnail, using mock frame", corsErr);
            // Fallback frame
            framesToSend = [currentSample.thumbnailUrl]; 
          }
        }
      }

      if (framesToSend.length === 0) {
        throw new Error("No video frame sequence found. Please upload a video or select a library sample first.");
      }

      setProgressText("Initiating Object Swap engine & generating structured prompt...");

      let replacementBase64 = "";
      if (replacementImageFile) {
        replacementBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(replacementImageFile);
        });
      } else {
        replacementBase64 = replacementImageUrl || "";
      }

      let parsedJson: ObjectSwapOutput;
      const apiKeyToUse = (customApiKey as string || "").trim() || ((import.meta as any).env.VITE_GEMINI_API_KEY as string || "").trim();

      if (forceClientSide && provider === "gemini" && apiKeyToUse) {
        setProgressText("Running object swap analysis directly in-browser using your Gemini API key...");
        parsedJson = await runObjectSwapClientSide(framesToSend, replacementBase64, replacementDescription, apiKeyToUse);
      } else {
        let isNetworkError = true;
        try {
          const response = await fetch("/api/object-swap", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              frames: framesToSend,
              replacementImage: replacementBase64,
              replacementDescription: replacementDescription,
              provider: provider,
              customApiKey: customApiKey,
              customClaudeApiKey: customClaudeApiKey,
              promptStyleGuidance: promptStyleGuidance
            })
          });

          isNetworkError = false;

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || `Server returned error status: ${response.status}`);
          }

          parsedJson = await response.json();
        } catch (fetchErr: any) {
          if (!isNetworkError) {
            throw fetchErr;
          }
          console.warn("Backend API fetch for Object Swap failed. Attempting client-side fallback...", fetchErr);
          
          if (!apiKeyToUse) {
            throw new Error(
              "The backend server is not available (typical for static hosting sites like Render) and no browser-side Gemini API key is configured. " +
              "Please paste your Gemini API Key in the 'Gemini API Configuration' box on the left, or configure the 'VITE_GEMINI_API_KEY' environment variable in your dashboard."
            );
          }
          
          setProgressText("Server API unavailable. Running object swap directly in-browser using your Gemini API key...");
          parsedJson = await runObjectSwapClientSide(framesToSend, replacementBase64, replacementDescription, apiKeyToUse);
        }
      }

      setSwapOutput(parsedJson);

      // Deduct coins if not subscribed
      if (!isSubscribed) {
        const updatedUser: UserAccount = {
          ...currentUser!,
          coins: currentUser!.coins - 8,
          history: [
            {
              id: `tx-spend-${Date.now()}`,
              timestamp: new Date().toISOString(),
              type: "spend" as const,
              amount: 8,
              description: `Generated Object Swap Prompt: ${videoFile ? videoFile.name : "Preset Sample"}`
            },
            ...currentUser!.history
          ]
        };
        setActiveUser(updatedUser);
        setCurrentUser(updatedUser);
        syncAccountToServer(updatedUser);
        showToast("success", "Object Swap deconstruction complete! 8 coins deducted.");
      } else {
        showToast("success", "Object Swap deconstruction complete! (Pro Subscription Active)");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while running the object swap engine.");
    } finally {
      setIsProcessing(false);
      setIsSwapping(false);
      setProgressText("");
    }
  };

  const copySwapToClipboard = () => {
    if (!swapOutput) return;
    const jsonString = JSON.stringify(swapOutput, null, 2);
    const textArea = document.createElement("textarea");
    textArea.value = jsonString;
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showToast("success", "Object Swap prompt copied to clipboard!");
    } catch (err) {
      console.error(err);
    } finally {
      document.body.removeChild(textArea);
    }
  };

  const copyToClipboard = () => {
    if (!jsonOutput) return;
    const jsonString = JSON.stringify(jsonOutput, null, 2);
    
    // Copy fallback for cross-browser / iframe support
    const textArea = document.createElement("textarea");
    textArea.value = jsonString;
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Unable to copy to clipboard", err);
    }
    document.body.removeChild(textArea);
  };

  const downloadJson = () => {
    const dataToDownload = workspaceMode === "swap" ? swapOutput : jsonOutput;
    if (!dataToDownload) return;
    const jsonString = JSON.stringify(dataToDownload, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = workspaceMode === "swap" 
      ? `video-object-swap-${selectedSwapPresetId || "custom"}.json`
      : `video-prompt-analysis-${selectedSampleId || "custom"}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleTestApiKey = async () => {
    const isClaude = provider === "claude";
    const apiKeyToTest = isClaude ? customClaudeApiKey : customApiKey;

    if (!apiKeyToTest.trim()) {
      setTestKeyStatus("error");
      setTestKeyError(`Please paste an ${isClaude ? "Anthropic Claude" : "Google Gemini"} API key first.`);
      return;
    }
    setIsTestingKey(true);
    setTestKeyStatus("idle");
    setTestKeyError("");
    try {
      if (isClaude) {
        // Test Claude API Key by running a simple prompt on the backend /api/improve-prompt endpoint
        const response = await fetch("/api/improve-prompt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: "Test",
            customClaudeApiKey: apiKeyToTest.trim(),
            provider: "claude"
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Server returned error status: ${response.status}`);
        }

        const data = await response.json();
        if (data.improvedPrompt) {
          setTestKeyStatus("success");
          showToast("success", "Claude API Key verified successfully!");
        } else {
          throw new Error("Invalid or empty response from Claude API.");
        }
      } else {
        const ai = new GoogleGenAI({ apiKey: apiKeyToTest.trim() });
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: "Respond with exactly the word SUCCESS in uppercase, no punctuation.",
          config: {
            maxOutputTokens: 5,
          }
        });
        const responseText = response.text ? response.text.trim() : "";
        if (responseText.toUpperCase().includes("SUCCESS") || responseText.length > 0) {
          setTestKeyStatus("success");
          showToast("success", "Gemini API Key verified successfully!");
        } else {
          throw new Error("Invalid or empty response from Gemini API.");
        }
      }
    } catch (err: any) {
      console.error("Test API key failed:", err);
      setTestKeyStatus("error");
      setTestKeyError(err.message || `Failed to authenticate key with ${isClaude ? "Claude" : "Gemini"} API.`);
      showToast("error", "API Key verification failed.");
    } finally {
      setIsTestingKey(false);
    }
  };

  const resetAll = () => {
    setVideoFile(null);
    setVideoUrl(null);
    setExtractedFrames([]);
    setJsonOutput(null);
    setError(null);
    setSelectedSampleId(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-violet-500/30">
      
      {/* Decorative ambient blobs in the background */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[40rem] h-[40rem] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 shrink-0">
              <img 
                src="/favicon.svg" 
                alt="PROMPT Logo" 
                className="w-full h-full object-contain animate-fadeIn"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-wider bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent font-sans">
                  PROMPT
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400">
                  v2.5 Flash
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">Provided by Gihan</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Admin Console trigger */}
            {currentUser && (currentUser.isAdmin || currentUser.email === "gihan4707@gmail.com") && (
              <button
                onClick={() => setShowAdminModal(true)}
                className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider bg-gradient-to-r from-red-500/20 via-violet-500/20 to-indigo-500/20 hover:from-red-500/30 hover:via-violet-500/30 hover:to-indigo-500/30 border border-red-500/30 text-red-200 font-extrabold px-3 py-1.5 rounded-full transition-all shadow-md cursor-pointer animate-pulse"
                title="Open Administrative Control Console"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                <span>Admin Console</span>
              </button>
            )}

            {/* Coin balance indicator */}
            {currentUser && (
              <div 
                onClick={() => setShowCoinsModal(true)}
                className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-850 border border-slate-800/80 px-3 py-1.5 rounded-full cursor-pointer group transition-all"
                title="Manage Coins & Subscriptions"
              >
                <div className="bg-amber-500/10 p-1 rounded-full border border-amber-500/20 group-hover:scale-110 transition-transform">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-left leading-none">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      {currentUser.subscription === "annual" ? "∞" : currentUser.coins}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Coins</span>
                  </div>
                  {currentUser.subscription !== "free" && (
                    <span className="text-[8px] text-violet-400 uppercase font-bold tracking-widest font-mono">
                      {currentUser.subscription}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Daily coins quick claim button */}
            {currentUser && currentUser.email !== "guest@videotojson.com" && (
              <button 
                onClick={handleDailyClaim}
                className="hidden md:flex items-center gap-1 text-[10px] bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-slate-950 font-bold px-2.5 py-1.5 rounded-full transition-all shadow-md active:scale-95 cursor-pointer"
                title="Claim 20 Free Coins (Every 24 Hours)"
              >
                <Gift className="w-3.5 h-3.5 animate-bounce" />
                Claim Daily
              </button>
            )}

            {/* User Profile dropdown/trigger */}
            {currentUser ? (
              <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-800/80 rounded-xl p-1 pr-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-xs text-white uppercase tracking-wider">
                  {currentUser.username[0]}
                </div>
                <div className="text-left hidden sm:block">
                  <p className="text-[11px] font-bold text-slate-200 leading-none">{currentUser.username}</p>
                  <p className="text-[9px] text-slate-500 leading-none mt-0.5 max-w-[100px] truncate">{currentUser.email}</p>
                </div>
                <button 
                  onClick={() => setShowHistoryModal(true)}
                  className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                  title="View Coin History Logs"
                >
                  <History className="w-3.5 h-3.5" />
                </button>
                {currentUser.email === "guest@videotojson.com" ? (
                  <button 
                    onClick={() => {
                      setAuthMode("signup");
                      setShowAuthModal(true);
                    }}
                    className="text-[10px] bg-violet-600 hover:bg-violet-500 text-white font-bold px-2 py-1 rounded-md transition-all cursor-pointer"
                  >
                    Register
                  </button>
                ) : (
                  <button 
                    onClick={handleLogout}
                    className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <button 
                onClick={() => {
                  setAuthMode("login");
                  setShowAuthModal(true);
                }}
                className="text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white px-3.5 py-1.5 rounded-xl transition-all shadow-md shadow-violet-950 flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}

            {/* Gemini API Key Config button */}
            <button
              onClick={() => {
                setTestKeyStatus("idle");
                setShowApiKeyModal(true);
              }}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                (customApiKey || customClaudeApiKey) 
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/40" 
                  : "bg-slate-900/40 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white"
              }`}
              title="Configure Personal API Keys"
            >
              <Key className="w-3.5 h-3.5" />
              <span>
                {provider === "claude" 
                  ? (customClaudeApiKey ? "Claude Active" : "Claude Key")
                  : (customApiKey ? "Gemini Active" : "Gemini Key")
                }
              </span>
            </button>

            <button 
              onClick={resetAll}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900/40 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset App
            </button>
          </div>
        </div>
      </header>

      {/* Gmail Verification Banner for Unverified Accounts */}
      {currentUser && !currentUser.emailVerified && currentUser.email !== "guest@videotojson.com" && (
        <div className="bg-gradient-to-r from-amber-950/90 via-orange-950/90 to-amber-950/90 border-b border-amber-500/30 text-amber-200 py-3 px-4 backdrop-blur-sm z-30 relative shadow-lg animate-fadeIn">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
            <div className="flex items-center gap-2.5">
              <div className="bg-amber-500/10 p-1.5 rounded-lg border border-amber-500/20 text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-white">Gmail verification required:</span> Your account is unverified. Please check your inbox (including spam folder) for the verification link to unlock the reverse-engineering models and claim your daily 20 free coins.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResendVerification}
                className="text-[10px] uppercase tracking-wider font-extrabold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
              >
                Resend Email
              </button>
              <button
                type="button"
                onClick={handleCheckVerification}
                className="text-[10px] uppercase tracking-wider font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
              >
                I have verified
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 z-10">
        
        {/* Top Hero Banner */}
        <div className="relative overflow-hidden py-12 px-6 rounded-3xl bg-slate-900/30 border border-slate-800/40 shadow-2xl text-center mb-12">
          {/* Futuristic Interactive Background Tracker Animation */}
          <HeroAnimation />
          
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs text-violet-300 font-medium mb-4">
              <Sparkles className="w-3.5 h-3.5 text-violet-400 animate-spin" style={{ animationDuration: "3s" }} />
              Transform any video into an advanced structured JSON prompt
            </div>
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight text-white select-none">
              Cinematic Video <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">Reverse Engineer</span>
            </h1>
          </div>
        </div>

        {/* Workspace Mode Tab Switcher */}
        <div className="flex justify-center mb-10">
          <div className="inline-flex bg-slate-900/80 p-1.5 rounded-2xl border border-slate-800 shadow-2xl backdrop-blur-md relative overflow-hidden">
            <button
              onClick={() => {
                setWorkspaceMode("deconstruct");
                setError(null);
              }}
              className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer relative z-10
                ${workspaceMode === "deconstruct"
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/30"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <Video className="w-4 h-4" />
              Cinematic Deconstruction
            </button>
            <button
              onClick={() => {
                setWorkspaceMode("swap");
                setError(null);
              }}
              className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer relative z-10
                ${workspaceMode === "swap"
                  ? "bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-lg shadow-cyan-500/30"
                  : "text-slate-400 hover:text-slate-200"
                }`}
            >
              <LayersIcon className="w-4 h-4" />
              Object Swap Workspace
            </button>
          </div>
        </div>

        {/* Workspace Layout Grid */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT SIDE: INPUT & CONTROL (COL SPAN 5) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* API Key Configuration Card */}
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-violet-500/10 transition-all duration-500" />
              
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="bg-violet-500/10 p-1.5 rounded-lg border border-violet-500/20">
                    <Code className="w-4 h-4 text-violet-400" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">AI Model Provider</h3>
                </div>
                <div className="flex gap-1.5 bg-slate-950 p-0.5 rounded-lg border border-slate-850">
                  <button
                    type="button"
                    onClick={() => {
                      setProvider("gemini");
                      setTestKeyStatus("idle");
                    }}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      provider === "gemini" 
                        ? "bg-violet-600 text-white" 
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProvider("claude");
                      setTestKeyStatus("idle");
                    }}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      provider === "claude" 
                        ? "bg-violet-600 text-white" 
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    Claude
                  </button>
                </div>
              </div>
              
              <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                {provider === "claude" 
                  ? "Anthropic Claude requires a custom API Key to proxy requests. Enter your key below."
                  : "By default, Gemini uses our shared key. Enter your own key to bypass rate limits or use custom models."
                }
              </p>

              <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-2.5 mb-3 text-[10.5px] text-emerald-400 leading-relaxed space-y-1 select-none">
                <div className="font-bold flex items-center gap-1 text-emerald-300">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  <span>Personal API Key Advantages:</span>
                </div>
                <ul className="list-disc pl-3.5 space-y-0.5">
                  <li><strong>Zero Server Timeouts:</strong> Gemini requests execute directly inside your browser!</li>
                  <li><strong>Bypass Proxy Limits:</strong> Ensures maximum speeds and reliable performance.</li>
                </ul>
              </div>

              {provider === "gemini" ? (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="password"
                      value={customApiKey}
                      onChange={(e) => {
                        setCustomApiKey(e.target.value);
                        setTestKeyStatus("idle");
                      }}
                      placeholder="Paste your Gemini API key (AI Studio)..."
                      className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-600 transition-all outline-none pr-8"
                    />
                    {customApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomApiKey("");
                          setTestKeyStatus("idle");
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                        title="Clear key"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between mt-2.5">
                    <a 
                      href="https://aistudio.google.com/apikey" 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] text-violet-400 hover:text-violet-300 hover:underline flex items-center gap-1 transition-all"
                    >
                      <Sparkles className="w-3 h-3 text-violet-400 animate-pulse" /> Get key from Google AI Studio
                    </a>
                    {customApiKey ? (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">
                        Custom Key Active
                      </span>
                    ) : (
                      <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">
                        Default Key
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="password"
                      value={customClaudeApiKey}
                      onChange={(e) => {
                        setCustomClaudeApiKey(e.target.value);
                        setTestKeyStatus("idle");
                      }}
                      placeholder="Paste your Claude API key (sk-ant...)..."
                      className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-600 transition-all outline-none pr-8"
                    />
                    {customClaudeApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomClaudeApiKey("");
                          setTestKeyStatus("idle");
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                        title="Clear key"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between mt-2.5">
                    <a 
                      href="https://console.anthropic.com/" 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] text-amber-400 hover:text-amber-300 hover:underline flex items-center gap-1 transition-all"
                    >
                      <Zap className="w-3 h-3 text-amber-400 animate-pulse" /> Get key from Anthropic Console
                    </a>
                    {customClaudeApiKey ? (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">
                        Custom Key Active
                      </span>
                    ) : (
                      <span className="text-[9px] bg-red-500/10 text-red-400 border border-red-500/20 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">
                        Key Required
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 1. File Upload / Video Player Box */}
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-1.5 overflow-hidden shadow-2xl backdrop-blur-sm">
              <div className="bg-slate-950/80 rounded-xl p-3 border-b border-slate-900 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-violet-400" />
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Video Source Matrix</span>
                </div>
                {videoFile && (
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 font-mono">
                    {(videoFile.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
              </div>

              {!videoUrl ? (
                <div 
                  className="border-2 border-dashed border-slate-800 hover:border-violet-500/40 rounded-xl m-1.5 p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-violet-950/5 transition-all duration-300 min-h-[260px]"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                >
                  <div className="relative group mb-4">
                    <div className="absolute inset-0 bg-gradient-to-tr from-violet-600 to-indigo-500 rounded-full blur-md opacity-40 group-hover:opacity-70 transition-all"></div>
                    <div className="relative bg-slate-900 p-4 rounded-full border border-slate-800">
                      <Upload className="w-8 h-8 text-violet-400 group-hover:scale-110 transition-transform" />
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-200 mb-1">Click to browse or drop video</h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto mb-5 leading-normal">
                    Supports MP4, WebM, or MOV formats up to 100MB. Processing is fully localized.
                  </p>
                  <button className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white px-5 py-2 rounded-lg text-xs font-semibold shadow-lg shadow-violet-500/15 hover:shadow-violet-500/25 transition-all">
                    Select File
                  </button>
                  <input 
                    type="file" 
                    className="hidden" 
                    ref={fileInputRef} 
                    accept="video/*" 
                    onChange={handleFileChange}
                  />
                </div>
              ) : (
                <div className="m-1.5 rounded-xl overflow-hidden bg-black relative group">
                  <video 
                    ref={videoRef}
                    src={videoUrl} 
                    controls 
                    className="w-full aspect-video object-contain"
                    playsInline
                  />
                  <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={resetAll}
                      className="bg-slate-950/90 hover:bg-red-600 border border-slate-800 text-white px-3 py-1.5 rounded-lg backdrop-blur-sm transition-colors text-[10px] font-bold uppercase tracking-wider"
                    >
                      Remove Video
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Prompt Style Guidance Card - Appears after video uploaded/selected */}
            {videoUrl && (
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm space-y-3 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-indigo-500/10 transition-all duration-500" />
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="bg-indigo-500/10 p-1.5 rounded-lg border border-indigo-500/20">
                      <MessageSquare className="w-4 h-4 text-indigo-400" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">How should the prompt come?</h3>
                  </div>
                  {promptStyleGuidance.trim() && (
                    <button
                      type="button"
                      onClick={() => setPromptStyleGuidance("")}
                      className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors uppercase font-mono font-bold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Provide custom instructions or style directions for Gemini to craft the final cinematic prompt.
                </p>

                <textarea
                  value={promptStyleGuidance}
                  onChange={(e) => setPromptStyleGuidance(e.target.value)}
                  placeholder="e.g., 'Make it look like a dark cyberpunk noir scene', 'Focus heavily on the atmospheric depth and camera movement directions', 'Write the description in a majestic, slow-motion epic tone'"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 placeholder:text-slate-600 transition-all outline-none h-20 resize-none"
                />

                {/* Quick Presets / Style Tags */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                    Quick Style Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Cyberpunk Noir", text: "style it with wet neon streets, dark high-contrast shadows, and cinematic reflections" },
                      { label: "90s Vintage Film", text: "give it a 90s vintage home-video texture, analog grain, warm nostalgic grading, and light leaks" },
                      { label: "Anamorphic Cinematic", text: "filmed on 35mm anamorphic lens with a shallow depth of field, natural lens flares, and epic widescreen layout" },
                      { label: "Anime/Ghibli Aesthetic", text: "describe with a whimsical hand-drawn anime aesthetic, vibrant fantasy skies, and painted textures" },
                      { label: "Sci-Fi Brutalism", text: "apply massive monolith architecture, scale-defying heavy industrial design, and cold atmospheric mist" }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setPromptStyleGuidance(preset.text);
                          showToast("success", `Applied style preset: ${preset.label}`);
                        }}
                        className={`text-[9px] px-2 py-1 rounded-lg font-bold border transition-all cursor-pointer select-none
                          ${promptStyleGuidance === preset.text
                            ? "bg-indigo-950/40 border-indigo-500/40 text-indigo-200"
                            : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                          }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Keyframe Density Configuration Card */}
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm space-y-3 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-violet-500/10 transition-all duration-500" />
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="bg-violet-500/10 p-1.5 rounded-lg border border-violet-500/20">
                    <Sliders className="w-4 h-4 text-violet-400" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Sequence Keyframe Density</h3>
                </div>
                <span className="text-[10px] font-bold text-violet-400 uppercase bg-violet-950/40 px-2.5 py-0.5 rounded-lg border border-violet-900/80 font-mono">
                  {numKeyframes} Frames
                </span>
              </div>
              
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Configure how many visual keyframes are extracted across the sequence duration. Higher counts capture finer actions but increase processing time.
              </p>

              <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-1 rounded-xl border border-slate-900">
                {[5, 10, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      if (numKeyframes !== num) {
                        setNumKeyframes(num);
                        // Reset current extractions to ensure fresh sequence capturing
                        setExtractedFrames([]);
                        setExtractionProgress(0);
                        setJsonOutput(null);
                        setSwapOutput(null);
                        showToast("info", `Extraction density updated to ${num} keyframes.`);
                      }
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer outline-none border
                      ${numKeyframes === num
                        ? workspaceMode === "swap"
                          ? "bg-gradient-to-r from-cyan-600 to-teal-600 text-white border-cyan-500 shadow-lg shadow-cyan-500/20"
                          : "bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-violet-500 shadow-lg shadow-violet-500/20"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border-transparent"
                      }`}
                  >
                    {num} Frames
                  </button>
                ))}
              </div>
            </div>

            {/* Replacement Object Reference Card (Only for Object Swap Workspace) */}
            {workspaceMode === "swap" && (
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Replacement Object Reference</span>
                  </div>
                  {replacementImageUrl && (
                    <button
                      onClick={resetReplacementImage}
                      className="text-[9px] text-red-400 hover:text-red-300 font-mono uppercase bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded transition-all cursor-pointer"
                    >
                      Clear Reference
                    </button>
                  )}
                </div>

                {!replacementImageUrl ? (
                  <div
                    onClick={() => replacementImageInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-800 hover:border-cyan-500/40 rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-cyan-950/5 transition-all duration-300"
                  >
                    <Upload className="w-6 h-6 text-cyan-400 mb-2" />
                    <span className="text-xs font-bold text-slate-300">Upload Target Object Image</span>
                    <p className="text-[10px] text-slate-500 mt-1 max-w-xs leading-normal">
                      Select an image of the item or character to swap into the video.
                    </p>
                    <input
                      type="file"
                      ref={replacementImageInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handleReplacementImageChange}
                    />
                  </div>
                ) : (
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800/50 flex items-center justify-center group">
                    <img
                      src={replacementImageUrl}
                      alt="Replacement Target"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <button
                        onClick={() => replacementImageInputRef.current?.click()}
                        className="bg-slate-900 border border-slate-800 text-slate-200 text-xs px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                      >
                        Choose Different Image
                      </button>
                    </div>
                  </div>
                )}

                {/* Optional target description */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Optional replacement details & context
                    </label>
                    <button
                      type="button"
                      onClick={handleImprovePrompt}
                      disabled={isImprovingPrompt || !replacementDescription.trim()}
                      className={`text-[10px] px-2.5 py-1 rounded-lg font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all outline-none cursor-pointer
                        ${!replacementDescription.trim()
                          ? "text-slate-600 cursor-not-allowed bg-slate-950/30 border border-slate-900/40"
                          : isImprovingPrompt
                            ? "text-cyan-400 bg-cyan-950/40 border border-cyan-850 animate-pulse cursor-wait"
                            : "text-cyan-400 hover:text-cyan-300 bg-cyan-950/50 hover:bg-cyan-900/50 border border-cyan-800 hover:border-cyan-700 active:scale-95 shadow-lg shadow-cyan-950/20"
                        }`}
                      title={!replacementDescription.trim() ? "Type something in the box below first!" : "Improve your prompt with cinematic VFX vocabulary!"}
                    >
                      {isImprovingPrompt ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                          Polishing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                          AI Improve Prompt
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    value={replacementDescription}
                    onChange={(e) => setReplacementDescription(e.target.value)}
                    placeholder="Describe the object (e.g., 'a majestic white tiger with gold battle armor', 'chrome liquid metal sphere with reflecting patterns'). This helps Gemini match physical features perfectly."
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 transition-all outline-none h-16 resize-none"
                  />
                </div>
              </div>
            )}

            {/* Extraction Progress Bar Component */}
            {isExtracting && (
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Local Frame Extraction Matrix</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-violet-400">{extractionProgress}%</span>
                </div>
                
                {/* Progress track */}
                <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-900/80">
                  <div 
                    className="bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-400 h-2.5 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${extractionProgress}%` }}
                  />
                </div>
                
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="truncate max-w-[280px] font-mono">{progressText}</span>
                  <span>{extractedFrames.length} of {numKeyframes} frames</span>
                </div>
              </div>
            )}

            {/* 2. Real-time Extracted Keyframes Strip (Only shows when frames are being extracted or exists) */}
            {extractedFrames.length > 0 && (
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
                <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Extracted Sequence Keyframes</h3>
                  </div>
                  <span className="text-[10px] bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded font-mono">
                    {extractedFrames.length} / {numKeyframes} Captured
                  </span>
                </div>
                
                <div className={`grid gap-2 ${
                  numKeyframes === 5 
                    ? "grid-cols-5" 
                    : "grid-cols-5 md:grid-cols-10"
                }`}>
                  {Array.from({ length: numKeyframes }).map((_, index) => {
                    const frame = extractedFrames[index];
                    return (
                      <div 
                        key={index} 
                        className={`relative aspect-video rounded-lg overflow-hidden border bg-slate-950 flex items-center justify-center cursor-pointer group transition-all duration-300
                          ${frame ? "border-slate-800 hover:border-violet-400 hover:scale-105" : "border-slate-900 border-dashed"}
                        `}
                        onClick={() => frame && setPreviewFrame(frame)}
                      >
                        {frame ? (
                          <>
                            <img src={frame} alt={`Frame ${index + 1}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="w-4 h-4 text-white" />
                            </div>
                            <span className="absolute bottom-1 right-1 bg-black/75 px-1 rounded text-[8px] font-mono text-slate-400">
                              F{index + 1}
                            </span>
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-1 text-slate-800">
                            {isProcessing && index === extractedFrames.length ? (
                              <Loader2 className="w-4 h-4 text-violet-500 animate-spin" />
                            ) : (
                              <span className="text-[10px] font-mono">#0{index + 1}</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                  <Info className="w-3 h-3 inline mr-1 text-slate-400" />
                  Keyframes represent temporal snapshots extracted locally from your canvas stream. Click a preview to expand.
                </p>
              </div>
            )}

            {/* Error Message Box */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex items-start gap-3 shadow-lg">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-xs font-bold text-red-300 uppercase tracking-wider mb-0.5">Extraction Terminated</h4>
                  <p className="text-xs text-red-200/80 leading-normal">{error}</p>
                </div>
              </div>
            )}

            {/* 3. Action Execution Button */}
            {workspaceMode === "deconstruct" ? (
              <button
                onClick={generatePrompt}
                disabled={(!videoFile && !selectedSampleId) || isProcessing}
                className={`w-full relative group overflow-hidden py-4 px-6 rounded-2xl font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all shadow-xl
                  ${(!videoFile && !selectedSampleId) 
                    ? "bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed" 
                    : isProcessing 
                      ? "bg-violet-950/40 border border-violet-800/50 text-violet-300 cursor-wait" 
                      : "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-950/50 hover:shadow-violet-500/30 hover:-translate-y-0.5 cursor-pointer"
                  }`}
              >
                {isProcessing && (
                  <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px]" />
                )}
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                    <span className="relative z-10 font-bold">{progressText || "Deconstructing Video..."}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                    <span className="relative z-10">Deconstruct Scene to JSON</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={generateObjectSwapPrompt}
                disabled={(!videoUrl && !selectedSampleId) || !replacementImageUrl || isProcessing}
                className={`w-full relative group overflow-hidden py-4 px-6 rounded-2xl font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all shadow-xl
                  ${((!videoUrl && !selectedSampleId) || !replacementImageUrl) 
                    ? "bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed" 
                    : isProcessing 
                      ? "bg-cyan-950/40 border border-cyan-850 text-cyan-300 cursor-wait" 
                      : "bg-gradient-to-r from-cyan-600 via-indigo-600 to-violet-700 hover:from-cyan-500 hover:to-violet-500 text-white shadow-cyan-950/50 hover:shadow-cyan-500/30 hover:-translate-y-0.5 cursor-pointer"
                  }`}
              >
                {isProcessing && (
                  <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px]" />
                )}
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                    <span className="relative z-10 font-bold">{progressText || "Running Swap Engine..."}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                    <span className="relative z-10">Generate Object Swap Blueprint</span>
                  </>
                )}
              </button>
            )}



          </div>

          {/* RIGHT SIDE: RAW JSON & STRUCTURED PROMPT OUTPUT (COL SPAN 7) */}
          <div className="lg:col-span-7 h-full">
            <div className="bg-[#0b0f17] border border-slate-900 rounded-2xl overflow-hidden shadow-2xl min-h-[580px] flex flex-col">
              
              {/* Output Navigation Header */}
              <div className="bg-slate-950/90 border-b border-slate-900 px-5 py-3 flex flex-wrap items-center justify-between gap-3 backdrop-blur-sm">
                
                {/* Tabs Selector */}
                <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800">
                  <button
                    onClick={() => setActiveTab("json")}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer
                      ${activeTab === "json" 
                        ? workspaceMode === "swap" ? "bg-cyan-600 text-white shadow" : "bg-violet-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                      }`}
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Clean JSON Output
                  </button>
                  <button
                    onClick={() => setActiveTab("cinematic")}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer
                      ${activeTab === "cinematic" 
                        ? workspaceMode === "swap" ? "bg-cyan-600 text-white shadow" : "bg-violet-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                      }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Cinematic Cards
                  </button>
                </div>

                {/* Operations Toolbar */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={workspaceMode === "swap" ? copySwapToClipboard : copyToClipboard}
                    disabled={workspaceMode === "swap" ? !swapOutput : !jsonOutput}
                    className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer
                      ${(workspaceMode === "swap" ? !swapOutput : !jsonOutput) 
                        ? "text-slate-700 border-slate-900 cursor-not-allowed" 
                        : copied 
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" 
                          : "text-slate-400 bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                      }`}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied!" : "Copy Prompt"}
                  </button>

                  <button
                    onClick={downloadJson}
                    disabled={workspaceMode === "swap" ? !swapOutput : !jsonOutput}
                    className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer
                      ${(workspaceMode === "swap" ? !swapOutput : !jsonOutput) 
                        ? "text-slate-700 border-slate-900 cursor-not-allowed" 
                        : "text-slate-300 bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:text-white"
                      }`}
                    title="Export as local JSON file"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                </div>

              </div>

              {/* Main Tab Content Panel */}
              <div className="flex-1 p-5 overflow-y-auto relative bg-[#06090e]">
                
                {/* 1. Idle State */}
                {((workspaceMode === "deconstruct" && !jsonOutput) || (workspaceMode === "swap" && !swapOutput)) && !isProcessing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center text-slate-600 bg-slate-950/10">
                    <div className={`p-4 rounded-full bg-slate-900/40 border border-slate-900 mb-4 animate-bounce duration-1000 ${workspaceMode === "swap" ? "text-cyan-500" : "text-violet-500"}`}>
                      {workspaceMode === "swap" ? <LayersIcon className="w-10 h-10" /> : <Code className="w-10 h-10" />}
                    </div>
                    <h3 className="text-slate-300 font-bold mb-1">
                      {workspaceMode === "swap" ? "Awaiting Object Swap Configuration" : "Awaiting Video Input"}
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm leading-normal mb-6">
                      {workspaceMode === "swap" 
                        ? "Configure your video source and select/upload a replacement object target image to compile the dynamic swap prompt sequence."
                        : "Upload a video clip locally or select one of the high-quality preset library samples to begin generating the cinematic JSON structure."
                      }
                    </p>
                    <div className="flex gap-4">
                      {workspaceMode === "swap" ? (
                        SWAP_PRESETS.slice(0, 1).map((p) => (
                          <button
                            key={p.id}
                            onClick={() => selectSwapPreset(p)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-950/20 hover:bg-cyan-900/30 border border-cyan-500/20 text-cyan-300 transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Try Cyberpunk Tiger Swap
                          </button>
                        ))
                      ) : (
                        SAMPLE_VIDEOS.slice(0, 1).map((s) => (
                          <button
                            key={s.id}
                            onClick={() => selectSample(s)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-950/20 hover:bg-violet-900/30 border border-violet-500/20 text-violet-300 transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Try Neon Cyberpunk Preset
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* 2. Loading State */}
                {isProcessing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 bg-[#06090e]">
                    <div className="relative mb-6">
                      <div className={`w-16 h-16 border-4 rounded-full ${workspaceMode === "swap" ? "border-cyan-500/10" : "border-violet-500/10"}`}></div>
                      <div className={`w-16 h-16 border-4 border-t-transparent rounded-full animate-spin absolute top-0 left-0 ${workspaceMode === "swap" ? "border-cyan-500" : "border-violet-500"}`}></div>
                    </div>
                    <h4 className="font-bold text-slate-200 uppercase tracking-widest text-xs mb-1">
                      {workspaceMode === "swap" ? "AI Object Swapper" : "AI Analytical Pass"}
                    </h4>
                    <p className={`text-xs font-mono animate-pulse ${workspaceMode === "swap" ? "text-cyan-400" : "text-violet-400"}`}>{progressText}</p>
                  </div>
                )}

                {/* 3. Loaded State - JSON Tab (Deconstruct Mode) */}
                {workspaceMode === "deconstruct" && jsonOutput && !isProcessing && activeTab === "json" && (
                  <div className="font-mono text-xs md:text-sm leading-relaxed text-emerald-300 select-all p-2 rounded bg-slate-950/40 border border-slate-900/60 animate-fadeIn">
                    <span className="text-slate-500 font-bold">{"{"}</span>
                    {Object.entries(jsonOutput).map(([key, value], index, arr) => (
                      <div key={key} className="pl-4 py-1.5 hover:bg-slate-900/50 rounded transition-colors">
                        <span className="text-indigo-400 font-semibold">"{key}"</span>
                        <span className="text-slate-500">: </span>
                        <span className="text-emerald-300">"{(value as string).replace(/"/g, '\\"')}"</span>
                        <span className="text-slate-500">{index < arr.length - 1 ? "," : ""}</span>
                      </div>
                    ))}
                    <span className="text-slate-500 font-bold">{"}"}</span>
                  </div>
                )}

                {/* 3b. Loaded State - JSON Tab (Object Swap Mode) */}
                {workspaceMode === "swap" && swapOutput && !isProcessing && activeTab === "json" && (
                  <div className="font-mono text-xs md:text-sm leading-relaxed text-emerald-300 select-all p-2 rounded bg-slate-950/40 border border-slate-900/60 animate-fadeIn">
                    <span className="text-slate-500 font-bold">{"{"}</span>
                    {Object.entries(swapOutput).map(([key, value], index, arr) => (
                      <div key={key} className="pl-4 py-1.5 hover:bg-slate-900/50 rounded transition-colors">
                        <span className="text-cyan-400 font-semibold">"{key}"</span>
                        <span className="text-slate-500">: </span>
                        <span className="text-emerald-300">"{(value as string).replace(/"/g, '\\"')}"</span>
                        <span className="text-slate-500">{index < arr.length - 1 ? "," : ""}</span>
                      </div>
                    ))}
                    <span className="text-slate-500 font-bold">{"}"}</span>
                  </div>
                )}

                {/* 4. Loaded State - Cinematic Cards Tab (Deconstruct Mode) */}
                {workspaceMode === "deconstruct" && jsonOutput && !isProcessing && activeTab === "cinematic" && (
                  <div className="space-y-6 animate-fadeIn">
                    
                    {/* Master Unified Prompt */}
                    <div className="p-5 rounded-2xl bg-gradient-to-tr from-violet-950/25 to-slate-900 border border-violet-500/20 shadow-xl">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4.5 h-4.5 text-yellow-300" />
                        <h4 className="text-xs font-bold text-slate-200 uppercase tracking-widest">Master Video Generation Prompt</h4>
                      </div>
                      <p className="text-sm text-slate-100 font-medium leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-slate-900 font-sans">
                        {jsonOutput.full_optimized_prompt}
                      </p>
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => {
                            const textArea = document.createElement("textarea");
                            textArea.value = jsonOutput.full_optimized_prompt;
                            document.body.appendChild(textArea);
                            textArea.select();
                            document.execCommand("copy");
                            document.body.removeChild(textArea);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                            showToast("success", "Prompt copied to clipboard!");
                          }}
                          className="text-[10px] bg-violet-600 hover:bg-violet-500 text-white px-3 py-1.5 rounded-lg font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy This Prompt
                        </button>
                      </div>
                    </div>

                    {/* Breakdown Cards */}
                    <div className="grid md:grid-cols-2 gap-4">
                      
                      {/* Subject Details */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-violet-400 font-bold mb-2">
                          <Sliders className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Subject Blueprint</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{jsonOutput.subject_details}</p>
                      </div>

                      {/* Motion & Action */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-cyan-400 font-bold mb-2">
                          <Move className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Motion Dynamics</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{jsonOutput.motion_and_action}</p>
                      </div>

                      {/* Environment */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
                          <Map className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Atmospheric Setting</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">
                          {jsonOutput.environment_and_setting || (jsonOutput as any).environment}
                        </p>
                      </div>

                      {/* Lighting & Color */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-amber-400 font-bold mb-2">
                          <Sun className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Illumination Grade</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">
                          {jsonOutput.lighting_and_color || (jsonOutput as any).lighting_and_atmosphere}
                        </p>
                      </div>

                      {/* Camera Composition */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl col-span-1 md:col-span-2">
                        <div className="flex items-center gap-2 text-blue-400 font-bold mb-2">
                          <Camera className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Cinematography & Lenses</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">
                          {jsonOutput.camera_composition || (jsonOutput as any).camera_work}
                        </p>
                      </div>

                      {/* Negative Suggestions */}
                      {jsonOutput.negative_prompt_suggestions && (
                        <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                          <div className="flex items-center gap-2 text-red-400 font-bold mb-2">
                            <X className="w-4 h-4" />
                            <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Negative Filters</h5>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed font-sans">{jsonOutput.negative_prompt_suggestions}</p>
                        </div>
                      )}

                      {/* Aspect Ratio Recommendation */}
                      {jsonOutput.aspect_ratio_recommendation && (
                        <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                          <div className="flex items-center gap-2 text-indigo-400 font-bold mb-2">
                            <Maximize2 className="w-4 h-4" />
                            <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Aspect Ratio Spec</h5>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed font-sans">{jsonOutput.aspect_ratio_recommendation}</p>
                        </div>
                      )}

                    </div>
                  </div>
                )}

                {/* 5. Loaded State - Cinematic Cards Tab (Object Swap Mode) */}
                {workspaceMode === "swap" && swapOutput && !isProcessing && activeTab === "cinematic" && (
                  <div className="space-y-6 animate-fadeIn">
                    
                    {/* Master Unified Prompt */}
                    <div className="p-5 rounded-2xl bg-gradient-to-tr from-cyan-950/25 to-slate-900 border border-cyan-500/20 shadow-xl">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4.5 h-4.5 text-yellow-300 animate-pulse" />
                        <h4 className="text-xs font-bold text-slate-200 uppercase tracking-widest">Master Swap Video Generation Prompt</h4>
                      </div>
                      <p className="text-sm text-slate-100 font-medium leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-slate-900 font-sans">
                        {swapOutput.full_optimized_prompt}
                      </p>
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => {
                            const textArea = document.createElement("textarea");
                            textArea.value = swapOutput.full_optimized_prompt;
                            document.body.appendChild(textArea);
                            textArea.select();
                            document.execCommand("copy");
                            document.body.removeChild(textArea);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                            showToast("success", "Optimized Swap Prompt copied to clipboard!");
                          }}
                          className="text-[10px] bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy Swap Prompt
                        </button>
                      </div>
                    </div>

                    {/* Breakdown Cards */}
                    <div className="grid md:grid-cols-2 gap-4">
                      
                      {/* Original Subject */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-violet-400 font-bold mb-2">
                          <Sliders className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Original Subject Identified</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{swapOutput.original_subject}</p>
                      </div>

                      {/* Replacement Details */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-cyan-400 font-bold mb-2">
                          <ImageIcon className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Replacement Object Details</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{swapOutput.replacement_details}</p>
                      </div>

                      {/* Swap Strategy */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
                          <LayersIcon className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Unified Swap Strategy</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{swapOutput.swap_strategy}</p>
                      </div>

                      {/* Lighting & Interaction */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl">
                        <div className="flex items-center gap-2 text-amber-400 font-bold mb-2">
                          <Sun className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Lighting & Specular Interaction</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{swapOutput.lighting_interaction}</p>
                      </div>

                      {/* Motion Preservation */}
                      <div className="bg-slate-900/40 border border-slate-900 p-4 rounded-xl col-span-1 md:col-span-2">
                        <div className="flex items-center gap-2 text-blue-400 font-bold mb-2">
                          <Move className="w-4 h-4" />
                          <h5 className="text-[10px] uppercase tracking-wider text-slate-300">Motion Preservation & Physics</h5>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans">{swapOutput.motion_preservation}</p>
                      </div>

                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>

        </div>

        {/* Interactive Feature Simulator */}
        <section className="mt-16 pt-8 border-t border-slate-900/60">
          <TRexRunnerGame />
        </section>

      </main>

      {/* Frame Preview Modal */}
      {previewFrame && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setPreviewFrame(null)}>
          <div className="relative max-w-4xl max-h-[85vh] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950" onClick={(e) => e.stopPropagation()}>
            <img src={previewFrame} alt="Frame Zoom" className="max-w-full h-auto max-h-[80vh] object-contain" />
            <button 
              onClick={() => setPreviewFrame(null)}
              className="absolute top-4 right-4 bg-slate-900/80 text-white p-2 rounded-full border border-slate-800 hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="p-3 bg-slate-950 text-center border-t border-slate-900">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Canvas Frame Zoom Reference</span>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-8 mt-24 text-center">
        <p className="text-xs text-slate-600">
          Powered by Google Gemini 3.5 Flash & Type Blueprint Generation. Reverse-engineered prompts are fully open-source.
        </p>
      </footer>

      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 animate-slide-in">
          <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md max-w-sm
            ${toastMessage.type === "success" 
              ? "bg-emerald-950/90 border-emerald-500/30 text-emerald-200" 
              : toastMessage.type === "error" 
                ? "bg-red-950/90 border-red-500/30 text-red-200" 
                : "bg-blue-950/90 border-blue-500/30 text-blue-200"
            }`}
          >
            {toastMessage.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            {toastMessage.type === "error" && <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />}
            {toastMessage.type === "info" && <Info className="w-5 h-5 text-blue-400 shrink-0" />}
            <p className="text-xs font-semibold leading-normal">{toastMessage.text}</p>
            <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white ml-auto">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Authentication Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl relative">
            <button 
              onClick={() => {
                setShowAuthModal(false);
                setAuthError(null);
                setShowGoogleAuthGuide(false);
              }}
              className="absolute top-4 right-4 text-slate-500 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-6">
              {/* Tabs */}
              <div className="flex border-b border-slate-800 mb-6">
                <button
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                    setShowGoogleAuthGuide(false);
                  }}
                  className={`flex-1 pb-3 text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer
                    ${authMode === "login" 
                      ? "border-violet-500 text-violet-400" 
                      : "border-transparent text-slate-500 hover:text-slate-300"}`}
                >
                  Sign In
                </button>
                <button
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthError(null);
                    setShowGoogleAuthGuide(false);
                  }}
                  className={`flex-1 pb-3 text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer
                    ${authMode === "signup" 
                      ? "border-violet-500 text-violet-400" 
                      : "border-transparent text-slate-500 hover:text-slate-300"}`}
                >
                  Sign Up
                </button>
              </div>

              <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                <img src="/favicon.svg" alt="PROMPT Logo" className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                {authMode === "login" ? "Welcome Back to PROMPT" : "Create Creator Account"}
              </h3>
              <p className="text-xs text-slate-400 mb-6">
                {authMode === "login" 
                  ? "Access your custom coin balance, history, and premium subscription features." 
                  : "Sign up today to receive 20 free credits and unlock history tracking."}
              </p>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-3 py-2.5 rounded-xl text-xs mb-4 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {showGoogleAuthGuide && (
                <div className="bg-slate-950/80 border border-amber-500/30 rounded-xl p-4 mb-5 text-xs space-y-3 shadow-inner">
                  <div className="flex items-center gap-2 text-amber-400 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>How to Enable Google Sign-In:</span>
                  </div>
                  <ol className="list-decimal pl-4 space-y-2 text-slate-300 font-sans leading-relaxed">
                    <li>Go to the <a href="https://console.firebase.google.com" target="_blank" rel="noopener noreferrer" className="text-violet-400 font-semibold underline hover:text-violet-300">Firebase Console</a></li>
                    <li>Select your project <strong>json101-bcc0b</strong></li>
                    <li>Click <strong>Authentication</strong> in the left-hand navigation menu</li>
                    <li>Navigate to the <strong>Sign-in method</strong> tab</li>
                    <li>Click <strong>Add new provider</strong> and choose <strong>Google</strong></li>
                    <li>Toggle the <strong>Enable</strong> switch, choose a project support email, and click <strong>Save</strong></li>
                  </ol>
                  <p className="text-[11px] text-slate-400 italic">
                    💡 In the meantime, you can instantly create an account and log in using the <strong>Email Address</strong> and <strong>Password</strong> fields below!
                  </p>
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === "signup" && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Username</label>
                    <input
                      type="text"
                      required
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                      placeholder="e.g. cinematic_wizard"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="creator@example.com"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-violet-950 flex items-center justify-center gap-2 cursor-pointer mt-6"
                >
                  <LogIn className="w-4 h-4" />
                  {authMode === "login" ? "Sign In to Account" : "Register and Claim 20 Coins"}
                </button>

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                    <span className="bg-slate-900 px-2 text-slate-500">Or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full bg-slate-950 border border-slate-850 hover:bg-slate-900 text-slate-200 hover:text-white font-bold py-2.5 px-4 rounded-xl text-xs tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <svg className="w-4 h-4 text-red-400 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.24 10.285V13.4h6.887C18.2 15.614 15.645 18 12.24 18c-3.86 0-7-3.14-7-7s3.14-7 7-7c1.73 0 3.3.66 4.5 1.74l2.42-2.42C17.29 1.83 14.92 1 12.24 1 6.58 1 2 5.58 2 11.24s4.58 10.24 10.24 10.24c5.92 0 9.85-4.16 9.85-10.02 0-.68-.08-1.18-.2-1.68H12.24z"/>
                  </svg>
                  <span>Sign In with Google</span>
                </button>
              </form>



            </div>
          </div>
        </div>
      )}

      {/* Gemini API Key Modal */}
      {showApiKeyModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative p-6 space-y-6 animate-fadeIn">
            <button 
              onClick={() => setShowApiKeyModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition-all z-10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="bg-violet-500/10 p-2.5 rounded-xl border border-violet-500/20">
                <Key className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  AI Provider Settings
                </h2>
                <p className="text-xs text-slate-400">Configure your active model provider and personal API Keys</p>
              </div>
            </div>

            {/* Provider Selector tabs */}
            <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800/85">
              <button
                type="button"
                onClick={() => {
                  setProvider("gemini");
                  setTestKeyStatus("idle");
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  provider === "gemini" 
                    ? "bg-violet-600 text-white shadow-sm" 
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Google Gemini
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvider("claude");
                  setTestKeyStatus("idle");
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  provider === "claude" 
                    ? "bg-violet-600 text-white shadow-sm" 
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Anthropic Claude
              </button>
            </div>

            <div className="space-y-4">
              {provider === "gemini" ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Your Gemini API Key
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        value={customApiKey}
                        onChange={(e) => {
                          setCustomApiKey(e.target.value);
                          setTestKeyStatus("idle");
                        }}
                        placeholder="AIzaSy..."
                        className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-200 placeholder:text-slate-700 transition-all outline-none pr-10"
                      />
                      {customApiKey && (
                        <button
                          onClick={() => {
                            setCustomApiKey("");
                            setTestKeyStatus("idle");
                          }}
                          className="absolute right-3 top-3 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                          title="Clear key"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <a 
                        href="https://aistudio.google.com/apikey" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="text-[10px] text-violet-400 hover:text-violet-300 hover:underline flex items-center gap-1 transition-all"
                      >
                        <Sparkles className="w-3 h-3 text-violet-400 animate-pulse" /> Get key from Google AI Studio (Free)
                      </a>
                    </div>
                  </div>

                  <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3.5 text-[11px] text-emerald-400 leading-relaxed space-y-1 select-none">
                    <div className="font-bold flex items-center gap-1.5 text-emerald-300 text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Why connect your own key?</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-1">
                      <li><strong>Zero Server Timeouts:</strong> All requests are executed directly from your browser, bypassing proxy timeout boundaries.</li>
                      <li><strong>Bypass Shared Proxy Limits:</strong> Ensures fast, uninterrupted analysis.</li>
                    </ul>
                  </div>

                  {/* Force Browser-Side API Calls Option */}
                  <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3.5 space-y-2">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceClientSide}
                        onChange={(e) => setForceClientSide(e.target.checked)}
                        className="mt-0.5 rounded border-slate-800 bg-slate-900 text-violet-600 focus:ring-violet-500/30 focus:ring-offset-slate-950 cursor-pointer h-3.5 w-3.5"
                      />
                      <div className="select-none">
                        <span className="text-[11px] font-bold text-slate-300 block leading-tight">
                          Run Requests Directly in Browser
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5 leading-relaxed">
                          Send prompts directly to Google Gemini from your browser instead of proxying through our servers. This ensures maximum speeds, zero queues, and prevents proxy timeouts.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Your Claude API Key
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        value={customClaudeApiKey}
                        onChange={(e) => {
                          setCustomClaudeApiKey(e.target.value);
                          setTestKeyStatus("idle");
                        }}
                        placeholder="sk-ant-api03-..."
                        className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-200 placeholder:text-slate-700 transition-all outline-none pr-10"
                      />
                      {customClaudeApiKey && (
                        <button
                          onClick={() => {
                            setCustomClaudeApiKey("");
                            setTestKeyStatus("idle");
                          }}
                          className="absolute right-3 top-3 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                          title="Clear key"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <a 
                        href="https://console.anthropic.com/" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="text-[10px] text-amber-400 hover:text-amber-300 hover:underline flex items-center gap-1 transition-all"
                      >
                        <Zap className="w-3 h-3 text-amber-400 animate-pulse" /> Get key from Anthropic Console
                      </a>
                    </div>
                  </div>

                  <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3.5 text-xs text-slate-400 leading-relaxed space-y-1">
                    <span className="text-[11px] font-bold text-slate-300 block">Claude API Routing</span>
                    <p>Claude requests will be securely routed through our server proxy using your custom API key. Browser CORS policy prevents direct Anthropic API calls.</p>
                  </div>
                </div>
              )}

              {/* Status Section */}
              {testKeyStatus !== "idle" && (
                <div className={`p-3 rounded-xl text-xs border flex items-start gap-2.5 animate-fadeIn ${
                  testKeyStatus === "success" 
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                    : "bg-red-500/10 text-red-400 border-red-500/20"
                }`}>
                  {testKeyStatus === "success" ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">API Key Verified!</span> Your custom {provider === "claude" ? "Claude" : "Gemini"} API Key is active, functional, and fully configured.
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Verification Failed:</span>
                        <p className="text-[11px] text-red-300 mt-1 font-mono break-all">{testKeyError}</p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestApiKey}
                  disabled={isTestingKey || !(provider === "claude" ? customClaudeApiKey : customApiKey).trim()}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 text-slate-200 text-xs font-bold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isTestingKey ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Verifying Connection...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                      Test & Verify Key
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowApiKeyModal(false)}
                  className="flex-1 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-all shadow-md shadow-violet-950 cursor-pointer text-center"
                >
                  Save and Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Coins & Pricing Modal */}
      {showCoinsModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl relative my-8">
            <button 
              onClick={() => {
                setShowCoinsModal(false);
                setPaymentStep("select");
              }}
              className="absolute top-4 right-4 text-slate-500 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition-all z-10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {paymentStep === "select" && (
              <div className="p-6 md:p-8 space-y-8">
                {/* Header */}
                <div className="text-center max-w-2xl mx-auto">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 font-semibold mb-3 font-mono">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    Coin Matrix Economy
                  </div>
                  <h2 className="text-2xl md:text-3xl font-black text-white">Upgrade Your Deconstruction Power</h2>
                  <p className="text-xs md:text-sm text-slate-400 mt-2">
                    Standard deconstruction requests utilize highly specialized Vision models. To subscribe or top up, click a plan below to connect with our admin team on WhatsApp, where they will manually credit your wallet. Coins are strictly adjusted via the Admin Console.
                  </p>
                </div>

                {/* Subscriptions Plans vs One-Time Packs Grid */}
                <div className="grid md:grid-cols-2 gap-8 items-start">
                  
                  {/* Left Column: Subscription Tiers */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Star className="w-4 h-4 text-violet-400" />
                      Premium Subscription Plans
                    </h3>

                    {/* Monthly Card */}
                    <div className="bg-slate-950 border border-slate-800 hover:border-violet-500/30 rounded-2xl p-5 relative overflow-hidden group transition-all duration-300">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/5 rounded-full blur-xl pointer-events-none" />
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <span className="text-[10px] bg-violet-500/10 text-violet-400 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">Pro Creator</span>
                          <h4 className="text-lg font-black text-slate-200 mt-1.5">Monthly Premium</h4>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-black text-white">$4.99</p>
                          <p className="text-[10px] text-slate-500 font-medium">per month</p>
                        </div>
                      </div>
                      <ul className="space-y-2 mb-6 text-xs text-slate-400">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          <span className="font-bold text-slate-300">400 Coins + 50 Bonus Coins monthly</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          <span>Credits instantly to your balance</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          <span>Priority prompt render speed</span>
                        </li>
                      </ul>
                      <button 
                        onClick={() => handleSubscribe("monthly", 4.99)}
                        className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Subscribe Monthly
                      </button>
                    </div>

                    {/* Annual Card */}
                    <div className="bg-slate-950 border-2 border-violet-500/40 hover:border-violet-500/60 rounded-2xl p-5 relative overflow-hidden group transition-all duration-300">
                      <div className="absolute top-0 right-0 bg-violet-600 text-white text-[9px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl">
                        Save 16%
                      </div>
                      <div className="absolute top-0 right-0 w-28 h-28 bg-violet-500/10 rounded-full blur-2xl pointer-events-none" />
                      <div className="flex justify-between items-start mb-4 flex-wrap gap-2">
                        <div>
                          <span className="text-[10px] bg-indigo-500/15 text-indigo-300 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">Studio Pro</span>
                          <h4 className="text-lg font-black text-slate-200 mt-1.5">Annual Unlimited</h4>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-black text-white">$49.99</p>
                          <p className="text-[10px] text-slate-500 font-medium">per year</p>
                        </div>
                      </div>
                      <ul className="space-y-2 mb-6 text-xs text-slate-400">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="font-bold text-slate-300">Unlimited video deconstruction</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>No coin limits for video analysis!</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>Advanced multi-vector API support</span>
                        </li>
                      </ul>
                      <button 
                        onClick={() => handleSubscribe("annual", 49.99)}
                        className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all shadow-md shadow-violet-950 cursor-pointer"
                      >
                        Subscribe Annual (Recommended)
                      </button>
                    </div>

                  </div>

                  {/* Right Column: One-Time Coin Refills */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <Zap className="w-4 h-4 text-amber-400" />
                      One-Time Coin Refill Packs
                    </h3>

                    {/* Coin pack 1 */}
                    <div className="bg-slate-950 border border-slate-800 hover:border-amber-500/20 rounded-xl p-4 flex items-center justify-between transition-all group">
                      <div className="flex items-center gap-3">
                        <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/25 text-amber-400">
                          <Coins className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-200 font-sans">Starter Coin Pack</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5 font-sans">Perfect for small deconstruction tasks</p>
                          <span className="text-[10px] font-bold text-amber-400 font-mono">+50 Coins</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white">$1.49</p>
                        <button 
                          onClick={() => handleBuyPack("Starter Coin Pack", 50, 1.49)}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-all mt-1.5 cursor-pointer"
                        >
                          Buy Pack
                        </button>
                      </div>
                    </div>

                    {/* Coin pack 2 */}
                    <div className="bg-slate-950 border-2 border-amber-500/20 hover:border-amber-500/40 rounded-xl p-4 flex items-center justify-between transition-all group relative">
                      <span className="absolute -top-2.5 right-4 bg-amber-500 text-slate-950 text-[8px] font-black uppercase px-2 py-0.5 rounded-md">
                        Best Seller
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/25 text-amber-400">
                          <Coins className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-200 font-sans">Creator Coin Pack</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5 font-sans">Standard refill for power creators</p>
                          <span className="text-[10px] font-bold text-amber-400 font-mono">+200 Coins</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white">$5.99</p>
                        <button 
                          onClick={() => handleBuyPack("Creator Coin Pack", 200, 5.99)}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-all mt-1.5 cursor-pointer"
                        >
                          Buy Pack
                        </button>
                      </div>
                    </div>

                    {/* Coin pack 3 */}
                    <div className="bg-slate-950 border border-slate-800 hover:border-amber-500/20 rounded-xl p-4 flex items-center justify-between transition-all group">
                      <div className="flex items-center gap-3">
                        <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/25 text-amber-400">
                          <Coins className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-200 font-sans">Professional Pack</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5 font-sans">Heavy workload and large files</p>
                          <span className="text-[10px] font-bold text-amber-400 font-mono">+1,000 Coins</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white">$29.99</p>
                        <button 
                          onClick={() => handleBuyPack("Professional Pack", 1000, 29.99)}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-all mt-1.5 cursor-pointer"
                        >
                          Buy Pack
                        </button>
                      </div>
                    </div>

                    <div className="bg-amber-500/5 border border-amber-500/15 p-4 rounded-xl text-center">
                      <Gift className="w-5 h-5 text-amber-400 mx-auto mb-1 animate-bounce" />
                      <p className="text-[11px] font-bold text-amber-300 font-sans">New & daily users receive 20 free coins every 24 hours!</p>
                      <p className="text-[9px] text-slate-500 mt-0.5 font-sans">Resets automatically based on your system timezone clock.</p>
                    </div>

                  </div>

                </div>
              </div>
            )}

            {paymentStep === "pay" && (
              <div className="p-6 md:p-8 max-w-md mx-auto">
                <div className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-violet-600/10 border border-violet-500/20 text-violet-400 mb-3">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-white">Secure Checkout Simulator</h3>
                  <p className="text-xs text-slate-400 mt-1 font-sans">
                    You are subscribing to / purchasing: <br />
                    <span className="text-violet-400 font-bold">{selectedPackName} (${selectedPackPrice})</span>
                  </p>
                </div>

                {paymentError && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-3 py-2.5 rounded-xl text-xs mb-4 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}

                <form onSubmit={handlePaymentSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Cardholder Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Alex Creator"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Card Number</label>
                    <input
                      type="text"
                      required
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        const formatted = val.match(/.{1,4}/g)?.join(" ") || val;
                        setCardNumber(formatted);
                      }}
                      placeholder="4111 2222 3333 4444"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Expiration</label>
                      <input
                        type="text"
                        required
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => {
                          let val = e.target.value.replace(/\D/g, "");
                          if (val.length > 2) {
                            val = val.substring(0, 2) + "/" + val.substring(2);
                          }
                          setCardExpiry(val);
                        }}
                        placeholder="MM/YY"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">CVC / CVV</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ""))}
                        placeholder="•••"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={paymentLoading}
                      className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {paymentLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-teal-200" />
                          <span>Processing Simulation...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                          <span>Authorize Payment (${selectedPackPrice})</span>
                        </>
                      )}
                    </button>
                    <p className="text-[9px] text-center text-slate-500 mt-2 font-sans">
                      Secure sandbox simulation. Do NOT enter real card numbers. Enter dummy numbers to proceed.
                    </p>
                  </div>
                </form>
              </div>
            )}

            {paymentStep === "success" && (
              <div className="p-8 max-w-md mx-auto text-center space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mx-auto animate-bounce">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-white">Payment Completed!</h3>
                <p className="text-xs text-slate-400 font-sans">
                  Your simulated purchase was approved and credited. Your coin wallet has been synchronized. Thank you for supporting PROMPT!
                </p>
                <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-500">Credited Coins:</span>
                  <span className="text-amber-400 font-bold">+{selectedPackCoins} Coins</span>
                </div>
                <button
                  onClick={() => {
                    setShowCoinsModal(false);
                    setPaymentStep("select");
                  }}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Return to Workspace
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Admin Control Console Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-red-500/30 rounded-2xl w-full max-w-6xl shadow-2xl relative my-4 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950/50">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <ShieldAlert className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    Administrator Workspace Console
                    <span className="text-[10px] tracking-widest uppercase font-bold bg-red-500/20 text-red-200 border border-red-500/40 px-2 py-0.5 rounded">
                      ROOT PRIVILEGES
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 font-sans">Manage systems, adjust user balances, toggle premium subscription keys, ban or purge client profiles.</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setShowAdminModal(false);
                  setSelectedAdminUser(null);
                }}
                className="text-slate-400 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body Grid */}
            <div className="flex-1 grid lg:grid-cols-12 overflow-hidden">
              {/* Left Side: Users List (7 Cols) */}
              <div className="lg:col-span-7 border-r border-slate-800 flex flex-col overflow-hidden p-5">
                {/* Search Bar and Stats */}
                <div className="space-y-4 mb-4">
                  <div className="flex gap-4">
                    <input 
                      type="text"
                      placeholder="Filter accounts by email, name or domain..."
                      value={adminSearchQuery}
                      onChange={(e) => setAdminSearchQuery(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-800 focus:border-red-500 focus:ring-1 focus:ring-red-500 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-600"
                    />
                    <button 
                      onClick={() => {
                        setAdminSearchQuery("");
                        loadAdminUsers();
                      }}
                      className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-slate-950/60 border border-slate-800/80 p-2 rounded-xl">
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none text-slate-400">Total Clients</p>
                      <p className="text-base font-black text-white mt-1 leading-none">{adminUsersList.length}</p>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800/80 p-2 rounded-xl">
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none text-slate-400">Subscribers</p>
                      <p className="text-base font-black text-violet-400 mt-1 leading-none">
                        {adminUsersList.filter(u => u.subscription !== "free").length}
                      </p>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800/80 p-2 rounded-xl">
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none text-slate-400">Banned Users</p>
                      <p className="text-base font-black text-red-400 mt-1 leading-none">
                        {adminUsersList.filter(u => u.isBanned).length}
                      </p>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800/80 p-2 rounded-xl">
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none text-slate-400">Coins Pool</p>
                      <p className="text-base font-black text-amber-400 mt-1 leading-none">
                        {adminUsersList.reduce((sum, u) => sum + (u.coins || 0), 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Users List Table Container */}
                <div className="flex-1 overflow-y-auto border border-slate-800 rounded-xl bg-slate-950/50">
                  <table className="w-full text-left text-xs font-sans">
                    <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0 z-10 text-[10px] uppercase tracking-wider font-bold">
                      <tr>
                        <th className="p-3">User & Email</th>
                        <th className="p-3">Plan</th>
                        <th className="p-3 text-right">Coins Balance</th>
                        <th className="p-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {adminUsersList
                        .filter(u => {
                          const query = adminSearchQuery.toLowerCase();
                          return u.email.toLowerCase().includes(query) || u.username.toLowerCase().includes(query);
                        })
                        .map((u) => {
                          const isSelected = selectedAdminUser?.email === u.email;
                          const isSelf = u.email === "gihan4707@gmail.com";
                          return (
                            <tr 
                              key={u.email}
                              onClick={() => handleAdminSelectUser(u)}
                              className={`hover:bg-slate-800/30 transition-all cursor-pointer ${isSelected ? "bg-red-500/10 border-l-2 border-l-red-500" : ""}`}
                            >
                              <td className="p-3">
                                <div className="font-bold text-slate-200 flex items-center gap-1.5">
                                  {u.username}
                                  {isSelf && (
                                    <span className="text-[7px] bg-red-500 text-white font-black px-1.5 py-0.5 rounded uppercase tracking-wider scale-95">
                                      Owner
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500 max-w-[200px] truncate">{u.email}</div>
                              </td>
                              <td className="p-3">
                                <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded font-mono ${
                                  u.subscription === "annual" ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" :
                                  u.subscription === "monthly" ? "bg-violet-500/10 text-violet-400 border border-violet-500/20" :
                                  "bg-slate-800 text-slate-400"
                                }`}>
                                  {u.subscription}
                                </span>
                              </td>
                              <td className="p-3 text-right font-bold text-slate-300 font-mono">
                                {u.coins}
                              </td>
                              <td className="p-3 text-center">
                                {u.isBanned ? (
                                  <span className="text-[8px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest animate-pulse">
                                    Banned
                                  </span>
                                ) : u.isAdmin ? (
                                  <span className="text-[8px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                                    Admin
                                  </span>
                                ) : (
                                  <span className="text-[8px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                                    Active
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Side: Editor & Detailed Log Panel (5 Cols) */}
              <div className="lg:col-span-5 bg-slate-950/40 p-5 overflow-y-auto flex flex-col space-y-6">
                {selectedAdminUser ? (
                  <div className="space-y-6">
                    {/* User profile details header */}
                    <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2 relative overflow-hidden">
                      {selectedAdminUser.isBanned && (
                        <div className="absolute top-0 right-0 bg-red-600 text-white font-bold text-[8px] px-3 py-1 uppercase tracking-widest rounded-bl">
                          Suspended Account
                        </div>
                      )}
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <User className="w-4 h-4 text-violet-400" />
                        Selected Account Context
                      </h3>
                      <div>
                        <p className="text-sm font-black text-white">{selectedAdminUser.username}</p>
                        <p className="text-xs font-mono text-slate-500">{selectedAdminUser.email}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                        <div>
                          <span className="text-slate-500">Subscription Status: </span>
                          <span className="font-bold text-slate-200 capitalize">{selectedAdminUser.subscription}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Daily Coins Timer: </span>
                          <span className="font-mono text-slate-300">
                            {selectedAdminUser.lastDailyClaim ? new Date(selectedAdminUser.lastDailyClaim).toLocaleDateString() : "Never"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Editor Form */}
                    <form onSubmit={handleAdminSaveUser} className="space-y-4 bg-slate-900 border border-slate-800 p-4 rounded-xl">
                      <h3 className="text-xs font-black text-white uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-1.5">
                        <Settings className="w-4 h-4 text-slate-400" />
                        Adjust Resource Allocation
                      </h3>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Modify Coin Balance</label>
                        <div className="flex gap-2">
                          <input 
                            type="number"
                            required
                            min={0}
                            max={1000000}
                            value={adminEditCoins}
                            onChange={(e) => setAdminEditCoins(parseInt(e.target.value) || 0)}
                            className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono outline-none"
                          />
                          <div className="flex gap-1">
                            <button 
                              type="button"
                              onClick={() => setAdminEditCoins(prev => Math.max(0, prev - 10))}
                              className="bg-slate-800 hover:bg-slate-700 px-2 rounded-xl text-xs font-bold text-slate-400"
                              title="-10 Coins"
                            >
                              -10
                            </button>
                            <button 
                              type="button"
                              onClick={() => setAdminEditCoins(prev => prev + 50)}
                              className="bg-slate-800 hover:bg-slate-700 px-2 rounded-xl text-xs font-bold text-amber-400"
                              title="+50 Coins"
                            >
                              +50
                            </button>
                            <button 
                              type="button"
                              onClick={() => setAdminEditCoins(prev => prev + 500)}
                              className="bg-slate-800 hover:bg-slate-700 px-2 rounded-xl text-xs font-bold text-indigo-400"
                              title="+500 Coins"
                            >
                              +500
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Subscription Tier Activation</label>
                        <select
                          value={adminEditSubscription}
                          onChange={(e) => setAdminEditSubscription(e.target.value as any)}
                          className="w-full bg-slate-950 border border-slate-800 focus:border-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                        >
                          <option value="free">FREE - Standard Tier (Requires Coins)</option>
                          <option value="monthly">MONTHLY - Premium Pro Plan (450 Coins Monthly - Non-Unlimited)</option>
                          <option value="annual">ANNUAL - Premium Master Director Plan (∞ Unlimited + Bonus)</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-gradient-to-r from-red-600 to-violet-600 hover:from-red-500 hover:to-violet-500 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <CheckCircle2 className="w-4 h-4 text-red-200" />
                        <span>Apply Balance Adjustments</span>
                      </button>
                    </form>

                    {/* Dangerous Administrative Options Block */}
                    <div className="bg-red-950/10 border border-red-900/30 p-4 rounded-xl space-y-3">
                      <h4 className="text-xs font-black text-red-400 uppercase tracking-wider border-b border-red-900/20 pb-1 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-red-400" />
                        Danger Zone Restrictions
                      </h4>

                      <div className="flex flex-col sm:flex-row gap-2">
                        {/* Ban / Unban user */}
                        <button
                          type="button"
                          onClick={() => handleAdminToggleBan(selectedAdminUser.email)}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            selectedAdminUser.isBanned 
                              ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/30" 
                              : "bg-amber-600/20 hover:bg-amber-600/30 border border-amber-600/40 text-amber-200"
                          }`}
                          disabled={selectedAdminUser.email === "gihan4707@gmail.com"}
                        >
                          {selectedAdminUser.isBanned ? (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              <span>Lift Account Ban</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Ban & Block Account</span>
                            </>
                          )}
                        </button>

                        {/* Permanent Delete */}
                        <button
                          type="button"
                          onClick={() => handleAdminDeleteUser(selectedAdminUser.email)}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            deleteConfirmEmail === selectedAdminUser.email
                              ? "bg-red-600 text-white border-2 border-white font-black hover:bg-red-500 shadow-lg shadow-red-950/50 animate-pulse"
                              : "bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-200"
                          }`}
                          disabled={selectedAdminUser.email === "gihan4707@gmail.com"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deleteConfirmEmail === selectedAdminUser.email ? "Confirm Purge" : "Purge User Record"}</span>
                        </button>
                      </div>
                    </div>

                    {/* Transaction Logs for the Selected User */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                        <History className="w-4 h-4 text-slate-500" />
                        Client Transaction Logs
                      </h4>
                      <div className="max-h-[150px] overflow-y-auto border border-slate-800 rounded-xl bg-slate-950/60 divide-y divide-slate-800/40">
                        {selectedAdminUser.history && selectedAdminUser.history.length > 0 ? (
                          selectedAdminUser.history.map((tx) => (
                            <div key={tx.id} className="p-2.5 text-[10px] flex justify-between items-center hover:bg-slate-900/40 transition-colors">
                              <div className="space-y-0.5">
                                <p className="font-bold text-slate-300 leading-none">{tx.description}</p>
                                <p className="text-slate-500 leading-none">{new Date(tx.timestamp).toLocaleString()}</p>
                              </div>
                              <span className={`font-mono font-bold shrink-0 ${
                                tx.type === "claim" || tx.type === "purchase" ? "text-emerald-400" :
                                tx.type === "spend" ? "text-amber-400" : "text-violet-400"
                              }`}>
                                {tx.type === "claim" || tx.type === "purchase" ? "+" : tx.type === "spend" ? "-" : ""}
                                {tx.amount > 0 ? tx.amount : ""}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-slate-600 text-xs">No historic ledger logs on record.</div>
                        )}
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-600">
                    <Users className="w-12 h-12 text-slate-800 mb-2 animate-pulse" />
                    <p className="text-xs font-bold text-slate-400">No Account Selected</p>
                    <p className="text-[10px] text-slate-500 mt-1 max-w-[240px]">Select any client profile on the left column to modify balances, grant plans, ban, or inspect logs.</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* History Log Modal */}
      {showHistoryModal && currentUser && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl relative">
            <button 
              onClick={() => setShowHistoryModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-6 space-y-6">
              <div className="flex items-center gap-2">
                <div className="bg-violet-500/10 p-1.5 rounded-lg border border-violet-500/20 text-violet-400">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white font-sans">Coin Usage & Refill History</h3>
                  <p className="text-xs text-slate-400 font-sans">Track balance deconstruction deducts, subscription plans, and daily free coin bonus claims.</p>
                </div>
              </div>

              <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {currentUser.history.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 text-xs font-sans">
                    No transactions recorded on this account yet.
                  </div>
                ) : (
                  currentUser.history.map((tx) => (
                    <div key={tx.id} className="bg-slate-950/70 border border-slate-900 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-1.5 rounded-lg border shrink-0 mt-0.5
                          ${tx.type === "spend" 
                            ? "bg-red-500/10 border-red-500/15 text-red-400" 
                            : tx.type === "claim" 
                              ? "bg-emerald-500/10 border-emerald-500/15 text-emerald-400"
                              : "bg-violet-500/10 border-violet-500/15 text-violet-400"
                          }`}
                        >
                          {tx.type === "spend" ? (
                            <TrendingUp className="w-4 h-4 rotate-180" />
                          ) : tx.type === "claim" ? (
                            <Gift className="w-4 h-4" />
                          ) : (
                            <Coins className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-200 truncate font-sans">{tx.description}</p>
                          <p className="text-[10px] text-slate-500 font-mono mt-0.5">{new Date(tx.timestamp).toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`text-xs font-bold font-mono
                          ${tx.type === "spend" ? "text-red-400" : "text-emerald-400"}`}>
                          {tx.type === "spend" ? "-" : "+"}{tx.amount}
                        </span>
                        <p className="text-[8px] text-slate-500 uppercase tracking-widest font-mono mt-0.5">{tx.type}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider font-sans">Active Subscription:</span>
                  <span className="text-[10px] bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded-md font-black uppercase font-mono tracking-widest">
                    {currentUser.subscription}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setShowHistoryModal(false);
                    setShowCoinsModal(true);
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Buy Refills
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
