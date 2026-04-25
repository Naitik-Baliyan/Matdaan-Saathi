// State Management
let userData = {
    name: "",
    age: null,
    state: "",
    email: "",
    isFirstTime: null,
    isLoggedIn: false,
    onboardingPhase: "initial",
    chatHistory: [], // Store messages for AI memory: { role: 'user'|'assistant', content: '' }
    isVoiceEnabled: false, // Voice is OFF by default
    hasGreeted: false // Track if we've already said Namaste
};

const journeySteps = [
    { 
        id: 1, 
        title: "Apply for New Voter ID", 
        description: "Submit Form 6 on the official portal to register as a new voter.", 
        link: "https://voters.eci.gov.in/",
        linkText: "Open Voters' Portal"
    },
    { 
        id: 2, 
        title: "Find Your Polling Booth", 
        description: "Watch this guide to learn how to locate your assigned polling station.", 
        link: "https://www.youtube.com/watch?v=S094S1H5jP8",
        linkText: "Watch Guide Video"
    },
    { 
        id: 3, 
        title: "Verify Your Name in Roll", 
        description: "Ensure your name is in the electoral roll before election day.", 
        link: "https://electoralsearch.eci.gov.in/",
        linkText: "Search Electoral Roll"
    }
];

const electionQuotes = [
    { text: "Democracy is not merely a form of government. It is primarily a mode of associated living.", author: "B.R. Ambedkar" },
    { text: "The ballot is stronger than the bullet.", author: "Abraham Lincoln" },
    { text: "Your vote is your voice. Don't let it be silenced.", author: "Matdaan Saathi" },
    { text: "A vote is like a rifle; its usefulness depends upon the character of the user.", author: "Theodore Roosevelt" },
    { text: "The power to shape the future is in your hands. Every vote counts.", author: "Election Commission" }
];

// --- Navigation ---
function showLogin() {
    document.getElementById('home-screen').style.display = 'none';
    document.getElementById('login-screen').style.display = 'flex';
}

function showHome() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('home-screen').style.display = 'flex';
}

function finishLogin() {
    const email = document.getElementById('user-email').value;
    const name = document.getElementById('user-name').value;
    const age = document.getElementById('user-age').value;
    const state = document.getElementById('user-state').value;

    if (!email || !name || !age || !state) {
        alert("Please fill in all details.");
        return;
    }

    userData.email = email;
    userData.name = name;
    userData.age = parseInt(age);
    userData.state = state;
    userData.isLoggedIn = true;
    userData.onboardingPhase = "complete";

    localStorage.setItem('voterProfile', JSON.stringify(userData));
    enterDashboard();
}

function startGuestChat() {
    userData.isLoggedIn = false;
    userData.onboardingPhase = "gathering_info";
    enterDashboard();
    
    const intro = "Hi! I am Saathi, your personal AI-powered voter assistant. Before we start, may I know your name, age, and which state you're from?";
    addMessage("Saathi", intro, "ai");
    userData.chatHistory.push({ role: "assistant", content: intro });
}

function enterDashboard() {
    document.getElementById('home-screen').style.display = 'none';
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-dashboard').style.display = 'flex';
    
    // Set a random quote
    const randomQuote = electionQuotes[Math.floor(Math.random() * electionQuotes.length)];
    document.getElementById('daily-quote').innerText = `"${randomQuote.text}"`;
    document.getElementById('sub-status').innerText = `- ${randomQuote.author}`;
    
    initRoadmap();
}

// --- Chat Logic ---
async function handleChat() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    if (!message) return;

    addMessage("You", message, "user");
    userData.chatHistory.push({ role: "user", content: message });
    input.value = "";

    const thinkingMsg = addMessage("Saathi", "...", "ai thinking");

    try {
        const response = await callAI();
        thinkingMsg.remove();
        addMessage("Saathi", response, "ai");
        userData.chatHistory.push({ role: "assistant", content: response });
        
        // Speak if enabled
        if (userData.isVoiceEnabled) {
            speakText(response);
        }
        
        // Try to update user info if missing
        if (userData.onboardingPhase === "gathering_info") {
            tryAutoUpdateProfile(message);
        }
        
    } catch (error) {
        thinkingMsg.innerText = "Sorry, I'm having trouble connecting. Please check if the server is running.";
        console.error(error);
    }
}

function addMessage(sender, text, type) {
    const chatBox = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type}`;
    msgDiv.innerHTML = `
        <div class="msg-bubble">
            <strong>${sender}</strong>
            <p>${text}</p>
        </div>
    `;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgDiv;
}

async function callAI() {
    const systemInstruction = `You are "Saathi", a smart, friendly, and neutral election assistant for India.
    
    PERSONALITY:
    - Warm, helpful, and strictly neutral.
    - Keep responses SHORT (2-4 lines).
    
    USER PROFILE:
    - Name: ${userData.name || "Unknown"}
    - Age: ${userData.age || "Unknown"}
    - State: ${userData.state || "Unknown"}
    
    GOAL:
    - If user info is missing, politely gather it during conversation.
    - If age < 18, explain they aren't eligible but can learn.
    - If age >= 18, guide them on registration/voting.
    - NEVER mention political parties or candidates.`;

    const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            messages: userData.chatHistory,
            context: systemInstruction
        })
    });

    const data = await response.json();
    return data.text || "I'm sorry, I couldn't process that.";
}

// --- Voice Synthesis ---
function toggleVoice() {
    userData.isVoiceEnabled = !userData.isVoiceEnabled;
    const btn = document.getElementById('voice-toggle');
    const icon = document.getElementById('voice-icon');
    
    if (userData.isVoiceEnabled) {
        btn.classList.add('active');
        // Speaker On Icon
        icon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>';
        speakText("Voice enabled. I am ready to speak.");
    } else {
        btn.classList.remove('active');
        // Speaker Off Icon (with X)
        icon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>';
        window.speechSynthesis.cancel();
    }
}

function speakText(text) {
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    
    let prefix = "";
    
    // 1. Only say Namaste the first time in a session
    if (!userData.hasGreeted) {
        prefix = userData.name ? `Namaste ${userData.name}, ` : "Namaste, ";
        userData.hasGreeted = true;
    }
    
    // 2. Clean text: remove markdown, emojis, and unwanted symbols for smoother speech
    const cleanText = text.replace(/[*_#]/g, '').replace(/[\u{1F600}-\u{1F64F}]/gu, '');
    
    // 3. Create the utterance with the conditional greeting prepended
    const utterance = new SpeechSynthesisUtterance(prefix + cleanText);
    
    // 4. Set a natural, clear rate (0.9 for clarity)
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    
    // 5. Targeting an Indian English voice
    const voices = window.speechSynthesis.getVoices();
    const indianVoice = voices.find(v => v.lang === 'en-IN' || v.name.includes('India'));
    const fallbackVoice = voices.find(v => v.lang.includes('en-GB') || v.name.includes('Female'));
    
    if (indianVoice) {
        utterance.voice = indianVoice;
    } else if (fallbackVoice) {
        utterance.voice = fallbackVoice;
    }
    
    window.speechSynthesis.speak(utterance);
}

// Extract basic info from user input using simple regex (since we don't have function calling yet)
function tryAutoUpdateProfile(text) {
    const ageMatch = text.match(/\b(1[8-9]|[2-9][0-9])\b/);
    if (ageMatch && !userData.age) {
        userData.age = parseInt(ageMatch[0]);
    }
    
    // Very basic name detection (capitalized words after 'am' or 'name is')
    const nameMatch = text.match(/(?:am|name is|is)\s+([A-Z][a-z]+)/);
    if (nameMatch && !userData.name) {
        userData.name = nameMatch[1];
    }
}

// --- Roadmap ---
function initRoadmap() {
    const container = document.getElementById('journey-steps');
    container.innerHTML = journeySteps.map(step => `
        <div class="roadmap-step">
            <div class="step-icon">${step.id}</div>
            <div class="step-content">
                <h4>${step.title}</h4>
                <p style="margin-bottom: 10px;">${step.description}</p>
                <a href="${step.link}" target="_blank" class="step-link">
                    ${step.linkText}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                </a>
            </div>
        </div>
    `).join('');
}

function toggleRoadmap() {
    const drawer = document.getElementById('roadmap-drawer');
    const overlay = document.getElementById('drawer-overlay');
    drawer.classList.toggle('active');
    overlay.classList.toggle('active');
}

function toggleLeftSidebar() {
    document.querySelector('.sidebar-left').classList.toggle('collapsed');
}
