const SEASONS = {
  "Light Spring": {
    family: "Spring",
    tagline: "Warm, light and fresh like early sunshine",
    description: "Light Spring colouring is delicate, warm-leaning and fairly low in contrast, often with light eyes and golden or peachy skin. Soft, fresh, sunlit colours lift your complexion, while heavy dark shades overpower you.",
    traits: {temperature: "Warm-neutral", value: "Light", clarity: "Medium"},
    best: [
      {name: "Cream", hex: "#FFF1D0"}, {name: "Light Camel", hex: "#D8B98E"}, {name: "Warm Stone", hex: "#C9B8A2"},
      {name: "Peach", hex: "#FFB59E"}, {name: "Coral Pink", hex: "#FF8F85"}, {name: "Warm Pink", hex: "#F7A1B5"},
      {name: "Apricot", hex: "#FFBE7D"}, {name: "Buttercup", hex: "#FFDF6B"}, {name: "Honey", hex: "#F0C660"},
      {name: "Fresh Lime", hex: "#B5E26B"}, {name: "Spring Green", hex: "#85D98A"},
      {name: "Aqua", hex: "#70D7D3"}, {name: "Sky Blue", hex: "#6FC3E8"}, {name: "Periwinkle", hex: "#A5B8F2"},
      {name: "Lilac", hex: "#C9A7EB"}, {name: "Orchid Pink", hex: "#E3A0E0"}
    ],
    avoid: [
      {name: "Black", hex: "#0A0A0A"}, {name: "Burgundy", hex: "#5A1A2A"}, {name: "Dark Charcoal", hex: "#3A3A3F"},
      {name: "Muddy Olive", hex: "#5E5A30"}, {name: "Deep Navy", hex: "#1B2340"}
    ],
    neutrals: [
      {name: "Ivory", hex: "#FFF8E6"}, {name: "Cream", hex: "#FFF1D0"}, {name: "Light Camel", hex: "#D8B98E"}, {name: "Warm Grey-Beige", hex: "#B9AD9C"}
    ],
    metals: "Light yellow gold, rose gold",
    makeup: {
      lips: [{name: "Peach Nude", hex: "#F2A38F"}, {name: "Coral", hex: "#F2766A"}, {name: "Warm Pink", hex: "#EE8CA0"}],
      blush: [{name: "Soft Peach", hex: "#F8B09A"}, {name: "Apricot", hex: "#F6A27C"}]
    },
    tips: ["Choose pastels with a warm undertone over stark white.", "Keep contrast low: pair light with light.", "Swap black for warm grey or soft navy."]
  },
  "Warm Spring": {
    family: "Spring",
    tagline: "Golden, radiant and clear like a summer meadow",
    description: "Warm Spring colouring has a distinctly golden undertone, with clear, bright eyes and warm hair and skin. Clear, golden, sun-warmed colours make you glow, while icy or dusty shades look flat.",
    traits: {temperature: "Warm", value: "Medium", clarity: "Bright"},
    best: [
      {name: "Warm Ivory", hex: "#FFF0C8"}, {name: "Golden Tan", hex: "#CC9C5E"}, {name: "Toffee", hex: "#A9703A"},
      {name: "Tomato", hex: "#F0543C"}, {name: "Coral", hex: "#FF7060"}, {name: "Salmon", hex: "#FF8C7A"},
      {name: "Tangerine", hex: "#FF9A2E"}, {name: "Marigold", hex: "#FFC21F"}, {name: "Golden Yellow", hex: "#F5D83A"},
      {name: "Leaf Green", hex: "#6CC04A"}, {name: "Jade", hex: "#2DB88F"},
      {name: "Turquoise", hex: "#19BFC2"}, {name: "Azure", hex: "#3C9DE0"}, {name: "Cornflower", hex: "#6A8CE8"},
      {name: "Warm Violet", hex: "#9B72E0"}, {name: "Orchid", hex: "#D872C8"}
    ],
    avoid: [
      {name: "Icy Blue", hex: "#CFE6F5"}, {name: "Cool Grey", hex: "#8E949C"}, {name: "Pure Black", hex: "#0A0A0A"},
      {name: "Burgundy", hex: "#5C1A30"}, {name: "Dusty Mauve", hex: "#A58A98"}
    ],
    neutrals: [
      {name: "Warm Ivory", hex: "#FFF0C8"}, {name: "Golden Tan", hex: "#CC9C5E"}, {name: "Toffee", hex: "#A9703A"}, {name: "Warm Navy", hex: "#2F4A7A"}
    ],
    metals: "Yellow gold, brass",
    makeup: {
      lips: [{name: "Coral", hex: "#EE5E48"}, {name: "Warm Red", hex: "#D63A2A"}, {name: "Apricot", hex: "#F28A5C"}],
      blush: [{name: "Warm Peach", hex: "#F4985F"}, {name: "Coral", hex: "#F0745E"}]
    },
    tips: ["Wear golden tones near your face for glow.", "Pick clear, sunny colours over dusty ones.", "Choose warm ivory instead of stark white."]
  },
  "Bright Spring": {
    family: "Spring",
    tagline: "Vivid, sparkling and warm with lively contrast",
    description: "Bright Spring colouring combines clear, vivid features with a slightly warm undertone and noticeable contrast between skin, hair and eyes. Saturated, high-energy colours match your intensity, while soft or muddy shades dull you down.",
    traits: {temperature: "Warm-neutral", value: "Medium", clarity: "Bright"},
    best: [
      {name: "Warm White", hex: "#FFF8E8"}, {name: "Camel", hex: "#C89B60"}, {name: "Clear Navy", hex: "#24518F"},
      {name: "Hot Coral", hex: "#FF5E5B"}, {name: "Bright Red", hex: "#F23A3A"}, {name: "Hot Pink", hex: "#FF4F9A"},
      {name: "Bright Orange", hex: "#FF8A1F"}, {name: "Sunshine", hex: "#FFD21F"}, {name: "Citrus Yellow", hex: "#F4E23A"},
      {name: "Kelly Green", hex: "#1FBF5F"}, {name: "Lime", hex: "#8AE02F"},
      {name: "Turquoise", hex: "#00C4CC"}, {name: "Cobalt", hex: "#2E6FEA"}, {name: "Bright Aqua", hex: "#35D6C0"},
      {name: "Electric Violet", hex: "#8A4DF0"}, {name: "Fuchsia", hex: "#E040C8"}
    ],
    avoid: [
      {name: "Dusty Rose", hex: "#C69AA2"}, {name: "Muted Khaki", hex: "#A39C7A"}, {name: "Soft Grey", hex: "#A8A8A8"},
      {name: "Mud Brown", hex: "#6B5A48"}, {name: "Powder Beige", hex: "#D9CBB8"}
    ],
    neutrals: [
      {name: "Warm White", hex: "#FFF8E8"}, {name: "Camel", hex: "#C89B60"}, {name: "Clear Navy", hex: "#24518F"}, {name: "Medium Charcoal", hex: "#4A5058"}
    ],
    metals: "Bright gold, polished silver",
    makeup: {
      lips: [{name: "Poppy", hex: "#F0402F"}, {name: "Bright Coral", hex: "#FF5E5B"}, {name: "Hot Pink", hex: "#E8458C"}],
      blush: [{name: "Bright Peach", hex: "#FF9272"}, {name: "Coral", hex: "#FF6E6E"}]
    },
    tips: ["Wear bold colours head to toe or in strong pairs.", "Keep contrast high between top and bottom.", "Avoid muted, smoky or dusty tones."]
  },
  "Light Summer": {
    family: "Summer",
    tagline: "Soft, airy and cool like a pastel morning",
    description: "Light Summer colouring is gentle and cool-leaning, with light hair, light eyes and pink or neutral skin. Soft, cool pastels flatter you, while strong, dark or very warm colours overwhelm your delicate look.",
    traits: {temperature: "Cool-neutral", value: "Light", clarity: "Medium"},
    best: [
      {name: "Soft White", hex: "#F6F3F2"}, {name: "Dove Grey", hex: "#C5C9D0"}, {name: "Rose Taupe", hex: "#B7A4A6"},
      {name: "Powder Pink", hex: "#F7B6CC"}, {name: "Rose Pink", hex: "#F096B8"}, {name: "Soft Raspberry", hex: "#DE6A94"}, {name: "Orchid Pink", hex: "#E3A6C8"},
      {name: "Pale Lemon", hex: "#F3E7A6"}, {name: "Melon", hex: "#F5B5A5"},
      {name: "Sage Mint", hex: "#9BDBBC"}, {name: "Seafoam", hex: "#7FD0B2"},
      {name: "Powder Blue", hex: "#9CC8F0"}, {name: "Sky Blue", hex: "#76B4EE"}, {name: "Soft Teal", hex: "#6CC4C6"},
      {name: "Lavender", hex: "#B09CEE"}, {name: "Soft Orchid", hex: "#D096DE"}
    ],
    avoid: [
      {name: "Black", hex: "#0A0A0A"}, {name: "Burnt Orange", hex: "#C9611F"}, {name: "Dark Chocolate", hex: "#3B2A20"},
      {name: "Mustard", hex: "#C9A227"}, {name: "Brick Red", hex: "#9A3326"}
    ],
    neutrals: [
      {name: "Soft White", hex: "#F6F3F2"}, {name: "Dove Grey", hex: "#C5C9D0"}, {name: "Rose Taupe", hex: "#B7A4A6"}, {name: "Soft Navy", hex: "#5C6B8F"}
    ],
    metals: "Silver, rose gold, white gold",
    makeup: {
      lips: [{name: "Rose Pink", hex: "#E58FA6"}, {name: "Soft Berry", hex: "#C86B88"}, {name: "Pink Nude", hex: "#E0A9B2"}],
      blush: [{name: "Soft Rose", hex: "#F1A8B8"}, {name: "Cool Peach", hex: "#F2B2A5"}]
    },
    tips: ["Layer pastels with soft greys for gentle contrast.", "Choose soft navy or grey over black.", "Keep prints light and airy, not harsh."]
  },
  "Cool Summer": {
    family: "Summer",
    tagline: "Cool, elegant and dusty like a misty sea",
    description: "Cool Summer colouring has a clearly blue-based undertone and medium depth, with a softly blended, understated look. Cool, slightly muted colours make your skin look smooth, while warm oranges and golds make it look sallow.",
    traits: {temperature: "Cool", value: "Medium", clarity: "Soft"},
    best: [
      {name: "Soft White", hex: "#F3F1F5"}, {name: "Slate Grey", hex: "#6E7B8B"}, {name: "Smoky Navy", hex: "#3E4F72"},
      {name: "Raspberry", hex: "#B8456E"}, {name: "Rose", hex: "#D0728F"}, {name: "Cool Pink", hex: "#E58AAE"}, {name: "Mulberry", hex: "#8C3F68"},
      {name: "Pale Lemon", hex: "#EBE3A0"},
      {name: "Blue Spruce", hex: "#4E8F86"}, {name: "Soft Sage", hex: "#9DBDAF"},
      {name: "Cornflower Blue", hex: "#6F8FCB"}, {name: "Steel Blue", hex: "#5A86A8"}, {name: "Teal Blue", hex: "#3F8FA0"},
      {name: "Lavender Purple", hex: "#9C86C8"}, {name: "Amethyst", hex: "#7E5FA8"}, {name: "Soft Plum", hex: "#985C8F"}
    ],
    avoid: [
      {name: "Orange", hex: "#F28C28"}, {name: "Golden Mustard", hex: "#C99A1E"}, {name: "Camel", hex: "#C19A6B"},
      {name: "Rust", hex: "#A5502A"}, {name: "Olive Green", hex: "#6B7030"}
    ],
    neutrals: [
      {name: "Soft White", hex: "#F3F1F5"}, {name: "Cool Grey", hex: "#A5ADB8"}, {name: "Slate Grey", hex: "#6E7B8B"}, {name: "Smoky Navy", hex: "#3E4F72"}
    ],
    metals: "Silver, platinum, white gold",
    makeup: {
      lips: [{name: "Raspberry", hex: "#B94A72"}, {name: "Rose", hex: "#CC6A88"}, {name: "Mauve", hex: "#A8607A"}],
      blush: [{name: "Cool Rose", hex: "#E58AA3"}, {name: "Berry Pink", hex: "#D67A94"}]
    },
    tips: ["Wear blue-based colours and skip anything golden.", "Tonal blues and greys look polished on you.", "Choose rose over peach for blush."]
  },
  "Soft Summer": {
    family: "Summer",
    tagline: "Gentle, smoky and blended with quiet sophistication",
    description: "Soft Summer colouring is muted and blended, with low contrast and a neutral to slightly cool undertone. Dusty, grey-toned colours harmonise with you, while bright or stark colours seem to sit apart from your face.",
    traits: {temperature: "Cool-neutral", value: "Medium", clarity: "Soft"},
    best: [
      {name: "Soft White", hex: "#EFEBE6"}, {name: "Greige", hex: "#B2A9A2"}, {name: "Soft Charcoal", hex: "#5E6670"},
      {name: "Dusty Rose", hex: "#C98C9A"}, {name: "Mauve Rose", hex: "#B87386"}, {name: "Muted Raspberry", hex: "#A8556F"}, {name: "Soft Watermelon", hex: "#D98C95"},
      {name: "Muted Apricot", hex: "#E3B79C"}, {name: "Pale Straw", hex: "#DCD3A0"},
      {name: "Sage", hex: "#9AB09B"}, {name: "Eucalyptus", hex: "#6E9487"},
      {name: "Dusty Blue", hex: "#8AA5BF"}, {name: "Blue Grey", hex: "#6C8398"}, {name: "Muted Teal", hex: "#5F9494"},
      {name: "Dusty Lavender", hex: "#A89BBF"}, {name: "Muted Plum", hex: "#86647F"}
    ],
    avoid: [
      {name: "Neon Pink", hex: "#FF2E93"}, {name: "Bright Orange", hex: "#FF7A1A"}, {name: "Pure Black", hex: "#0A0A0A"},
      {name: "Electric Blue", hex: "#1560FF"}, {name: "Lemon Yellow", hex: "#FFF03A"}
    ],
    neutrals: [
      {name: "Soft White", hex: "#EFEBE6"}, {name: "Greige", hex: "#B2A9A2"}, {name: "Soft Charcoal", hex: "#5E6670"}, {name: "Dusty Navy", hex: "#4A5A74"}
    ],
    metals: "Rose gold, soft silver, pewter",
    makeup: {
      lips: [{name: "Dusty Rose", hex: "#BD7E8E"}, {name: "Mauve", hex: "#A56A7E"}, {name: "Muted Berry", hex: "#94546B"}],
      blush: [{name: "Soft Rose", hex: "#D79AA6"}, {name: "Muted Mauve", hex: "#C58E98"}]
    },
    tips: ["Blend tones in one muted family for a refined look.", "Soften black with charcoal or dusty navy.", "Pick matte or satin fabrics over shiny ones."]
  },
  "Soft Autumn": {
    family: "Autumn",
    tagline: "Warm, gentle and earthy like fading golden light",
    description: "Soft Autumn colouring is warm-leaning but quiet, with blended features and low to medium contrast. Muted, earthy, golden colours suit you, while very bright, icy or stark shades overpower your softness.",
    traits: {temperature: "Warm-neutral", value: "Medium", clarity: "Soft"},
    best: [
      {name: "Warm Oyster", hex: "#E8DCC4"}, {name: "Soft Camel", hex: "#BF9E78"}, {name: "Mushroom Taupe", hex: "#8E7A68"},
      {name: "Muted Coral", hex: "#CF8A78"}, {name: "Dusty Terracotta", hex: "#B9735F"}, {name: "Soft Salmon", hex: "#DDA592"},
      {name: "Muted Apricot", hex: "#DCAF84"}, {name: "Soft Mustard", hex: "#C9B26A"}, {name: "Wheat", hex: "#E0C98A"},
      {name: "Sage Olive", hex: "#A5AD84"}, {name: "Moss", hex: "#8E9B66"}, {name: "Soft Fern", hex: "#7FA384"},
      {name: "Muted Teal", hex: "#6A9A90"}, {name: "Dusty Turquoise", hex: "#86AEA8"},
      {name: "Heather", hex: "#9A86A0"}, {name: "Muted Mauve", hex: "#A78496"}
    ],
    avoid: [
      {name: "Hot Pink", hex: "#FF2E93"}, {name: "Electric Blue", hex: "#1560FF"}, {name: "Pure Black", hex: "#0A0A0A"},
      {name: "Icy Lavender", hex: "#D5D0F0"}, {name: "Neon Lime", hex: "#B8FF2E"}
    ],
    neutrals: [
      {name: "Warm Oyster", hex: "#E8DCC4"}, {name: "Soft Camel", hex: "#BF9E78"}, {name: "Mushroom Taupe", hex: "#8E7A68"}, {name: "Soft Brown", hex: "#6B5441"}
    ],
    metals: "Antique gold, soft brass, bronze",
    makeup: {
      lips: [{name: "Muted Coral", hex: "#CF7D68"}, {name: "Soft Terracotta", hex: "#B86A55"}, {name: "Rosy Nude", hex: "#C58C80"}],
      blush: [{name: "Soft Peach", hex: "#E2A58C"}, {name: "Warm Rose", hex: "#D69486"}]
    },
    tips: ["Choose earthy, slightly dusty tones over crisp ones.", "Use soft brown in place of black.", "Mix textures like linen, suede and knit."]
  },
  "Warm Autumn": {
    family: "Autumn",
    tagline: "Rich, golden and spicy like harvest leaves",
    description: "Warm Autumn colouring is strongly golden, with warm skin, rich hair and earthy eyes. Spicy, earthy, golden colours make you look vibrant, while cool or icy shades drain your warmth.",
    traits: {temperature: "Warm", value: "Medium", clarity: "Medium"},
    best: [
      {name: "Warm Cream", hex: "#F3E3BF"}, {name: "Golden Camel", hex: "#B98A4E"}, {name: "Chocolate Brown", hex: "#5E3B22"},
      {name: "Brick Red", hex: "#A8412B"}, {name: "Paprika", hex: "#C4472A"}, {name: "Terracotta", hex: "#C9653F"},
      {name: "Pumpkin", hex: "#D9772B"}, {name: "Mustard", hex: "#D3A021"}, {name: "Amber", hex: "#E0A63A"},
      {name: "Olive Green", hex: "#7A7A2B"}, {name: "Moss Green", hex: "#5F7A33"}, {name: "Fern", hex: "#4F8A47"},
      {name: "Deep Teal", hex: "#1F7A74"}, {name: "Turquoise Teal", hex: "#2E9390"},
      {name: "Warm Plum", hex: "#7B4059"}, {name: "Eggplant Brown", hex: "#5B3A4E"}
    ],
    avoid: [
      {name: "Icy Pink", hex: "#F5D0E0"}, {name: "Fuchsia", hex: "#D2308C"}, {name: "Cool Grey", hex: "#8E949C"},
      {name: "Royal Blue", hex: "#2B4FD0"}, {name: "Pure Black", hex: "#0A0A0A"}
    ],
    neutrals: [
      {name: "Warm Cream", hex: "#F3E3BF"}, {name: "Golden Camel", hex: "#B98A4E"}, {name: "Chocolate Brown", hex: "#5E3B22"}, {name: "Olive Khaki", hex: "#7D7440"}
    ],
    metals: "Yellow gold, copper, brass",
    makeup: {
      lips: [{name: "Brick", hex: "#A9442F"}, {name: "Terracotta", hex: "#BE5A3C"}, {name: "Warm Nude Brown", hex: "#A5694D"}],
      blush: [{name: "Apricot", hex: "#E0905C"}, {name: "Terracotta", hex: "#C9704E"}]
    },
    tips: ["Wear rich earth tones close to your face.", "Choose chocolate brown over black.", "Pick warm, spicy shades for accessories."]
  },
  "Deep Autumn": {
    family: "Autumn",
    tagline: "Deep, warm and opulent like a forest in fall",
    description: "Deep Autumn colouring is warm and dark, with deep hair and eyes and rich, strong skin tones. Deep, rich, earthy colours match your depth, while pale pastels and cool tones wash you out.",
    traits: {temperature: "Warm-neutral", value: "Deep", clarity: "Medium"},
    best: [
      {name: "Warm Ecru", hex: "#E6D3AC"}, {name: "Bronze Brown", hex: "#8A5E30"}, {name: "Espresso", hex: "#35231A"},
      {name: "Deep Brick", hex: "#8E2F22"}, {name: "Burnt Sienna", hex: "#A2482A"}, {name: "Cranberry Brown", hex: "#7E2A33"},
      {name: "Burnt Orange", hex: "#C25A1A"}, {name: "Golden Ochre", hex: "#C28A1E"}, {name: "Copper", hex: "#B0602F"},
      {name: "Forest Green", hex: "#2D5A34"}, {name: "Dark Olive", hex: "#55582A"}, {name: "Deep Moss", hex: "#3E5E2A"},
      {name: "Dark Teal", hex: "#14595A"}, {name: "Deep Petrol", hex: "#1F4B5A"},
      {name: "Aubergine", hex: "#4E2640"}, {name: "Deep Plum", hex: "#6A2E53"}
    ],
    avoid: [
      {name: "Pastel Pink", hex: "#F8D2DE"}, {name: "Icy Blue", hex: "#CFE6F5"}, {name: "Powder Lavender", hex: "#DCD0F0"},
      {name: "Cool Grey", hex: "#9AA0A8"}, {name: "Pale Peach", hex: "#FADCC4"}
    ],
    neutrals: [
      {name: "Warm Ecru", hex: "#E6D3AC"}, {name: "Bronze Brown", hex: "#8A5E30"}, {name: "Espresso", hex: "#35231A"}, {name: "Dark Olive", hex: "#55582A"}
    ],
    metals: "Antique gold, bronze, copper",
    makeup: {
      lips: [{name: "Brown Red", hex: "#8A2E22"}, {name: "Deep Terracotta", hex: "#A24A30"}, {name: "Chocolate Rose", hex: "#7C4038"}],
      blush: [{name: "Burnt Peach", hex: "#C47A55"}, {name: "Rust", hex: "#B05E40"}]
    },
    tips: ["Go for rich, saturated earth tones.", "Use deep brown or dark olive for basics.", "Avoid pale pastels near your face."]
  },
  "Deep Winter": {
    family: "Winter",
    tagline: "Dark, cool and dramatic with striking presence",
    description: "Deep Winter colouring is dark and cool-leaning, with deep hair and eyes against clear skin. Deep, saturated, cool colours and crisp whites look striking on you, while pale, soft or warm shades fade into your skin.",
    traits: {temperature: "Cool-neutral", value: "Deep", clarity: "Medium"},
    best: [
      {name: "Icy White", hex: "#F4F6FA"}, {name: "Charcoal", hex: "#2C3038"}, {name: "Midnight Navy", hex: "#101D3A"},
      {name: "True Red", hex: "#C1121F"}, {name: "Burgundy", hex: "#6E1230"}, {name: "Deep Raspberry", hex: "#A8145A"}, {name: "Cranberry", hex: "#8F1D45"},
      {name: "Pale Icy Yellow", hex: "#F2EC9A"},
      {name: "Emerald", hex: "#0B7A4B"}, {name: "Pine", hex: "#0F4D3A"},
      {name: "Royal Blue", hex: "#1F4FB5"}, {name: "Sapphire", hex: "#123F8A"}, {name: "Peacock Teal", hex: "#0A6E78"},
      {name: "Royal Purple", hex: "#4B2A8C"}, {name: "Blackberry", hex: "#3E1F4F"}, {name: "Plum Violet", hex: "#6D2C7A"}
    ],
    avoid: [
      {name: "Peach", hex: "#FFCBA4"}, {name: "Mustard", hex: "#C9A227"}, {name: "Camel", hex: "#C19A6B"},
      {name: "Soft Olive", hex: "#8A8F5C"}, {name: "Pastel Yellow", hex: "#FFF3B0"}
    ],
    neutrals: [
      {name: "Icy White", hex: "#F4F6FA"}, {name: "Charcoal", hex: "#2C3038"}, {name: "Midnight Navy", hex: "#101D3A"}, {name: "Cool Taupe", hex: "#6B6468"}
    ],
    metals: "Silver, platinum, white gold",
    makeup: {
      lips: [{name: "Deep Berry", hex: "#7A1A3C"}, {name: "True Red", hex: "#B8102A"}, {name: "Wine", hex: "#5E1230"}],
      blush: [{name: "Deep Rose", hex: "#B44A68"}, {name: "Plum", hex: "#8E3556"}]
    },
    tips: ["Pair deep darks with crisp white for contrast.", "Choose jewel tones over soft pastels.", "Wear black or navy confidently."]
  },
  "Cool Winter": {
    family: "Winter",
    tagline: "Icy, crisp and bold with blue-based clarity",
    description: "Cool Winter colouring has a clearly blue-based undertone with sharp contrast between skin, hair and eyes. Pure, cool, saturated colours and stark white suit you, while warm earthy shades look dull and yellow on you.",
    traits: {temperature: "Cool", value: "Medium", clarity: "Bright"},
    best: [
      {name: "Optic White", hex: "#FFFFFF"}, {name: "Slate Grey", hex: "#5F6672"}, {name: "Navy", hex: "#1C2A5E"},
      {name: "Cherry Red", hex: "#D01C3C"}, {name: "Fuchsia Pink", hex: "#E0388F"}, {name: "Raspberry", hex: "#C2185B"}, {name: "Icy Pink", hex: "#F4B8D4"},
      {name: "Lemon Ice", hex: "#F4F08A"},
      {name: "Emerald", hex: "#0FA36B"}, {name: "Spruce", hex: "#1C7C6B"},
      {name: "Cobalt", hex: "#2754D6"}, {name: "Icy Blue", hex: "#A8D4F2"}, {name: "Turquoise Blue", hex: "#1BA6C9"},
      {name: "Violet", hex: "#6A3FD0"}, {name: "Orchid", hex: "#A64CC8"}, {name: "Magenta Plum", hex: "#8B2A8A"}
    ],
    avoid: [
      {name: "Orange", hex: "#F28C28"}, {name: "Mustard", hex: "#C9A227"}, {name: "Camel", hex: "#C19A6B"},
      {name: "Olive", hex: "#6B7030"}, {name: "Warm Beige", hex: "#E3CBA8"}
    ],
    neutrals: [
      {name: "Optic White", hex: "#FFFFFF"}, {name: "Cool Grey", hex: "#9AA1AD"}, {name: "Slate Grey", hex: "#5F6672"}, {name: "Navy", hex: "#1C2A5E"}
    ],
    metals: "Silver, platinum, white gold",
    makeup: {
      lips: [{name: "Blue Red", hex: "#C8102E"}, {name: "Fuchsia", hex: "#D02C84"}, {name: "Cool Berry", hex: "#A01E5E"}],
      blush: [{name: "Cool Pink", hex: "#E06A9A"}, {name: "Rose", hex: "#D05580"}]
    },
    tips: ["Use high contrast: white with navy or black.", "Pick pure, saturated colours over muted ones.", "Skip beige and camel near your face."]
  },
  "Bright Winter": {
    family: "Winter",
    tagline: "Electric, vivid and cool with dazzling contrast",
    description: "Bright Winter colouring is intense and high in contrast, with vivid eyes and a cool to neutral undertone. Electric, jewel-bright colours match your intensity, while soft, dusty or earthy tones make you look faded.",
    traits: {temperature: "Cool-neutral", value: "Medium", clarity: "Bright"},
    best: [
      {name: "Pure White", hex: "#FFFFFF"}, {name: "Black", hex: "#0C0C12"}, {name: "Charcoal Navy", hex: "#1D2340"},
      {name: "Vivid Red", hex: "#E6002E"}, {name: "Hot Pink", hex: "#FF1F8E"}, {name: "Magenta", hex: "#D4147F"}, {name: "Shocking Pink", hex: "#FF4FA8"},
      {name: "Lemon Yellow", hex: "#FFF03A"},
      {name: "Emerald", hex: "#00B369"}, {name: "Jade Green", hex: "#00C48A"},
      {name: "Electric Blue", hex: "#1666FF"}, {name: "Turquoise", hex: "#00B8D4"}, {name: "Bright Cyan", hex: "#3DD6F5"},
      {name: "Electric Purple", hex: "#7B2CF0"}, {name: "Vivid Violet", hex: "#A63DE8"}, {name: "Fuchsia Purple", hex: "#C524D6"}
    ],
    avoid: [
      {name: "Dusty Rose", hex: "#C69AA2"}, {name: "Beige", hex: "#D8C8AE"}, {name: "Khaki", hex: "#A39C7A"},
      {name: "Soft Peach", hex: "#F2C9B0"}, {name: "Mud Brown", hex: "#6B5A48"}
    ],
    neutrals: [
      {name: "Pure White", hex: "#FFFFFF"}, {name: "Black", hex: "#0C0C12"}, {name: "Charcoal Navy", hex: "#1D2340"}, {name: "Cool Mid Grey", hex: "#7C8290"}
    ],
    metals: "Silver, platinum, bright white gold",
    makeup: {
      lips: [{name: "Vivid Red", hex: "#E3002B"}, {name: "Hot Pink", hex: "#F0207E"}, {name: "Magenta", hex: "#C81A7A"}],
      blush: [{name: "Bright Pink", hex: "#F2609A"}, {name: "Cool Coral Pink", hex: "#F26A84"}]
    },
    tips: ["Pair bright colours with black or white for punch.", "Wear colour blocking rather than subtle blends.", "Choose bold, high-shine accessories."]
  }
};
