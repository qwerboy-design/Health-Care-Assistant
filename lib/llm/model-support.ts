import type { LLMProvider } from './settings';

/**
 * Whether a selectable pricing model can be served by the active provider.
 * The Anthropic path sends the selected model name to the API unchanged, so only
 * Claude models work there. The OpenAI and Ollama paths map any selection to
 * their own configured model.
 */
export function isModelSupportedByProvider(provider: LLMProvider, modelName: string): boolean {
  return provider !== 'anthropic' || modelName.startsWith('claude-');
}
