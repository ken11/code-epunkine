import { BedrockModel } from '@strands-agents/sdk';
import { OpenAIModel } from '@strands-agents/sdk/openai';
import { ModelConfig } from '../types/index.js';

function requireEnv(key: string): void {
  if (!process.env[key]) {
    console.error(`Error: ${key} is not set.`);
    console.error(`Please set the environment variable: export ${key}=your-api-key`);
    process.exit(1);
  }
}

function warnEnv(key: string, hint: string): void {
  if (!process.env[key]) {
    console.warn(`Warning: ${key} is not set. ${hint}`);
  }
}

/**
 * Returns a Strands Agents model instance based on config.model.provider.
 *
 * Supported providers:
 *   - 'openai'  : OPENAI_API_KEY is required. Uses OpenAIModel.
 *   - 'bedrock' : Standard AWS authentication (IAM role / environment variables).
 *                 If AWS_REGION is not set, only a warning is issued
 *                 (falls back to the SDK default behaviour).
 *
 * Unsupported providers:
 *   - 'anthropic' : Anthropic Direct API is not supported in the TypeScript SDK.
 *                   To use Anthropic models, choose provider='bedrock'.
 */
export function createModel(config: ModelConfig): BedrockModel | OpenAIModel {
  const { provider, name } = config;

  switch (provider) {
    case 'openai': {
      requireEnv('OPENAI_API_KEY');
      return new OpenAIModel({ modelId: name, temperature: 0.2 });
    }

    case 'bedrock': {
      warnEnv(
        'AWS_REGION',
        'AWS_REGION is recommended for Bedrock. Falling back to SDK default region.'
      );
      return new BedrockModel({ modelId: name, temperature: 0.2 });
    }

    default: {
      // Handles values outside the type definition flowing in from config.yaml,
      // e.g. provider='anthropic'
      console.error('Error: Anthropic provider is not supported in the TypeScript SDK.');
      console.error('Supported providers: bedrock, openai');
      console.error('To use Anthropic models, set provider to "bedrock" and use a Claude model ID.');
      console.error('Example: model: { provider: bedrock, name: anthropic.claude-sonnet-4-20250514-v1:0 }');
      process.exit(1);
    }
  }
}
