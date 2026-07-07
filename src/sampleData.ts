export interface AnalysisOutput {
  subject_details: string;
  motion_and_action: string;
  environment_and_setting: string;
  lighting_and_color: string;
  camera_composition: string;
  negative_prompt_suggestions: string;
  aspect_ratio_recommendation: string;
  full_optimized_prompt: string;
}

export interface SampleVideo {
  id: string;
  title: string;
  tag: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string; // Placeholder or empty
  output: AnalysisOutput;
}

export const SAMPLE_VIDEOS: SampleVideo[] = [
  {
    id: "cyberpunk",
    title: "Neon Rain Cyberpunk Alley",
    tag: "Sci-Fi / Cinematic",
    description: "A mysterious figure in a glowing coat walking through a neon-drenched futuristic Tokyo alleyway under heavy rain.",
    thumbnailUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=400&q=80",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-cyberpunk-alleyway-with-neon-lights-and-rain-32490-large.mp4",
    output: {
      subject_details: "A solitary mysterious traveler clad in an iridescent, dark techwear trenchcoat with glowing cyan fiber-optic seams, wearing a semi-reflective high-tech visor that mirrors the flashing neon billboards.",
      motion_and_action: "The subject walks at a slow, deliberate pace directly away from the camera. Heavy, thick raindrops fall rapidly, splashing off the subject's shoulders with realistic physical dispersion. Puddles on the asphalt ripple outward dynamically as boots make contact with the wet ground.",
      environment_and_setting: "A narrow, claustrophobic cyberpunk alleyway in Neo-Tokyo. Overhead wires, rusty air conditioning units, and dense steam venting from building exhaust pipes are visible. Towering skyscraper walls are lined with animated holographic advertisements in Japanese characters and neon-lit shop signs in hot pink and emerald green.",
      lighting_and_color: "High-contrast cinematic low-key lighting. Dramatic backlighting from neon signs casts long, colorful shadows. Highlights gleam off wet asphalt surfaces and metallic pipes. The color palette is dominated by electric blues, magenta, and fluorescent violet, with rich inky blacks.",
      camera_composition: "A low-angle, slow tracking shot following behind the subject, filmed on a 35mm anamorphic lens, creating a shallow depth of field. Subtle lens flares from the high-intensity neon bulbs stretch horizontally across the frame.",
      negative_prompt_suggestions: "cartoon, flat 2D render, text watermark, copyright logo, daytime, clear sky, sunny, cartoon, morphing artifacts, low resolution",
      aspect_ratio_recommendation: "21:9 (Cinematic CinemaScope) to capture the wide claustrophobic scope of the alleyway and accentuate horizontal anamorphic lens flares.",
      full_optimized_prompt: "Cinematic, low-angle tracking shot following a solitary mysterious traveler in an iridescent dark techwear coat with glowing cyan seams, walking through a claustrophobic Neo-Tokyo alleyway in heavy rain. Flashing hot pink and emerald neon signs and animated holographic ads line the walls, casting vivid reflections on the wet asphalt and rippling puddles. Steam vents from rusty overhead pipes, creating a dense atmospheric haze. Filmed on a 35mm anamorphic lens with a shallow depth of field, striking horizontal lens flares, high-contrast low-key lighting, and rich electric-blue and magenta color grade."
    }
  },
  {
    id: "nature-drone",
    title: "Icelandic Volcanic Ridge Drone",
    tag: "Nature / Aerial",
    description: "A majestic, sweeping aerial drone shot gliding over emerald green moss-covered volcanic cliffs and a black sand coast.",
    thumbnailUrl: "https://images.unsplash.com/photo-1504893524553-ac55fce698be?auto=format&fit=crop&w=400&q=80",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-sweeping-aerial-shot-of-cliffs-and-ocean-41618-large.mp4",
    output: {
      subject_details: "A vast natural landscape featuring ancient volcanic basalt cliffs covered in a rich, velvety carpet of emerald green moss, juxtaposed against a rugged, black volcanic sand coastline.",
      motion_and_action: "Dramatic, slow-moving ocean waves cresting and crashing with white foam against the black shoreline below. Misty fog drifts slowly through the valleys between the ridges, responding naturally to wind currents.",
      environment_and_setting: "A remote Icelandic volcanic range under a moody, overcast sky. The terrain is characterized by sharp basalt ridges, steep gorges, and a pristine black sand beach touching the cold dark North Atlantic ocean.",
      lighting_and_color: "Soft, highly diffused natural daylight filtering through heavy grey cloud cover. Subdued, earthy color palette with high-contrast moss-green accents, deep charcoal rock formations, and crisp white ocean foam.",
      camera_composition: "A breathtaking, high-altitude sweeping drone shot. The camera slowly glides forward and pans down gently, utilizing a wide-angle 16mm lens to capture immense scale, depth, and distance.",
      negative_prompt_suggestions: "people, buildings, cars, bright sunny day, oversaturated, fast frantic editing, digital noise, glitch, low-angle shot",
      aspect_ratio_recommendation: "16:9 (Widescreen Landscape) is ideal to maximize the epic horizontal scale of the landscape and cliffs.",
      full_optimized_prompt: "Breathtaking sweeping aerial drone shot gliding over majestic volcanic basalt cliffs carpeted in vibrant emerald green moss in Iceland. Deep, dramatic gorges cut through the cliffs down to a rugged black sand coastline where cold, dark ocean waves crash, creating rich white sea foam. Thick misty fog drifts slowly between the ridges under a moody, overcast silver sky. Captured with a wide-angle 16mm lens, soft diffused natural light, high-contrast earth tones, and a slow, stabilized cinematic flight path."
    }
  },
  {
    id: "macro-drop",
    title: "Macro Water Droplet Ripple",
    tag: "Abstract / Slow Motion",
    description: "An extreme close-up of a single golden droplet falling into a pool of water, creating perfect geometric concentric circles.",
    thumbnailUrl: "https://images.unsplash.com/photo-1495107334309-fcf20504a5ab?auto=format&fit=crop&w=400&q=80",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-macro-video-of-water-droplets-falling-and-rippling-34185-large.mp4",
    output: {
      subject_details: "A single, highly detailed, crystalline water droplet that acts as a miniature lens, refracting the warm golden background light before breaking away.",
      motion_and_action: "Ultra slow-motion physics (1000fps). The droplet descends vertically, impacts a pristine, calm liquid surface, and rebounds to create a perfect liquid column (corona splash) before collapsing into a series of flawless concentric ripples that expand smoothly outward.",
      environment_and_setting: "An abstract, hyper-clean liquid medium with a shallow water bed, surrounded by a completely out-of-focus background that creates a smooth, painterly bokeh.",
      lighting_and_color: "Exquisite studio lighting with a warm gold and amber color grade. Backlit illumination catches the edges of the liquid splash, making it glow like molten gold. Soft, circular bokeh sparkles float in the background.",
      camera_composition: "An extreme close-up macro lens shot (100mm macro) with an extremely shallow depth of field, keeping only the point of impact and the rising liquid crown in razor-sharp focus.",
      negative_prompt_suggestions: "dirty water, dust particles, shaky camera, fast action, cold blue tint, text, illustration, 3D render look",
      aspect_ratio_recommendation: "1:1 (Square) or 16:9, square emphasizes the perfect circular symmetry of the ripples.",
      full_optimized_prompt: "Extreme macro slow-motion shot of a single crystalline water droplet falling and impacting a calm golden liquid pool. The droplet rebounds to create a beautiful, perfectly symmetrical corona splash, followed by flawless concentric ripples expanding outward. Exquisite warm studio lighting backlights the liquid splash, rendering it in glowing shades of honey, amber, and gold. Captured on a 100mm macro lens with an extremely shallow depth of field, razor-sharp focus on the splash, and a soft, abstract shimmering background bokeh."
    }
  }
];

export interface ObjectSwapOutput {
  original_subject_identified: string;
  replacement_subject_details: string;
  unified_swap_strategy: string;
  lighting_and_interaction: string;
  motion_preservation: string;
  full_optimized_swap_prompt: string;
}

export interface SwapPreset {
  id: string;
  title: string;
  sourceTitle: string;
  replacementTitle: string;
  replacementUrl: string;
  description: string;
  output: ObjectSwapOutput;
}

export const SWAP_PRESETS: SwapPreset[] = [
  {
    id: "swap-tiger-cyberpunk",
    title: "Cyberpunk Tiger Swap",
    sourceTitle: "Neon Rain Cyberpunk Alley",
    replacementTitle: "Golden Armored White Tiger",
    replacementUrl: "https://images.unsplash.com/photo-1546182990-dffeafbe841d?auto=format&fit=crop&w=400&q=80",
    description: "Replace the mysterious walking figure with a majestic white tiger clad in high-tech golden cyber-armor.",
    output: {
      original_subject_identified: "A mysterious human traveler walking away from the camera in a dark, iridescent techwear trenchcoat with cyan fiber-optic glowing highlights.",
      replacement_subject_details: "A giant, powerful Siberian white tiger with icy blue eyes and thick snowy fur striped with charcoal black. The tiger is fitted with form-fitting, segmented brass and pure gold cybernetic armor plating that glows with warm gold power channels along its spine and flanks.",
      unified_swap_strategy: "The walking human traveler is entirely masked out of the alleyway sequence. In its place, the armored white tiger is positioned as the central subject, walking forward down the wet alley with low, slinking, heavy feline strides that perfectly track the original camera's forward motion.",
      lighting_and_interaction: "The brass and golden armor plates reflect the surrounding neon pink and green signs with spectacular wet specularity. The white fur absorbs and diffuses the soft cyan ambient backlight, while the glowing gold armor channels cast a warm, flickering light onto the wet asphalt and surrounding raindrops.",
      motion_preservation: "The tiger's heavy paws strike the wet pavement in sync with the original walking rhythm, generating realistic outward fluid ripples in the rain puddles. The slow, forward tracking anamorphic lens movement mirrors the tiger's cautious, powerful movement.",
      full_optimized_swap_prompt: "Cinematic low-angle tracking shot following a majestic Siberian white tiger clad in segmented golden cybernetic armor, slinking cautiously down a narrow, wet Neo-Tokyo alleyway in heavy rain. The tiger's gold plates and snow-white fur glisten with vibrant reflections of hot pink and emerald green neon signs. Electric cyan power channels along its armor glow softly, casting highlights on the wet asphalt and rippling rain puddles. Filmed on a 35mm anamorphic lens with a shallow depth of field, realistic rain splashes bouncing off the tiger's armored shoulders, with a moody, high-contrast atmospheric grade."
    }
  },
  {
    id: "swap-crystal-ridge",
    title: "Crystal Cathedral Ridge Swap",
    sourceTitle: "Icelandic Volcanic Ridge Drone",
    replacementTitle: "Sapphire Crystal Obelisk",
    replacementUrl: "https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=400&q=80",
    description: "Replace the central basalt cliff formation with a colossal, glowing crystal cathedral structure.",
    output: {
      original_subject_identified: "A series of dark, volcanic basalt cliffs and sharp mountain ridges covered in thick emerald-green moss.",
      replacement_subject_details: "A colossal, towering cathedral-like structure composed entirely of raw, jagged, semi-translucent sapphire crystals and glowing ruby geode veins. The crystalline spires point sharply towards the overcast sky, with infinite micro-facets refracting light.",
      unified_swap_strategy: "The central dark mossy basalt cliff ridge is replaced entirely by the crystal cathedral structure, preserving the lower shoreline and neighboring gorges. The crystal structure matches the immense physical volume and geographic layout of the original cliff ridge.",
      lighting_and_interaction: "The soft, grey overcast daylight passes through the semi-translucent blue sapphire spires, casting ethereal indigo light beams into the foggy valleys. The inner ruby geode veins emit a subtle, pulsing deep crimson light that reflects off the wet volcanic black sands and the cold ocean waves below.",
      motion_preservation: "The camera maintains its high-altitude, sweeping drone path, slowly gliding forward and panning down gently. The crystalline facets shimmer dynamically in response to the changing camera angle, refracting the ambient environment with perfect geometric accuracy.",
      full_optimized_swap_prompt: "High-altitude sweeping aerial drone shot gliding over a colossal, ancient crystal cathedral structure towering over an Icelandic black sand beach. The cathedral is formed of jagged, semi-translucent blue sapphire spires and deep ruby geode veins that glow with a quiet inner fire. Moody, overcast grey daylight refracts through the crystal spires, throwing soft violet and indigo light rays onto the surrounding valleys and misty gorges. Ocean waves crash below, casting white foam against the black shoreline, reflecting the brilliant crystal glow. Captured with a wide-angle 16mm lens, showing immense scale and dramatic shimmering refractions as the drone pans."
    }
  }
];

