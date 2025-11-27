import { GoogleGenAI } from "@google/genai";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }
  return new GoogleGenAI({ apiKey });
};

export const fileToGenerativePart = async (file: File | Blob): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Data = reader.result as string;
      const base64Content = base64Data.split(',')[1];
      resolve({
        inlineData: {
          data: base64Content,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const analyzeSharedFile = async (file: File | Blob, fileName: string): Promise<string> => {
  try {
    const ai = getClient();
    const isImage = file.type.startsWith('image/');
    const isText = file.type.startsWith('text/') || file.type === 'application/json' || fileName.endsWith('.md') || fileName.endsWith('.txt');

    if (!isImage && !isText) {
      return "AI analysis is currently only supported for images and text files.";
    }

    let prompt = "Analyze this file and provide a concise summary of its contents.";
    const parts: any[] = [];

    if (isImage) {
      const imagePart = await fileToGenerativePart(file);
      parts.push(imagePart);
      prompt = "Describe this image in detail. Identify key objects, text, or themes present.";
    } else if (isText) {
       const textContent = await file.text();
       // Truncate if too large to avoid token limits on very large raw files, though Flash has large context.
       // Safe limit for demo purposes: 30k chars
       const safeText = textContent.slice(0, 30000); 
       parts.push({ text: `File Name: ${fileName}\n\nFile Content:\n${safeText}` });
       prompt = "Summarize the key points of this document. If it is code, explain what it does.";
    }

    parts.push({ text: prompt });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts },
    });

    return response.text || "No analysis generated.";

  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    return `Analysis failed: ${error.message || "Unknown error"}`;
  }
};