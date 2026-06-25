import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API endpoint for Gemini AI Generation
  app.post("/api/generate-project", async (req, res) => {
    try {
      const { title } = req.body;
      if (!title || typeof title !== "string") {
        return res.status(400).json({ error: "Proje başlığı gereklidir." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Gemini API anahtarı sunucuda yapılandırılmamış." });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const prompt = `Lütfen şu proje başlığına göre profesyonel bir portfolyo kaydı oluştur: "${title}". 
Döneceğin obje şunları içermelidir:
- subtitle: Projenin alt başlığı veya odağı (Örn: "Yapay Zeka Destekli Muhasebe", "Modern Web Platformu")
- category: Projenin kategorisi. Kesinlikle şu dört kategoriden biri olmalıdır: "Yapay Zeka", "Yazılım / Web", "Tasarım & Prodüksiyon", "Edebi Eserler".
- client: Bu projeyi talep eden örnek bir müşteri veya kurum adı (Örn: "AI Lab", "Kişisel Gelişim", "X Medya")
- description: Projenin teknik mimarisini, aşılan zorlukları, kullanılan teknolojileri ve yarattığı etkiyi kurumsal, teknik ve akıcı bir dille anlatan en az 3-4 cümlelik profesyonel detaylı açıklama.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subtitle: { type: Type.STRING },
              category: { type: Type.STRING },
              client: { type: Type.STRING },
              description: { type: Type.STRING }
            },
            required: ["subtitle", "category", "client", "description"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Boş yanıt alındı.");
      }

      const data = JSON.parse(responseText.trim());
      return res.json(data);

    } catch (error: any) {
      console.error("Gemini API Error:", error);
      return res.status(500).json({ error: error?.message || "AI üretimi sırasında hata oluştu." });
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
