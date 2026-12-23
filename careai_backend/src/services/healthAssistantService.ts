import Groq from 'groq-sdk';
import { env } from '../config/env.js';

/** AI symptom analysis (Groq) used by the patient symptom checker */

type UrgencyLevel = 'low' | 'medium' | 'high';
type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type SymptomAnalysisResult = {
  analysis: string;
  suggestedSpecializations: string[];
  urgencyLevel: UrgencyLevel;
  probableConditions?: string[];
  rawModelOutput?: string;
};

let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!env.groqApiKey) {
    throw new Error('GROQ_API_KEY is not configured. Set it in your backend .env file.');
  }
  if (!groqClient) {
    groqClient = new Groq({ apiKey: env.groqApiKey });
  }
  return groqClient;
}

async function createCompletion(messages: ChatMessage[], {
  temperature = 0.4,
  maxTokens = 900,
}: { temperature?: number; maxTokens?: number } = {}): Promise<string> {
  const completion = await getGroqClient().chat.completions.create({
    model: env.groqModel,
    messages,
    temperature,
    max_tokens: maxTokens,
    // gpt-oss models "think" first; keep it short so the answer is not cut off
    ...(env.groqModel.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
  });
  return completion.choices?.[0]?.message?.content?.trim() ?? '';
}

function safeUrgencyLevel(value: unknown): UrgencyLevel {
  return value === 'high' || value === 'low' || value === 'medium' ? value : 'medium';
}

function extractJsonFragment(text: string): any | null {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Failed to parse Groq JSON response:', error);
    return null;
  }
}

export async function analyzeSymptoms(symptoms: string): Promise<SymptomAnalysisResult> {
  const systemPrompt: ChatMessage = {
    role: 'system',
    content:
      'You are a clinical decision support assistant. Analyze the symptoms and medical context provided. If previous analysis or conditions are mentioned, use that information. Respond strictly in JSON without extra commentary.',
  };
  const userPrompt: ChatMessage = {
    role: 'user',
    content: `Analyze the patient's symptoms and any previous medical context. Respond ONLY with JSON in this exact format:
{
  "analysis": "Brief clinical interpretation based on symptoms and any previous conditions mentioned",
  "suggestedSpecializations": ["Specialist 1", "Specialist 2"],
  "urgencyLevel": "low|medium|high",
  "probableConditions": ["Condition A", "Condition B"]
}

Available specializations: Cardiology, Dermatology, Neurology, Orthopedics, Pediatrics, General Medicine, Psychiatry, Gynecology, Ophthalmology, ENT, Endocrinology, Gastroenterology, Pulmonology, Rheumatology, Urology, Oncology, Emergency Medicine

Patient input: ${symptoms}

IMPORTANT: 
- If "Previous analysis:" is mentioned in the input, use those predicted conditions to recommend appropriate specialists
- If the patient is asking for doctor recommendations after a diagnosis, suggest specialists for the diagnosed condition
- Keep analysis brief and relevant to what the patient is asking
- Only suggest specializations that match the symptoms or previously mentioned conditions
- If no specific specialty is clear, use "General Medicine"`,
  };

  const raw = await createCompletion([systemPrompt, userPrompt], { temperature: 0.25, maxTokens: 700 });
  const parsed = extractJsonFragment(raw);

  if (parsed) {
    const analysis = typeof parsed.analysis === 'string' && parsed.analysis.trim().length > 0
      ? parsed.analysis.trim()
      : 'Unable to generate analysis for the provided symptoms. Please consult a clinician.';

    const specializations = Array.isArray(parsed.suggestedSpecializations)
      ? parsed.suggestedSpecializations.map((spec: unknown) => String(spec)).filter(Boolean)
      : [];

    return {
      analysis,
      suggestedSpecializations: specializations.length > 0 ? specializations : ['General Medicine'],
      urgencyLevel: safeUrgencyLevel(parsed.urgencyLevel),
      probableConditions: Array.isArray(parsed.probableConditions)
        ? parsed.probableConditions.map((condition: unknown) => String(condition)).filter(Boolean)
        : undefined,
      rawModelOutput: raw,
    };
  }

  return {
    analysis: raw || 'The AI service could not analyze the symptoms right now. Please try again shortly.',
    suggestedSpecializations: ['General Medicine'],
    urgencyLevel: 'medium',
    rawModelOutput: raw,
  };
}
