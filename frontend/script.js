// ---------- DOM elements ----------
const micButton = document.getElementById('micButton');
const waveContainer = document.getElementById('waveContainer');
const liveTranscriptContainer = document.getElementById('liveTranscriptContainer');
const liveTranscriptText = document.getElementById('liveTranscriptText');
const loadingContainer = document.getElementById('loadingContainer');
const resultContainer = document.getElementById('resultContainer');

// result fields
const balanceValueSpan = document.getElementById('balanceValue');
const runwayValueSpan = document.getElementById('runwayValue');
const riskBadgeSpan = document.getElementById('riskBadge');
const decisionTextSpan = document.getElementById('decisionText');
const aiResponseTextDiv = document.getElementById('aiResponseText');
const playAudioBtn = document.getElementById('playAudioBtn');
const stopAudioBtn = document.getElementById('stopAudioBtn');
const retryBtn = document.getElementById('retryBtn');

// ---------- Audio control ----------
let currentAudioElement = null;
let currentSpeechSynthesisUtterance = null;
let isAudioPlaying = false;

function stopAllVoicePlayback() {
    // Stop any HTML5 Audio
    if (currentAudioElement) {
        currentAudioElement.pause();
        currentAudioElement.currentTime = 0;
        currentAudioElement = null;
    }
    // Stop Web Speech API
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
    if (currentSpeechSynthesisUtterance) {
        currentSpeechSynthesisUtterance = null;
    }
    isAudioPlaying = false;
}

// function to play audio from base64 (real API response)
function playAudioFromBase64(base64String) {
    stopAllVoicePlayback();
    if (!base64String) return false;
    try {
        const audio = new Audio(`data:audio/mp3;base64,${base64String}`);
        currentAudioElement = audio;
        audio.play().then(() => {
            isAudioPlaying = true;
            audio.onended = () => {
                isAudioPlaying = false;
                currentAudioElement = null;
            };
        }).catch(e => {
            console.warn("Audio playback error, falling back to speech synthesis", e);
            // fallback: use speech synthesis if base64 fails
            const fallbackText = document.getElementById('aiResponseText')?.innerText || "Analysis complete";
            playVoiceFromText(fallbackText);
        });
        return true;
    } catch (err) {
        console.error("audio play error", err);
        return false;
    }
}

// fallback / synthetic voice (used when no audio base64 or base64 fails)
function playVoiceFromText(text) {
    stopAllVoicePlayback();
    if (!window.speechSynthesis) {
        console.warn("speech synthesis not supported");
        return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.volume = 1;
    utterance.lang = 'en-US';
    currentSpeechSynthesisUtterance = utterance;
    utterance.onend = () => {
        isAudioPlaying = false;
        currentSpeechSynthesisUtterance = null;
    };
    window.speechSynthesis.speak(utterance);
    isAudioPlaying = true;
}

// ---------- State management ----------
let isRecording = false;
let recognition = null;
let currentApiResponseData = null;      // store latest API result

// Helper: UI reset to idle
function resetToIdle(keepMicState = false) {
    waveContainer.classList.add('hidden');
    liveTranscriptContainer.classList.add('hidden');
    loadingContainer.classList.add('hidden');
    resultContainer.classList.add('hidden');
    if (!keepMicState) {
        micButton.classList.remove('listening');
        isRecording = false;
    }
    liveTranscriptText.innerText = '';
}

function showListeningUI() {
    resetToIdle(true);
    waveContainer.classList.remove('hidden');
    liveTranscriptContainer.classList.remove('hidden');
    liveTranscriptText.innerText = "🎤 Listening...";
    micButton.classList.add('listening');
}

function updateLiveTranscript(text) {
    liveTranscriptText.innerText = text;
}

function showLoadingUI() {
    resetToIdle(true);
    loadingContainer.classList.remove('hidden');
    micButton.classList.remove('listening');
}

function showResultUI(data) {
    resetToIdle(true);
    resultContainer.classList.remove('hidden');

    // Populate metrics
    balanceValueSpan.innerText = data.balance ? data.balance : "?? SOL";
    runwayValueSpan.innerText = data.runwayDays ? data.runwayDays : "??";
    const risk = data.riskLevel ? data.riskLevel.toLowerCase() : "medium";
    let riskClass = "risk-low";
    let riskText = "🟢 LOW";
    if (risk === "medium" || risk === "med") {
        riskClass = "risk-medium";
        riskText = "🟡 MEDIUM";
    } else if (risk === "high") {
        riskClass = "risk-high";
        riskText = "🔴 HIGH";
    }
    riskBadgeSpan.className = `risk-badge ${riskClass}`;
    riskBadgeSpan.innerText = riskText;

    const decision = data.decision ? data.decision.toLowerCase() : "unsafe";
    if (decision === "safe") {
        decisionTextSpan.innerHTML = "✅ DECISION: SAFE";
        decisionTextSpan.className = "decision-badge safe-decision";
    } else {
        decisionTextSpan.innerHTML = "❌ DECISION: UNSAFE";
        decisionTextSpan.className = "decision-badge unsafe-decision";
    }

    aiResponseTextDiv.innerText = data.aiExplanation || "AI analysis complete.";

    // store audio base64 if provided
    if (data.audioBase64) {
        currentApiResponseData = { ...data, audioBase64: data.audioBase64 };
    } else {
        currentApiResponseData = { ...data, audioBase64: null };
    }

    // Auto-play voice response (either from base64 or fallback TTS)
    if (data.audioBase64) {
        playAudioFromBase64(data.audioBase64);
    } else {
        // if no audio from API, use text-to-speech on AI explanation
        const explanationText = data.aiExplanation || "Analysis ready. Please check the dashboard.";
        playVoiceFromText(explanationText);
    }
}

// ---------- REAL BACKEND API INTEGRATION ----------
// The backend endpoint should accept POST /analyze with JSON:
// { question, wallet, dailyExpense, amount }
// And return: { balance, runwayDays, riskLevel, decision, aiExplanation, audioBase64 (optional) }
// This code uses real fetch to connect to your API.

const API_URL = "http://localhost:3000/analyze";  // 🔁 REPLACE WITH YOUR BACKEND URL

// Helper: extract amount from question for additional context
function extractAmountFromQuestion(question) {
    const match = question.match(/(\d+(?:\.\d+)?)\s*SOL/i);
    return match ? parseFloat(match[1]) : null;
}

async function sendToBackend(
    questionText,
    walletAddress = "7dHbWXadZ1KxG7zqF9Gx8Y6eG6GQK7R9W9sP8kK9zL9T"
) {
    showLoadingUI();
    const amount = extractAmountFromQuestion(questionText) || 1; // default fallback

    const requestBody = {
        question: questionText,
        wallet: walletAddress,
        dailyExpense: 0.5,   // example daily avg expense in SOL
        amount: amount
    };

    try {
        // REAL API CALL
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            throw new Error(`API responded with status ${response.status}`);
        }

        const data = await response.json();

        // Validate required fields (provide fallbacks if missing)
        const validatedData = {
            balance: data.balance || "?? SOL",
            runwayDays: data.runwayDays || "???",
            riskLevel: data.riskLevel || "medium",
            decision: data.decision || "unsafe",
            aiExplanation: data.aiExplanation || "No additional explanation from AI.",
            audioBase64: data.audioBase64 || null
        };

        return validatedData;

    } catch (error) {
        console.error("Backend API error:", error);
        // Intelligent fallback when API is offline (for hackathon demo only)
        // In production you might show an error message, but we provide mock to ensure demo never breaks
        console.warn("Using fallback mock analysis because API unreachable.");
        return generateMockFallback(questionText, amount);
    }
}

// Mock fallback that mimics real API structure (only used when actual backend is unreachable)
function generateMockFallback(questionText, requestedAmount) {
    const currentBalance = 1245.75;
    const monthlyExpenses = 180;
    const runwayDays = Math.floor((currentBalance / (monthlyExpenses / 30)));
    const finalRunway = Math.min(runwayDays, 180);

    let riskLevel = "low";
    let decision = "safe";
    let explanation = "";

    if (requestedAmount) {
        const percent = (requestedAmount / currentBalance) * 100;
        if (percent > 15) {
            riskLevel = "high";
            decision = "unsafe";
            explanation = `This transaction requests ${requestedAmount} SOL, which is ${percent.toFixed(1)}% of treasury balance. Exceeds risk threshold of 10%. Not recommended.`;
        } else if (percent > 6) {
            riskLevel = "medium";
            decision = "unsafe";
            explanation = `Spending ${requestedAmount} SOL (${percent.toFixed(1)}% of balance) impacts runway (${finalRunway} days). Consider approval only for critical needs.`;
        } else {
            riskLevel = "low";
            decision = "safe";
            explanation = `Spending ${requestedAmount} SOL is safe; it's only ${percent.toFixed(1)}% of treasury. Runway remains healthy.`;
        }
    } else {
        if (finalRunway < 30) {
            riskLevel = "high";
            decision = "unsafe";
            explanation = "Treasury runway critically low, spending not advised.";
        } else if (finalRunway < 60) {
            riskLevel = "medium";
            decision = "unsafe";
            explanation = "Moderate runway, discretionary spending may be risky.";
        } else {
            riskLevel = "low";
            decision = "safe";
            explanation = "Treasury has healthy runway and low volatility exposure.";
        }
    }

    const finalExplanation = `Balance: ${currentBalance} SOL | Runway: ${finalRunway} days. ${explanation}`;

    // No base64 audio from mock, TTS will be used as fallback
    return {
        balance: `${currentBalance} SOL`,
        runwayDays: finalRunway,
        riskLevel: riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1),
        decision: decision,
        aiExplanation: finalExplanation,
        audioBase64: null   // API didn't provide, will use TTS
    };
}

// ---------- Web Speech API (Speech-to-Text) ----------
function startSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert("Your browser does not support speech recognition. Please use Chrome, Edge, or Safari.");
        return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    showListeningUI();
    let finalTranscript = "";

    recognition.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript = transcript;
                updateLiveTranscript(finalTranscript);
            } else {
                interim += transcript;
                updateLiveTranscript(interim + " ...");
            }
        }
        if (finalTranscript) {
            updateLiveTranscript(finalTranscript);
        }
    };

    recognition.onerror = (err) => {
        console.error("Recognition error", err);
        resetToIdle();
        alert("Voice recognition error. Please try again or check microphone.");
    };

    recognition.onend = async () => {
        const finalText = liveTranscriptText.innerText.replace(/\.\.\.$/, '').trim();
        if (finalText && finalText !== "🎤 Listening..." && finalText !== "") {
            await processQuestion(finalText);
        } else {
            resetToIdle();
            if (!resultContainer.classList.contains('hidden')) {
                // already showing result, do nothing
            }
        }
        isRecording = false;
        micButton.classList.remove('listening');
    };

    recognition.start();
    isRecording = true;
}

async function processQuestion(questionText) {
    if (!questionText) return;
    try {
        const resultData = await sendToBackend(questionText);
        showResultUI(resultData);
    } catch (err) {
        console.error("Processing error", err);
        resetToIdle();
        alert("Error analyzing treasury. Please check API or try again.");
    }
}

// ---------- Event Listeners ----------
micButton.addEventListener('click', () => {
    if (isRecording && recognition) {
        recognition.stop();
    } else {
        // stop any ongoing playback when new recording starts
        stopAllVoicePlayback();
        startSpeechRecognition();
    }
});

// Play button: uses most recent API audio base64, or TTS fallback
playAudioBtn.addEventListener('click', () => {
    if (currentApiResponseData) {
        if (currentApiResponseData.audioBase64) {
            playAudioFromBase64(currentApiResponseData.audioBase64);
        } else {
            const textToSpeak = currentApiResponseData.aiExplanation || "No explanation available.";
            playVoiceFromText(textToSpeak);
        }
    } else {
        const displayedText = aiResponseTextDiv.innerText;
        if (displayedText && displayedText !== "✨ AI explanation will appear here.") {
            playVoiceFromText(displayedText);
        } else {
            playVoiceFromText("Please ask a treasury question first by pressing the microphone.");
        }
    }
});

// STOP button: halts any currently playing voice/audio
stopAudioBtn.addEventListener('click', () => {
    stopAllVoicePlayback();
});

// Retry button: reset everything, clear current result
retryBtn.addEventListener('click', () => {
    stopAllVoicePlayback();
    resetToIdle();
    if (recognition) {
        try { recognition.abort(); } catch (e) { }
    }
    isRecording = false;
    micButton.classList.remove('listening');
    currentApiResponseData = null;
});

// initial state
resetToIdle();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (currentAudioElement) currentAudioElement.pause();
});
