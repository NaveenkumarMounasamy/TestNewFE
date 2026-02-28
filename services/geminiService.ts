
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey });

export const getGeminiResponse = async (prompt: string, history: { role: 'user' | 'model', parts: { text: string }[] }[]) => {
  try {
    const chat = ai.models.generateContentStream({
      model: 'gemini-3-flash-preview',
      contents: [
        ...history,
        { role: 'user', parts: [{ text: prompt }] }
      ],
      config: {
        systemInstruction: "You are AthenIQ AI, an enterprise document intelligence assistant. You help users analyze reports, financial data, and legal documents. Provide concise, structured, and accurate responses based on provided information. If you don't know something, say you don't have that specific document context.",
        temperature: 0.7,
        topP: 0.95,
        topK: 40,
      }
    });

    return chat;
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};
