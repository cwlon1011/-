import { GoogleGenAI, Type } from "@google/genai";
import { MenuItem } from "../types";

const ai = new GoogleGenAI({ 
  apiKey: (process.env.GEMINI_API_KEY || "") as string 
});

export async function analyzeMenuImage(base64Image: string, mimeType: string = "image/png"): Promise<MenuItem[]> {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are an expert at extracting structured data from images of printed or handwritten weekly menus.
    The goal is to extract a list of dishes, their meal type (Lunch/Dinner/Special), and the day of the week.
    
    Instructions:
    1. Identify the week dates (e.g., April 20 - April 24).
    2. Crucially, identify the three main sections based on the vertical and horizontal headers:
       - 午餐 (Lunch) - 自助餐 (Buffet)
       - 午餐 (Lunch) - 麵食/特餐 (Noodles/Special)
       - 晚餐 (Dinner)
    3. The first column often indicates "午餐" or "晚餐" spanning multiple rows.
    4. Mapping for days: "星期一" -> Monday, "星期二" -> Tuesday, "星期三" -> Wednesday, "星期四" -> Thursday, "星期五" -> Friday, "星期六" -> Saturday, "星期日" -> Sunday.
    5. Clean up dish names: remove price information (e.g. "160", "615"), extra codes, or "時蔬", "水果" are also valid dishes if present.
    6. For each dish, the mealType should be one of: "午餐-自助餐", "午餐-特餐", or "晚餐".
    7. Ensure every dish is assigned to the correct Day and Meal Type.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          {
            inlineData: {
              data: base64Image,
              mimeType,
            },
          },
          {
            text: "Extract all dishes from this menu image into a structured list of items with dishName, mealType, and dayOfWeek.",
          },
        ],
      },
    ],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dishName: { type: Type.STRING },
                mealType: { type: Type.STRING, description: "e.g., 午餐, 晚餐, 特餐" },
                dayOfWeek: { 
                  type: Type.STRING, 
                  description: "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, or Sunday" 
                },
              },
              required: ["dishName", "mealType", "dayOfWeek"],
            },
          },
        },
        required: ["items"],
      },
    },
  });

  try {
    const result = JSON.parse(response.text || '{"items":[]}');
    return result.items || [];
  } catch (error) {
    console.error("Failed to parse Gemini response:", error);
    return [];
  }
}

export async function analyzeMenuText(rawText: string): Promise<MenuItem[]> {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are an expert at extracting structured menu data from raw spreadsheet text or CSV data.
    Identify dishes, meal types, and days of the week.
    
    Specific Categories:
    - 午餐-自助餐
    - 午餐-特餐 (includes 麵食)
    - 晚餐
    
    Mapping: "星期一" -> Monday, etc.
    Ignore prices, codes, and headers.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: `Parse the following menu data into a structured list:\n${rawText}` }] }],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dishName: { type: Type.STRING },
                mealType: { type: Type.STRING },
                dayOfWeek: { type: Type.STRING },
              },
              required: ["dishName", "mealType", "dayOfWeek"],
            },
          },
        },
        required: ["items"],
      },
    },
  });

  try {
    const result = JSON.parse(response.text || '{"items":[]}');
    return result.items || [];
  } catch (error) {
    console.error("Failed to parse Gemini response for text:", error);
    return [];
  }
}
