import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase body size limits for base64 frames (approx. 5 frames can be around 2MB to 10MB depending on video scale)
  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ limit: "25mb", extended: true }));

  const USERS_DB_PATH = path.join(process.cwd(), "users_db.json");

  // Helper to load accounts from JSON or initialize defaults
  function loadServerAccounts() {
    const defaultAccounts = {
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
        lastDailyClaim: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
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

    try {
      if (fs.existsSync(USERS_DB_PATH)) {
        const fileData = fs.readFileSync(USERS_DB_PATH, "utf-8");
        return JSON.parse(fileData);
      } else {
        fs.writeFileSync(USERS_DB_PATH, JSON.stringify(defaultAccounts, null, 2), "utf-8");
        return defaultAccounts;
      }
    } catch (err) {
      console.error("Error reading users db, using defaults", err);
      return defaultAccounts;
    }
  }

  // Helper to save accounts to JSON
  function saveServerAccounts(accounts: any) {
    try {
      fs.writeFileSync(USERS_DB_PATH, JSON.stringify(accounts, null, 2), "utf-8");
    } catch (err) {
      console.error("Error writing to users db", err);
    }
  }

  // Initialize Gemini Client
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
      timeout: 180000,
    },
  });

  // Helper to retry Gemini API requests on transient errors with exponential backoff
  async function generateContentWithRetry(activeAi: any, options: any, maxRetries = 4, initialDelayMs = 1500) {
    let attempt = 0;
    while (true) {
      try {
        return await activeAi.models.generateContent(options);
      } catch (err: any) {
        attempt++;
        const errMsg = err.message || "";
        const isTransient = 
          errMsg.includes("503") || 
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("504") || 
          errMsg.includes("DEADLINE_EXCEEDED") ||
          errMsg.includes("rate limit") ||
          errMsg.includes("429") ||
          err.status === 503 ||
          err.status === 504 ||
          err.status === 429 ||
          err.code === 503 ||
          err.code === 504 ||
          err.code === 429;

        if (isTransient && attempt < maxRetries) {
          const delay = initialDelayMs * Math.pow(2, attempt - 1);
          console.warn(`Gemini API returned transient error (attempt ${attempt}/${maxRetries}). Retrying in ${delay}ms... Error:`, errMsg);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw err;
      }
    }
  }

  // Helper to call Claude (Anthropic) API with retry on transient errors
  async function callClaudeWithRetry(apiKey: string, body: any, maxRetries = 4, initialDelayMs = 1500) {
    let attempt = 0;
    while (true) {
      try {
        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          let errData;
          try {
            errData = JSON.parse(errText);
          } catch {
            errData = { error: { message: errText } };
          }
          const errMsg = errData?.error?.message || errText || `HTTP status ${response.status}`;
          const isTransient =
            response.status === 429 ||
            response.status === 503 ||
            response.status === 504 ||
            errMsg.toLowerCase().includes("overloaded") ||
            errMsg.toLowerCase().includes("rate limit");

          if (isTransient && attempt < maxRetries) {
            attempt++;
            const delay = initialDelayMs * Math.pow(2, attempt - 1);
            console.warn(`Claude API returned transient error (${response.status}) (attempt ${attempt}/${maxRetries}). Retrying in ${delay}ms... Error:`, errMsg);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          throw new Error(`Claude API Error: ${errMsg}`);
        }

        return await response.json();
      } catch (err: any) {
        attempt++;
        const errMsg = err.message || "";
        const isTransient =
          errMsg.includes("429") ||
          errMsg.includes("503") ||
          errMsg.includes("504") ||
          errMsg.toLowerCase().includes("overloaded") ||
          errMsg.toLowerCase().includes("rate limit") ||
          errMsg.toLowerCase().includes("fetch failed");

        if (isTransient && attempt < maxRetries) {
          const delay = initialDelayMs * Math.pow(2, attempt - 1);
          console.warn(`Claude API request failed (attempt ${attempt}/${maxRetries}). Retrying in ${delay}ms... Error:`, errMsg);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw err;
      }
    }
  }

  // API Healthcheck
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Server is healthy" });
  });

  // Get all registered server accounts for admin
  app.get("/api/admin/accounts", (req, res) => {
    const accounts = loadServerAccounts();
    res.json(Object.values(accounts));
  });

  // Sync / create / update a user account
  app.post("/api/sync-account", (req, res) => {
    try {
      const user = req.body;
      if (!user || !user.email) {
        return res.status(400).json({ error: "Invalid user data" });
      }
      const emailKey = user.email.toLowerCase().trim();
      const accounts = loadServerAccounts();
      
      accounts[emailKey] = {
        ...accounts[emailKey],
        ...user,
        email: emailKey // Ensure email is lowercase and matches the key
      };

      saveServerAccounts(accounts);
      res.json({ success: true, user: accounts[emailKey] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Sync delete a user account
  app.post("/api/delete-account", (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Missing email" });
      }
      const emailKey = email.toLowerCase().trim();
      const accounts = loadServerAccounts();
      if (accounts[emailKey]) {
        delete accounts[emailKey];
        saveServerAccounts(accounts);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API to analyze video frames
  app.post("/api/analyze-video", async (req: express.Request, res: express.Response) => {
    try {
      const { frames, customApiKey, customClaudeApiKey, provider, promptStyleGuidance } = req.body;
      if (!frames || !Array.isArray(frames) || frames.length === 0) {
        return res.status(400).json({ error: "Missing or invalid frames data. Please provide an array of base64 images." });
      }

      const isClaude = provider === "claude";

      if (isClaude) {
        const activeClaudeApiKey = (customClaudeApiKey as string || "").trim() || req.headers["x-claude-api-key"] as string || process.env.ANTHROPIC_API_KEY;

        if (!activeClaudeApiKey) {
          return res.status(400).json({ 
            error: "No Claude API Key found. Please configure the ANTHROPIC_API_KEY environment variable, or enter your custom Claude API key in the top-right settings drawer." 
          });
        }

        // Convert frames to parts compatible with Anthropic message format
        const imageParts = frames.map((base64Str: string) => {
          const mimeMatch = base64Str.match(/^data:(image\/[a-zA-Z+]+);base64,/);
          const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
          const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
          return {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: mimeType,
              data: cleanBase64,
            },
          };
        });

        const systemInstruction = "You are a world-class AI video generation prompt engineer and cinematographer. Your task is to analyze keyframes to completely reverse-engineer the original scene. You provide highly precise, cinematic language that translates visual properties into descriptive text optimized for state-of-the-art text-to-video diffusion engines.";
        
        let userPrompt = `
          Below are sequential keyframes extracted from a video clip.
          Deconstruct these keyframes to extract narrative motion, physics, camera layout, atmosphere, and styling.
          
          Generate a highly detailed, professional prompt optimized for text-to-video diffusion models like Sora, Runway Gen-3, Kling, or Luma Dream Machine.
          
          In your full_optimized_prompt, ensure it flows beautifully as a cohesive description that guides the generator flawlessly. Do not use buzzwords like "photorealistic" or "ultra-high quality". Instead, describe concrete details that imply quality, such as camera lens depth of field (e.g. "shallow depth of field, filmed on 35mm lens"), exact light behavior (e.g. "volumetric light beams filtering through heavy condensation"), material physics, and human expressions.
        `;

        if (promptStyleGuidance && typeof promptStyleGuidance === "string" && promptStyleGuidance.trim()) {
          userPrompt += `\n\nCRITICAL USER DIRECTION on how the final prompt and analysis should be styled/written:\n"${promptStyleGuidance.trim()}"\n\nEnsure that you strictly adhere to these instructions when describing the scene and when generating the full_optimized_prompt.`;
        }

        userPrompt += `\n\nYou MUST return your entire output as a valid, parsable JSON object. Do not include any explanations, preambles, or conversational text outside of the JSON block. Return exactly the following JSON structure:
{
  "subject_details": "Vivid, rich description of the main subjects, characters, actions, clothing, physical details, and expressions.",
  "motion_and_action": "Detailed description of physical actions, environmental physics, natural movements, fluid dynamics, and motion speed.",
  "environment_and_setting": "Setting, background context, climate, season, era, architectural styles, props, and spatial details.",
  "lighting_and_color": "Lighting conditions, volumetric shadows, light sources, color grade, mood, contrast levels, and chromatic aesthetic.",
  "camera_composition": "Specific camera shot types (close-up, wide), camera movements (pan, glide, drone zoom), lens attributes (anamorphic, 50mm, shallow focus), and perspective.",
  "negative_prompt_suggestions": "Avoidance attributes: undesirable elements to filter out like morphing artifacts, text watermark overlay, unstable flickering, flat 2D rendering, or cartoon line-art (unless intended).",
  "aspect_ratio_recommendation": "Recommended aspect ratio based on video format (e.g., 16:9 for cinematic landscape, 9:16 for vertical shorts, 1:1 square, or 21:9 ultra-wide) with a 1-sentence justification.",
  "full_optimized_prompt": "The complete, consolidated video prompt combining all sensory and camera cues into a masterfully crafted, single cohesive paragraph."
}`;

        const claudeResponse = await callClaudeWithRetry(activeClaudeApiKey, {
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 4000,
          system: systemInstruction,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text" as const,
                  text: userPrompt
                },
                ...imageParts
              ]
            }
          ]
        });

        const generatedText = claudeResponse?.content?.[0]?.text;
        if (!generatedText) {
          throw new Error("Empty response returned from the Claude model.");
        }

        let jsonStr = generatedText.trim();
        const codeBlockMatch = jsonStr.match(/```json\s*([\s\S]*?)\s*```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1];
        } else {
          const braceMatch = jsonStr.match(/({[\s\S]*})/);
          if (braceMatch) {
            jsonStr = braceMatch[1];
          }
        }

        const parsedData = JSON.parse(jsonStr.trim());
        return res.json(parsedData);
      } else {
        const activeApiKey = (customApiKey as string || "").trim() || req.headers["x-gemini-api-key"] as string || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
          return res.status(400).json({ 
            error: "No Gemini API Key found. Please configure the GEMINI_API_KEY environment variable, or enter your custom API key in the top-right settings drawer." 
          });
        }

        // Create or reuse Gemini client
        const activeAi = activeApiKey === process.env.GEMINI_API_KEY 
          ? ai 
          : new GoogleGenAI({
              apiKey: activeApiKey,
              httpOptions: {
                headers: {
                  "User-Agent": "aistudio-build",
                },
                timeout: 180000,
              },
            });

        // Convert frames to parts compatible with @google/genai
        const imageParts = frames.map((base64Str: string) => {
          // Strip out mime type header if present
          const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
          return {
            inlineData: {
              mimeType: "image/jpeg",
              data: cleanBase64,
            },
          };
        });

        let userPrompt = `
          Below are sequential keyframes extracted from a video clip.
          Deconstruct these keyframes to extract narrative motion, physics, camera layout, atmosphere, and styling.
          
          Generate a highly detailed, professional prompt optimized for text-to-video diffusion models like Sora, Runway Gen-3, Kling, or Luma Dream Machine.
          
          In your full_optimized_prompt, ensure it flows beautifully as a cohesive description that guides the generator flawlessly. Do not use buzzwords like "photorealistic" or "ultra-high quality". Instead, describe concrete details that imply quality, such as camera lens depth of field (e.g. "shallow depth of field, filmed on 35mm lens"), exact light behavior (e.g. "volumetric light beams filtering through heavy condensation"), material physics, and human expressions.
        `;

        if (promptStyleGuidance && typeof promptStyleGuidance === "string" && promptStyleGuidance.trim()) {
          userPrompt += `\n\nCRITICAL USER DIRECTION on how the final prompt and analysis should be styled/written:\n"${promptStyleGuidance.trim()}"\n\nEnsure that you strictly adhere to these instructions when describing the scene and when generating the full_optimized_prompt.`;
        }

        const response = await generateContentWithRetry(activeAi, {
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

        // Return the parsed JSON
        const parsedData = JSON.parse(generatedText.trim());
        res.json(parsedData);
      }
    } catch (err: any) {
      console.error("Error analyzing video:", err);
      res.status(500).json({ error: err.message || "An unexpected error occurred during processing." });
    }
  });

  // API to perform object replacement in a video using a replacement image
  app.post("/api/object-swap", async (req: express.Request, res: express.Response) => {
    try {
      const { frames, replacementImage, replacementDescription, customApiKey, customClaudeApiKey, provider, promptStyleGuidance } = req.body;
      
      if (!frames || !Array.isArray(frames) || frames.length === 0) {
        return res.status(400).json({ error: "Missing or invalid video frames data." });
      }
      
      if (!replacementImage) {
        return res.status(400).json({ error: "Missing replacement image data. Please upload a reference image of the object to swap in." });
      }

      const isClaude = provider === "claude";

      if (isClaude) {
        const activeClaudeApiKey = (customClaudeApiKey as string || "").trim() || req.headers["x-claude-api-key"] as string || process.env.ANTHROPIC_API_KEY;

        if (!activeClaudeApiKey) {
          return res.status(400).json({ 
            error: "No Claude API Key found. Please configure the ANTHROPIC_API_KEY environment variable, or enter your custom Claude API key in the top-right settings drawer." 
          });
        }

        const videoFrameParts = frames.map((base64Str: string) => {
          const mimeMatch = base64Str.match(/^data:(image\/[a-zA-Z+]+);base64,/);
          const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
          const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
          return {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: mimeType,
              data: cleanBase64,
            },
          };
        });

        const mimeMatch2 = replacementImage.match(/^data:(image\/[a-zA-Z+]+);base64,/);
        const mimeType2 = mimeMatch2 ? mimeMatch2[1] : "image/jpeg";
        const cleanReplacementBase64 = replacementImage.includes(",") ? replacementImage.split(",")[1] : replacementImage;
        const replacementPart = {
          type: "image" as const,
          source: {
            type: "base64" as const,
            media_type: mimeType2,
            data: cleanReplacementBase64,
          },
        };

        const systemInstruction = "You are an elite Hollywood visual effects (VFX) supervisor and multi-modal AI video prompt designer. Your specialty is taking existing footage and seamlessly substituting primary objects or characters with new ones, keeping physical and lighting integrity indistinguishable from reality.";

        let userPrompt = `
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

        if (promptStyleGuidance && typeof promptStyleGuidance === "string" && promptStyleGuidance.trim()) {
          userPrompt += `\n\nCRITICAL USER DIRECTION on how the final prompt and analysis should be styled/written:\n"${promptStyleGuidance.trim()}"\n\nEnsure that you strictly adhere to these instructions when generating the full_optimized_swap_prompt and describing the integration.`;
        }

        userPrompt += `\n\nYou MUST return your entire output as a valid, parsable JSON object. Do not include any explanations, preambles, or conversational text outside of the JSON block. Return exactly the following JSON structure:
{
  "original_subject_identified": "Identify the main object or subject detected in the original video, along with its color, material, and role.",
  "replacement_subject_details": "Describe the new replacement object from the uploaded image, analyzing its key physical details, texture, and visual signatures.",
  "unified_swap_strategy": "Step-by-step description of how the original object is swapped with the new object, matching its exact coordinate boundaries and 3D spatial orientation.",
  "lighting_and_interaction": "Detail how the replacement object is illuminated by the scene's ambient lights, cast shadows, dynamic highlights, and specular reflections.",
  "motion_preservation": "Specify how the replacement object inherits and follows the original motion path, momentum, camera tracking flow, and environmental collisions.",
  "full_optimized_swap_prompt": "The complete, master video generation prompt in a single, beautifully cohesive cinematic paragraph. This prompt instructs AI video generation tools to render the entire scene with the replacement object seamlessly integrated, maintaining the exact camera movement, lens properties, and atmospheric conditions of the original."
}`;

        const claudeResponse = await callClaudeWithRetry(activeClaudeApiKey, {
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 4000,
          system: systemInstruction,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text" as const,
                  text: userPrompt
                },
                ...videoFrameParts,
                {
                  type: "text" as const,
                  text: "Here is the reference image of the object to be swapped in as the new main subject:"
                },
                replacementPart
              ]
            }
          ]
        });

        const generatedText = claudeResponse?.content?.[0]?.text;
        if (!generatedText) {
          throw new Error("Empty response returned from the Claude model.");
        }

        let jsonStr = generatedText.trim();
        const codeBlockMatch = jsonStr.match(/```json\s*([\s\S]*?)\s*```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1];
        } else {
          const braceMatch = jsonStr.match(/({[\s\S]*})/);
          if (braceMatch) {
            jsonStr = braceMatch[1];
          }
        }

        const parsedData = JSON.parse(jsonStr.trim());
        res.json(parsedData);
      } else {
        const activeApiKey = (customApiKey as string || "").trim() || req.headers["x-gemini-api-key"] as string || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
          return res.status(400).json({ 
            error: "No Gemini API Key found. Please configure the GEMINI_API_KEY environment variable, or enter your custom API key in the top-right settings drawer." 
          });
        }

        // Create or reuse Gemini client
        const activeAi = activeApiKey === process.env.GEMINI_API_KEY 
          ? ai 
          : new GoogleGenAI({
              apiKey: activeApiKey,
              httpOptions: {
                headers: {
                  "User-Agent": "aistudio-build",
                },
                timeout: 180000,
              },
            });

        // Convert video frames to parts
        const videoFrameParts = frames.map((base64Str: string) => {
          const cleanBase64 = base64Str.includes(",") ? base64Str.split(",")[1] : base64Str;
          return {
            inlineData: {
              mimeType: "image/jpeg",
              data: cleanBase64,
            },
          };
        });

        // Convert replacement image to part
        const cleanReplacementBase64 = replacementImage.includes(",") ? replacementImage.split(",")[1] : replacementImage;
        const replacementPart = {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanReplacementBase64,
          },
        };

        let userPrompt = `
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

        if (promptStyleGuidance && typeof promptStyleGuidance === "string" && promptStyleGuidance.trim()) {
          userPrompt += `\n\nCRITICAL USER DIRECTION on how the final prompt and analysis should be styled/written:\n"${promptStyleGuidance.trim()}"\n\nEnsure that you strictly adhere to these instructions when generating the full_optimized_swap_prompt and describing the integration.`;
        }

        const response = await generateContentWithRetry(activeAi, {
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

        const parsedData = JSON.parse(generatedText.trim());
        res.json(parsedData);
      }
    } catch (err: any) {
      console.error("Error executing object swap analysis:", err);
      res.status(500).json({ error: err.message || "An unexpected error occurred during object swap analysis." });
    }
  });

  // API to improve or polish a user-provided prompt or description using Gemini or Claude
  app.post("/api/improve-prompt", async (req: express.Request, res: express.Response) => {
    try {
      const { prompt, customApiKey, customClaudeApiKey, provider } = req.body;
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "Please enter a description or prompt to improve." });
      }

      const isClaude = provider === "claude";

      const systemPrompt = `You are an expert AI cinematic prompt engineer specializing in text-to-video and text-to-image diffusion models (such as Sora, Midjourney, Kling, Runway Gen-3, Luma Dream Machine, and Stable Diffusion).
Your task is to take a simple, basic description of an object or a scene, and expand it into a highly detailed, cinematic, and descriptive prompt.

Follow these strict guidelines:
1. Enhance the details of the subject (textures, materials, intricate patterns, colors, physical properties).
2. Describe the lighting and atmosphere vividly (e.g., cinematic rim lighting, volumetric soft glows, golden hour light beams, high contrast shadows, cybernetic neon reflections).
3. Specify camera composition, angle, and lens qualities (e.g., close-up shot, shallow depth of field, sharp focus, captured on anamorphic 35mm lens, subtle camera pan, slow-motion physics).
4. Do NOT use generic buzzwords like "photorealistic", "ultra-high quality", "hyperrealistic", "4k", "8k". Instead, use descriptive language that implies high quality (e.g., "fine micro-textures, crisp dust motes visible in the air, natural hand-held camera jitter").
5. Keep the final output concise but dense with cinematic imagery, typically between 2 to 4 rich sentences.
6. Return ONLY the improved prompt. Do NOT include any explanations, preambles, introductory lines, or markdown formatting (like quotes or backticks). Start directly with the improved prompt content.`;

      if (isClaude) {
        const activeClaudeApiKey = (customClaudeApiKey as string || "").trim() || req.headers["x-claude-api-key"] as string || process.env.ANTHROPIC_API_KEY;

        if (!activeClaudeApiKey) {
          return res.status(400).json({ 
            error: "No Claude API Key found. Please configure the ANTHROPIC_API_KEY environment variable, or enter your custom Claude API key in the top-right settings drawer." 
          });
        }

        const claudeResponse = await callClaudeWithRetry(activeClaudeApiKey, {
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 1000,
          system: systemPrompt,
          messages: [
            {
              role: "user",
              content: prompt
            }
          ]
        });

        const responseText = claudeResponse?.content?.[0]?.text;
        if (!responseText) {
          throw new Error("Empty response returned from Claude.");
        }

        res.json({ improvedPrompt: responseText.trim() });
      } else {
        const activeApiKey = (customApiKey as string || "").trim() || req.headers["x-gemini-api-key"] as string || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
          return res.status(400).json({ 
            error: "No Gemini API Key found. Please configure the GEMINI_API_KEY environment variable, or enter your custom API key in the top-right settings drawer." 
          });
        }

        // Create or reuse Gemini client
        const activeAi = activeApiKey === process.env.GEMINI_API_KEY 
          ? ai 
          : new GoogleGenAI({
              apiKey: activeApiKey,
              httpOptions: {
                headers: {
                  "User-Agent": "aistudio-build",
                },
                timeout: 180000,
              },
            });

        const response = await generateContentWithRetry(activeAi, {
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.8,
          }
        });

        if (!response || !response.text) {
          throw new Error("Empty response returned from the Gemini model.");
        }

        res.json({ improvedPrompt: response.text.trim() });
      }
    } catch (err: any) {
      console.error("Error improving prompt:", err);
      res.status(500).json({ error: err.message || "An unexpected error occurred during prompt improvement." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
