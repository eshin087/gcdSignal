import type { CategoryId, LiveSourceId } from "./types";

/**
 * Baseline "is this about AI at all" terms — used to gate sources that aren't
 * AI-native (/g/ vendor-name matches) so they
 * only contribute AI-relevant posts.
 */
export const AI_TERMS = [
  "ai", "llm", "gpt", "openai", "anthropic", "claude", "gemini", "deepseek",
  "chatbot", "machine learning", "neural", "deep learning",
  "artificial intelligence", "genai", "generative", "copilot", "agentic",
  "diffusion model", "transformer model", "deepfake", "mistral ai", "hugging face", "meta llama",
  "grok ai", "midjourney",
];

export interface CategoryDef {
  label: string;
  /** Keyword search a topic column adds to the shared popular pool; All AI uses the pool alone. */
  hackernews: { q: string };
  bluesky: { q: string };
  fourchan: { board: string; keywords: string[]; aiGate?: boolean };
  /** Title-weighted require list (empty = everything passes). */
  rss: { keywords: string[] };
  /** q drives keyed API search; keywords filter the keyless channel fallback. */
  youtube: { q: string; keywords: string[] };
  github: { q: string };
  papers: { keywords: string[] };
}

export const CATEGORIES: Record<CategoryId, CategoryDef> = {
  trending: {
    label: "All AI",
    hackernews: { q: "AI" },
    bluesky: { q: "AI" },
    fourchan: {
      board: "g",
      keywords: [
        "ai", "llm", "lmg", "aicg", "ldg", "sdg", "gpt", "claude", "gemini",
        "deepseek", "openai", "anthropic", "stable diffusion", "chatbot",
      ],
    },
    rss: { keywords: [] },
    youtube: { q: "AI", keywords: [] },
    github: { q: "ai" },
    papers: { keywords: [] },
  },
  development: {
    label: "Development",
    hackernews: { q: "LLM" },
    bluesky: { q: "LLM" },
    fourchan: {
      board: "g",
      keywords: ["lmg", "llama", "ollama", "local model", "gguf", "quant", "fine-tun", "inference", "vllm"],
    },
    rss: {
      keywords: [
        "llm", "open source", "open-source", "developer", "framework", "sdk",
        "agent", "fine-tun", "inference", "hugging face", "benchmark",
      ],
    },
    youtube: {
      q: "LLM development",
      keywords: ["llm", "coding", "developer", "open source", "model", "tutorial", "agent"],
    },
    github: { q: "llm" },
    papers: { keywords: ["llm", "agent", "code", "inference", "efficient"] },
  },
  security: {
    label: "Security",
    hackernews: { q: "AI security" },
    bluesky: { q: "AI security" },
    fourchan: {
      board: "g",
      keywords: ["jailbreak", "prompt injection", "exploit", "malware", "vulnerabilit", "security", "leak"],
      aiGate: true,
    },
    rss: {
      keywords: [
        "security", "vulnerability", "jailbreak", "breach", "exploit",
        "injection", "privacy", "adversarial", "cve", "guardrail", "alignment",
        "red team", "malware", "attack", "safety", "scam", "fraud",
      ],
    },
    youtube: {
      q: "AI security",
      keywords: ["security", "jailbreak", "hack", "safety", "attack", "scam", "adversarial"],
    },
    github: { q: "ai security" },
    papers: {
      keywords: ["security", "adversarial", "jailbreak", "attack", "safety", "alignment", "robust", "poisoning", "backdoor"],
    },
  },
  vibecoding: {
    label: "Vibe Coding",
    hackernews: { q: "vibe coding" },
    bluesky: { q: "vibe coding" },
    fourchan: {
      board: "g",
      keywords: ["cursor", "copilot", "claude code", "codex", "vibe cod", "agentic", "coding"],
    },
    rss: {
      keywords: [
        "copilot", "cursor", "claude code", "codex", "vibe coding", "vibe-cod",
        "coding assistant", "code assistant", "ai coding", "pair program",
        "code generation", "ide",
      ],
    },
    youtube: {
      q: "vibe coding",
      keywords: ["coding", "cursor", "copilot", "claude code", "codex", "vibe", "app", "build"],
    },
    github: { q: "coding agent" },
    papers: { keywords: ["code generation", "program synthesis", "software engineer", "coding"] },
  },
  research: {
    label: "Research",
    hackernews: { q: "AI research" },
    bluesky: { q: "arxiv" },
    fourchan: {
      board: "g",
      keywords: ["paper", "arxiv", "benchmark", "sota", "research", "training"],
      aiGate: true,
    },
    rss: {
      keywords: [
        "research", "paper", "study", "benchmark", "arxiv", "breakthrough",
        "dataset", "scaling", "reasoning", "training",
      ],
    },
    youtube: {
      q: "AI research paper",
      keywords: ["paper", "research", "benchmark", "training", "reasoning", "breakthrough", "explained"],
    },
    github: { q: "machine learning" },
    papers: { keywords: [] },
  },
  industry: {
    label: "Industry",
    hackernews: { q: "AI startup" },
    bluesky: { q: "OpenAI" },
    fourchan: {
      board: "g",
      keywords: ["openai", "anthropic", "google", "meta", "nvidia", "altman", "funding", "lawsuit", "microsoft", "xai"],
      aiGate: true,
    },
    rss: {
      keywords: [
        "funding", "acquisition", "launch", "partnership", "lawsuit",
        "regulation", "revenue", "valuation", "openai", "anthropic", "nvidia",
        "investment", "ipo", "billion", "startup", "antitrust", "chip",
      ],
    },
    youtube: {
      q: "AI industry news",
      keywords: ["openai", "anthropic", "google", "nvidia", "news", "launch", "funding", "industry"],
    },
    // Distinct from trending (also "ai") — the audit found the two columns identical.
    github: { q: "ai agent" },
    papers: { keywords: ["efficient", "deployment", "production", "cost"] },
  },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export function isCategoryId(v: string | null): v is CategoryId {
  return v !== null && Object.hasOwn(CATEGORIES, v);
}

/**
 * Merge category defaults with explicit query params (explicit wins field-by-field).
 * Custom feeds always send explicit params, so they are category-independent.
 * Returns the flat string params consumed by the SOURCES registry.
 */
export function resolveParams(
  source: LiveSourceId,
  category: CategoryId,
  sp: URLSearchParams
): Record<string, string> {
  const def = CATEGORIES[category];
  switch (source) {
    case "hackernews": {
      // A custom feed keeps its explicit query. Built-in columns share one pool
      // of popular stories filtered by the AI gate and topic rules; topic
      // columns add their keyword search so a thin topic keeps its depth.
      const q = sp.get("q");
      if (q) return { q, topic: "" };
      return { q: "", topic: category === "trending" ? "" : def.hackernews.q };
    }
    case "bluesky":
      return { q: sp.get("q") ?? def.bluesky.q };
    case "fourchan": {
      const board = sp.get("board");
      // Custom boards get no default AI keyword filter (top threads by replies)
      // unless the custom feed provides its own comma-separated `q` keywords.
      if (board) return { board, keywords: sp.get("q") ?? "", aiGate: "" };
      return {
        board: def.fourchan.board,
        keywords: def.fourchan.keywords.join(","),
        aiGate: def.fourchan.aiGate ? "1" : "",
      };
    }
    case "rss": {
      const url = sp.get("url");
      // A custom RSS feed is shown unfiltered; the curated bundle gets category
      // keywords plus any category-scoped bonus feeds.
      if (url) return { url, keywords: "", cat: "" };
      return { url: "", keywords: def.rss.keywords.join(","), cat: category };
    }
    case "youtube": {
      const channel = sp.get("channel");
      if (channel) return { channel, q: "", keywords: "" };
      return { channel: "", q: def.youtube.q, keywords: def.youtube.keywords.join(",") };
    }
    case "github":
      return { q: sp.get("q") ?? def.github.q };
    case "papers":
      return { keywords: def.papers.keywords.join(",") };
  }
}
