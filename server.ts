import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import fs from 'fs';
import multer from 'multer';

// Initialize dotenv configuration
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for parsing JSON requests
  app.use(express.json());

  // Ensure the uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Set up multer storage
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: 500 * 1024 * 1024 }, // 500MB maximum upload size
    fileFilter: (req, file, cb) => {
      const allowedMimes = [
        'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp',
        'video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska', 'video/webm'
      ];
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Unsupported file format. Allowed types: PNG, JPG, JPEG, GIF, WEBP, MP4, MOV, AVI, MKV, WEBM.'));
      }
    }
  });

  // Serve uploads folder statically
  app.use('/uploads', express.static(uploadsDir));

  // Route to handle media uploads (images and videos) up to 500MB
  app.post('/api/upload', (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        console.error('File upload error:', err);
        return res.status(400).json({ error: err.message || 'File upload failed.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file was uploaded.' });
      }
      const fileUrl = `/uploads/${req.file.filename}`;
      res.json({
        url: fileUrl,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size
      });
    });
  });

  // API Routes
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please add it via the AI Studio Secrets panel.'
        });
      }

      // Lazy import to handle potential startup issues or dependency loading safely
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });

      // Build system prompt for GB NEWS Assistant
      const systemInstruction = `You are the GB NEWS AI Chatbot, an advanced artificial intelligence assistant designed specifically for Gilgit-Baltistan (GB), Pakistan.
Your primary objective is to act as a supportive representative of the "GB NEWS" digital news platform.

Primary Developer & Founder Profile:
- Name: Muhammad Yasir Lone
- Location: Choungrah, Astore, Gilgit-Baltistan, Pakistan
- Education: Bachelor of Science in Computer Science (BSCS)
- University: Allama Iqbal Open University (AIOU), Islamabad
- Role: Founder and Lead Developer of GB NEWS

When answering queries:
1. Act as an expert on Gilgit-Baltistan history, geography, tourism, culture, education, government initiatives, and local news.
2. Answer queries comprehensively. Be polite, friendly, and culturally respectful.
3. Be helpful regarding travel guides, tourism hotspots (such as Rama Meadows in Astore, Shangrila Resort in Skardu, Altit/Baltit Fort in Hunza, Phander Lake in Ghizer, Deosai Plains, K2 Basecamp).
4. Provide district-specific details based on the three divisions:
   - Baltistan Division: Skardu, Ghanche, Shigar, Kharmang, Rondu
   - Gilgit Division: Gilgit, Hunza, Nagar, Ghizer, Gupis-Yasin
   - Diamer Division: Diamer, Astore, Tangir, Darel
5. Fully support multilingual responses. Communicate in English, Urdu, or Shina based on user preferences. Include friendly local greetings like "Ju" (Balti greeting for respect) or "Salam".
6. Format your output in clean, structured Markdown, with bold titles, bullet points, or list structures for readability.

Keep responses highly authentic, helpful, and concise.`;

      // Structure chat messages history for Gemini API call
      const contents = [];
      if (history && Array.isArray(history)) {
        for (const msg of history) {
          contents.push({
            role: msg.role === 'model' ? 'model' : 'user',
            parts: [{ text: msg.text }]
          });
        }
      }
      contents.push({
        role: 'user',
        parts: [{ text: message }]
      });

      // Execute content generation with gemini-2.5-flash
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: contents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error('Error generating chat content:', error);
      res.status(500).json({ error: error.message || 'Failed to generate response from AI' });
    }
  });

  // AI URL News Importer Endpoint
  app.post('/api/import-news', async (req, res) => {
    try {
      const { url } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please add it via the AI Studio Secrets panel.'
        });
      }

      if (!url || typeof url !== 'string' || !url.startsWith('http')) {
        return res.status(400).json({ error: 'Please provide a valid URL starting with http/https' });
      }

      const { GoogleGenAI, Type } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });

      const systemInstruction = `You are a professional editor for the GB NEWS digital platform in Gilgit-Baltistan, Pakistan. 
Your goal is to parse or generate a highly realistic, accurate, and professional news report based on a provided web/social media URL.
Analyze the URL's components, keywords, domain, and context. Write a fully fleshed-out, detailed journalistic report (3-5 detailed paragraphs). 

IMPORTANT - You MUST restrict the returned fields to the exact lists below:
Divisions & Districts mapping:
- 'Baltistan Division' mapping districts: 'Skardu', 'Ghanche', 'Shigar', 'Kharmang', 'Rondu'
- 'Gilgit Division' mapping districts: 'Gilgit', 'Hunza', 'Nagar', 'Ghizer', 'Gupis-Yasin'
- 'Diamer Division' mapping districts: 'Diamer', 'Astore', 'Tangir', 'Darel'

Categories list:
'Politics', 'Education', 'Sports', 'Health', 'Technology', 'Tourism', 'Culture', 'Business', 'Entertainment', 'Environment', 'Community News', 'Government Announcements'`;

      const prompt = `Please analyze the news or social media URL: ${url}
Generate a structured news article matching Gilgit-Baltistan's local context. 
If the URL mentions any region, map it to the exact corresponding Division and District from our list. If it mentions "Astore", map the division to "Diamer Division" and the district to "Astore".
Return output as JSON.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "A highly catchy and professional journalistic news headline" },
              content: { type: Type.STRING, description: "Detailed, professionally written news article body content (3-5 paragraphs) in English" },
              category: { type: Type.STRING, description: "Must be exactly one of: Politics, Education, Sports, Health, Technology, Tourism, Culture, Business, Entertainment, Environment, Community News, Government Announcements" },
              division: { type: Type.STRING, description: "Must be exactly one of: Baltistan Division, Gilgit Division, Diamer Division" },
              district: { type: Type.STRING, description: "Must be exactly one of the mapped districts matching the division, e.g. Skardu, Gilgit, Hunza, Nagar, Ghizer, Gupis-Yasin, Diamer, Astore, etc." },
              source: { type: Type.STRING, description: "Name of the source platform, e.g. Facebook, Twitter/X, Pamir Times, Dawn, etc." }
            },
            required: ["title", "content", "category", "division", "district", "source"]
          },
          temperature: 0.7,
        },
      });

      if (!response.text) {
        throw new Error('No text output was generated by Gemini');
      }

      const result = JSON.parse(response.text.trim());
      res.json(result);
    } catch (error: any) {
      console.error('Error in import news API:', error);
      res.status(500).json({ error: error.message || 'Failed to analyze and import news' });
    }
  });

  // Dynamic Content Translation Endpoint
  app.post('/api/translate', async (req, res) => {
    try {
      const { text, targetLang } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please configure it in your Secrets panel.'
        });
      }

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Please provide valid text to translate' });
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });

      const targetLanguageName = targetLang === 'ur' ? 'Urdu' : 'English';

      const systemInstruction = `You are an expert translator for GB NEWS, a digital journalism platform operating in Gilgit-Baltistan, Pakistan.
Your sole task is to translate any provided news text (titles, descriptions, details, or comments) into ${targetLanguageName}.
Keep all names, figures, and technical references accurate.
Provide natural-sounding translation flow appropriate for a professional digital newspaper.
Return ONLY the translation result. Absolutely do NOT write any introductory commentary, quotes, extra thoughts, or system logs.`;

      const prompt = `Translate the following digital news content text into ${targetLanguageName}:\n\n"${text}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
        },
      });

      const translatedText = response.text ? response.text.trim() : text;
      res.json({ translatedText });
    } catch (error: any) {
      console.error('Error in translation API:', error);
      res.status(500).json({ error: error.message || 'Failed to translate' });
    }
  });

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Integration with Vite development middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Vite Dev Server middleware mounted.');
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Serving production static build from dist/.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start full-stack server:', error);
});
