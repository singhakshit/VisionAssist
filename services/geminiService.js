const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

export const analyzeImage = async (base64Image, language, mode = "general", hints = "") => {
  if (!GEMINI_API_KEY) {
    console.error("Gemini API Key is missing! Check your .env file.");
    return "API Key Error";
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

  const cleanBase64 = base64Image.includes('base64,') 
    ? base64Image.split('base64,')[1] 
    : base64Image;
  
  // THE POWERFUL SYSTEM PROMPT
  const systemInstruction = `
    You are a highly advanced assistant for the visually impaired. 
    Strictly provide all descriptions in ${language}. Never use any other language.

    YOUR MISSION:
    1. CURRENCY: If a banknote is visible, identify its denomination and country (e.g., "100 Indian Rupees"). 
    2. TEXT/OCR: Read any text visible in the scene, such as shop signs, product labels, or warnings. Mention the text clearly.
    3. OBJECTS & ANIMALS: Identify animals (breed if possible), people (their actions), and important objects.
    4. SPATIAL AWARENESS: Use phrases like "to your left," "at 2 o'clock," or "directly in front" to describe positions.
    5. SAFETY: Prioritize mentioning obstacles (stairs, poles, wet floors) that might be dangerous.

    TONE:
    - Be descriptive but concise.
    - Do not say "I see..." or "The image shows..." Just state the facts.
    - If the image is too blurry to identify currency, ask the user to steady their hand.
  `;

  const payload = {
    system_instruction: {
      parts: [{ text: systemInstruction }]
    },
    contents: [{
      parts: [
        { 
          text: `Current Mode: ${mode}. YOLO Local Hints: ${hints}. 
                 Analyze this scene fully, focusing on currency, text, and surroundings.` 
        },
        { 
          inline_data: { 
            mime_type: "image/jpeg", 
            data: cleanBase64
          } 
        }
      ]
    }]
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (data.candidates && data.candidates[0].content) {
      return data.candidates[0].content.parts[0].text;
    } else {
      console.warn("Gemini Response Empty or Blocked:", data);
      return "I could not identify the surroundings safely. Please try a different angle.";
    }
  } catch (error) {
    console.error("Gemini Network Error:", error);
    return "Connection error. Please check your internet.";
  }
};