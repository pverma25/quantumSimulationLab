/**
 * AI Tutor Controller
 *
 * Wraps Google Gemini to power the platform's AI-assisted tutoring:
 * concept explanations, circuit debugging/optimization, free-form chat,
 * and personalized learning recommendations based on stored progress.
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const UserProgress = require("../models/UserProgress");
const Challenge = require("../models/Challenge");
const Course = require("../models/Course");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

let genAI = null;
if (GEMINI_API_KEY) {
  genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
}

const SYSTEM_INSTRUCTION = `You are the AI Tutor embedded inside "Quantum Simulation Lab", a web platform for learning quantum computing (qubits, superposition, entanglement, quantum gates, and algorithms like Deutsch-Jozsa, Grover's, Shor's).
Rules:
- Explain concepts clearly and simply, building intuition before formalism.
- When math is needed, wrap it in $$ ... $$ (block) or $ ... $ (inline) LaTeX — the platform renders KaTeX.
- When reviewing a quantum circuit or code, point out concrete bugs (wrong gate, wrong qubit index, missing measurement) and concrete optimizations (gate cancellation, fewer CNOTs, redundant identity gates).
- Keep answers focused and skimmable: short paragraphs, bullet points where useful.
- Never invent platform features that don't exist. If unsure, say so.
- Default to Qiskit-style syntax unless the user's code/context indicates PennyLane or Cirq.`;

function getModel() {
  if (!genAI) {
    const err = new Error(
      "AI Tutor is not configured. Set GEMINI_API_KEY in the server .env file."
    );
    err.code = "AI_NOT_CONFIGURED";
    throw err;
  }
  return genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: SYSTEM_INSTRUCTION,
  });
}

function handleAIError(res, error) {
  console.error("AI Tutor error:", error);
  if (error.code === "AI_NOT_CONFIGURED") {
    return res.status(503).json({ error: error.message });
  }
  return res.status(502).json({ error: "AI Tutor is temporarily unavailable. Please try again." });
}

// POST /api/ai/chat
// body: { message, history?: [{role: 'user'|'model', text}], context?: { page, algorithmId, code } }
async function chat(req, res) {
  try {
    const { message, history = [], context = {} } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message is required" });
    }

    const model = getModel();

    let contextPreamble = "";
    if (context.page) contextPreamble += `The user is currently on the "${context.page}" page. `;
    if (context.algorithmId) contextPreamble += `They are viewing the "${context.algorithmId}" algorithm. `;
    if (context.code) {
      contextPreamble += `Here is their current code/circuit for reference:\n\`\`\`\n${String(context.code).slice(0, 4000)}\n\`\`\`\n`;
    }

    const chatSession = model.startChat({
      history: history.slice(-10).map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.text }],
      })),
      generationConfig: { maxOutputTokens: 1024, temperature: 0.6 },
    });

    const result = await chatSession.sendMessage(
      contextPreamble ? `${contextPreamble}\n\nUser question: ${message}` : message
    );
    const text = result.response.text();

    res.json({ reply: text });
  } catch (error) {
    handleAIError(res, error);
  }
}

// POST /api/ai/explain
// body: { concept }
async function explainConcept(req, res) {
  try {
    const { concept } = req.body;
    if (!concept) return res.status(400).json({ error: "concept is required" });

    const model = getModel();
    const prompt = `Explain the quantum computing concept "${concept}" to a learner on this platform. Structure the answer as:
1. One-sentence intuitive definition.
2. A short analogy (non-technical).
3. The key math (if any), in LaTeX.
4. Why it matters for quantum algorithms.
Keep it under 220 words total.`;

    const result = await model.generateContent(prompt);
    res.json({ explanation: result.response.text() });
  } catch (error) {
    handleAIError(res, error);
  }
}

// POST /api/ai/analyze-circuit
// body: { code?, gates?, numQubits?, backend? }
async function analyzeCircuit(req, res) {
  try {
    const { code, gates, numQubits, backend = "qiskit" } = req.body;
    if (!code && !gates) {
      return res.status(400).json({ error: "code or gates is required" });
    }

    const model = getModel();
    let description;
    if (code) {
      description = `Here is a ${backend} circuit written by the user:\n\`\`\`python\n${String(code).slice(0, 6000)}\n\`\`\``;
    } else {
      description = `Here is a circuit built with the drag-and-drop editor: numQubits=${numQubits}, gate sequence (JSON)=${JSON.stringify(
        gates
      ).slice(0, 4000)}.`;
    }

    const prompt = `${description}

Review this circuit and respond in three short sections:
**Bugs**: any correctness issues (wrong gate, bad qubit index, missing measurement, likely crash). Say "None found" if clean.
**Optimizations**: gate-level simplifications (cancellations, redundant gates, fewer two-qubit gates). Say "None" if already minimal.
**What it does**: one or two sentences on the likely intent/output state of this circuit.
Be concise — this renders in a side panel.`;

    const result = await model.generateContent(prompt);
    res.json({ analysis: result.response.text() });
  } catch (error) {
    handleAIError(res, error);
  }
}

// GET /api/ai/recommend
async function recommend(req, res) {
  try {
    const model = getModel();
    const progress = await UserProgress.findOne({ user: req.user.id })
      .populate("courseProgress.course", "title")
      .populate("challengeProgress.challenge", "title numQubits allowedGates");

    const [allCourses, allChallenges] = await Promise.all([
      Course.find().select("title description"),
      Challenge.find().select("title desc numQubits allowedGates order").sort({ order: 1 }),
    ]);

    const completedCourseIds = new Set(
      (progress?.courseProgress || []).filter((c) => c.completed).map((c) => c.course?._id?.toString())
    );
    const completedChallengeIds = new Set(
      (progress?.challengeProgress || []).filter((c) => c.completed).map((c) => c.challenge?._id?.toString())
    );
    const struggledChallenges = (progress?.challengeProgress || []).filter(
      (c) => !c.completed && c.attempts >= 2
    );

    const remainingCourses = allCourses.filter((c) => !completedCourseIds.has(c._id.toString()));
    const remainingChallenges = allChallenges.filter((c) => !completedChallengeIds.has(c._id.toString()));

    const prompt = `A learner on the platform has this progress snapshot:
- Completed courses: ${completedCourseIds.size} of ${allCourses.length}
- Completed challenges: ${completedChallengeIds.size} of ${allChallenges.length}
- Challenges attempted 2+ times without success: ${JSON.stringify(
      struggledChallenges.map((s) => s.challenge?.title)
    )}
- Remaining courses: ${JSON.stringify(remainingCourses.slice(0, 8).map((c) => c.title))}
- Remaining challenges (in intended order): ${JSON.stringify(remainingChallenges.slice(0, 8).map((c) => c.title))}

Recommend a personalized learning path: pick the single best next course AND the single best next challenge, and if there are struggled challenges, suggest which underlying concept to revisit first. Respond as 3 short bullet points, no preamble.`;

    const result = await model.generateContent(prompt);

    res.json({
      recommendation: result.response.text(),
      stats: {
        coursesCompleted: completedCourseIds.size,
        totalCourses: allCourses.length,
        challengesCompleted: completedChallengeIds.size,
        totalChallenges: allChallenges.length,
        struggling: struggledChallenges.map((s) => s.challenge?.title).filter(Boolean),
      },
    });
  } catch (error) {
    handleAIError(res, error);
  }
}

module.exports = { chat, explainConcept, analyzeCircuit, recommend };
