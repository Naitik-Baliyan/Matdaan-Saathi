const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const Groq = require('groq-sdk');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

app.post('/api/chat', async (req, res) => {
    try {
        const { messages, context } = req.body;
        
        // Ensure messages is an array
        const safeMessages = Array.isArray(messages) ? messages : [];
        
        // Prepare messages for Groq: [System Prompt, ...Chat History]
        const groqMessages = [
            { role: "system", content: context || "You are Saathi, a friendly election assistant." },
            ...safeMessages
        ];

        // Try the latest supported Groq models in order
        const modelsToTry = [
            "llama-3.3-70b-versatile",
            "llama3-8b-8192",
            "gemma2-9b-it"
        ];

        for (const modelName of modelsToTry) {
            try {
                console.log(`Trying model: ${modelName} with ${groqMessages.length} messages`);
                const completion = await groq.chat.completions.create({
                    messages: groqMessages,
                    model: modelName,
                    temperature: 0.7,
                    max_tokens: 1024,
                });

                const text = completion.choices[0]?.message?.content || "";
                if (text) {
                    console.log(`Success with: ${modelName}`);
                    return res.json({ text });
                }
            } catch (err) {
                console.error(`Model ${modelName} failed:`, err.message);
                if (err.status === 400 || err.message.includes("decommissioned")) continue;
                continue;
            }
        }

        res.status(500).json({ error: 'All AI models failed.' });
    } catch (error) {
        console.error('Final Backend Error:', error.message);
        res.status(500).json({ error: 'Failed to generate response', details: error.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} (Defensive History Enabled)`);
});
