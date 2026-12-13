
pdfjsLib.GlobalWorkerOptions.workerSrc =
"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const $ = id => document.getElementById(id);

let pdfText = "";
let pdfName = "";
let busy = false;

const input = $("pdfInput");
const welcome = $("assistantWelcome");
const conversation = $("conversation");

function showConversation() {
    welcome.classList.add("hidden");
    conversation.classList.remove("hidden");
}

function addMessage(type, text) {
    showConversation();

    const row = document.createElement("div");
    row.className = "chat-message " + type;

    const icon = document.createElement("div");
    icon.className = "chat-icon";
    icon.textContent = type === "user" ? "S" : "✦";

    const content = document.createElement("div");
    content.className = "chat-text";
    content.textContent = text;

    row.append(icon, content);
    conversation.appendChild(row);

    $("assistantContent").scrollTop =
        $("assistantContent").scrollHeight;
}

// PDF UPLOAD
async function uploadDocument(file) {
    if (!file) return;

    if (file.type !== "application/pdf") {
        alert("Please upload a PDF document.");
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert("PDF size should be less than 10 MB.");
        return;
    }

    $("fileLabel").textContent = "Reading document...";
    $("filePreview").classList.remove("hidden");

    try {
        const buffer = await file.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({
            data: buffer
        }).promise;

        let extracted = "";

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            extracted += content.items
                .map(item => item.str)
                .join(" ") + "\n";
        }

        if (!extracted.trim()) {
            throw new Error("No readable text found in PDF.");
        }

        pdfText = extracted;
        pdfName = file.name;

        $("fileLabel").textContent = pdfName;

        addMessage(
            "bot",
            `Your document is ready! ✨\n\n📄 ${pdfName}\n📚 ${pdf.numPages} pages extracted.\n\nYou can now ask questions about your document.`
        );

    } catch (error) {
        $("filePreview").classList.add("hidden");
        alert(error.message);
    }
}

input.addEventListener("change", () => {
    uploadDocument(input.files[0]);
    input.value = "";
});

$("uploadChat").onclick = () => input.click();

// RELEVANT TEXT SEARCH
function searchDocument(question) {
    const keywords = question.toLowerCase()
        .replace(/[^\w\s]/g, "")
        .split(/\s+/)
        .filter(word => word.length > 2);

    const sentences = pdfText.match(/[^.!?\n]+[.!?]?/g) || [];

    return sentences.map(sentence => {
        const lower = sentence.toLowerCase();

        let score = 0;

        keywords.forEach(word => {
            if (lower.includes(word)) score++;
        });

        return { sentence: sentence.trim(), score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(item => item.sentence);
}

// SUMMARY
function summarizeDocument() {
    const sentences = pdfText.match(/[^.!?\n]+[.!?]?/g) || [];

    return sentences
        .slice(0, 10)
        .map(item => item.trim())
        .filter(Boolean)
        .join("\n\n");
}

// RESPONSE GENERATION
function getResponse(question) {
    if (!pdfText) {
        return "Please upload a PDF first so I can explore its content. 📄";
    }

    const q = question.toLowerCase();

    if (q.includes("summar") || q.includes("overview")) {
        return "✨ DOCUMENT OVERVIEW\n\n" + summarizeDocument();
    }

    if (q.includes("how many pages")) {
        return "Your PDF has been uploaded and its text has been extracted. The exact page count is available during upload.";
    }

    const results = searchDocument(question);

    if (results.length === 0) {
        return "I couldn't find matching information in your PDF. Try using different keywords.";
    }

    return "✦ INFORMATION FOUND IN YOUR DOCUMENT\n\n" +
        results.join("\n\n");
}

// SEND MESSAGE
async function sendQuestion() {
    const field = $("questionInput");
    const question = field.value.trim();

    if (!question || busy) return;

    busy = true;
    field.value = "";

    addMessage("user", question);

    const typing = document.createElement("div");
    typing.className = "chat-message";
    typing.innerHTML = `
        <div class="chat-icon">✦</div>
        <div class="chat-text">QueryMate is exploring your document...</div>
    `;

    conversation.appendChild(typing);

    await new Promise(resolve => setTimeout(resolve, 500));

    const response = getResponse(question);

    typing.remove();
    addMessage("bot", response);

    busy = false;
}

$("chatSend").onclick = sendQuestion;

$("questionInput").addEventListener("keydown", event => {
    if (event.key === "Enter") {
        sendQuestion();
    }
});

// VOICE INPUT
$("voiceChat").onclick = () => {
    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Voice input is not supported in this browser.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";

    recognition.onresult = event => {
        $("questionInput").value =
            event.results[0][0].transcript;
        $("questionInput").focus();
    };

    recognition.start();
};

// REMOVE DOCUMENT
$("removeDocument").onclick = () => {
    pdfText = "";
    pdfName = "";

    $("filePreview").classList.add("hidden");
    conversation.innerHTML = "";

    conversation.classList.add("hidden");
    welcome.classList.remove("hidden");
};

// DRAG AND DROP
const assistantBox = document.querySelector(".assistant-box");

assistantBox.addEventListener("dragover", event => {
    event.preventDefault();
    assistantBox.style.borderColor = "#8068df";
});

assistantBox.addEventListener("dragleave", () => {
    assistantBox.style.borderColor = "";
});

assistantBox.addEventListener("drop", event => {
    event.preventDefault();
    assistantBox.style.borderColor = "";

    const file = event.dataTransfer.files[0];
    uploadDocument(file);
});
