import * as readline from 'readline';
import { Agent } from '@strands-agents/sdk';
import { EpunkineConfig, ModelConfig } from '../types/index.js';
import { createModel } from '../models/factory.js';

export interface InitPolicyOptions {
  isRepo: boolean;
  existingGlobalPolicy?: string;
  modelConfig?: ModelConfig;
  /** When provided, the caller is responsible for closing the interface. */
  rl?: readline.Interface;
}

export interface InitPolicyResult {
  healthPolicy: string;
  config?: Partial<EpunkineConfig>;
}

function waitForUserInput(rl: readline.Interface): Promise<string> {
  return new Promise(resolve => {
    rl.question('> ', answer => {
      resolve(answer);
    });
  });
}

const INIT_SYSTEM_PROMPT = `You are a code health policy consultant.
Your job is to understand the user's personal philosophy and aesthetic preferences about code, and generate a health-policy.md file that reflects who they are as an engineer.

This is a GLOBAL policy - it's about the person, not any specific project or technology stack.
Do NOT ask about: project type, team size, frameworks, languages, or tech stacks.
DO ask about: what kind of code makes them uncomfortable, what they value, what they can't tolerate, how they feel about trade-offs.

Example angles to explore (pick naturally based on the conversation flow):
- What does "bad code" look like to them emotionally? What makes them cringe?
- How do they feel about duplication vs over-abstraction?
- How strict are they about structure and boundaries?
- How do they feel about AI agents making large autonomous changes?
- What's their tolerance for temporary hacks and TODOs?
- How important is test coverage to them?

Conduct a natural conversation. You decide what to ask and when you have enough information.

Rules:
- Ask questions one at a time, in a natural conversational flow
- You decide when you have gathered enough information - do NOT ask a fixed set of questions
- When you have enough information to write a meaningful policy, output exactly "[DONE]" on a line by itself to end the conversation
- Do NOT convert answers to enums or scores
- Preserve the user's exact words and nuances
- The final health-policy.md should be in natural language
- Do NOT make assumptions about what "good code" means - let the user define it
- Always respond in English. Do not use any other language regardless of what language the user writes in`;

function buildInitRepoSystemPrompt(existingGlobalPolicy: string): string {
  return `You are a code health policy consultant.
Your job is to understand repository-specific code quality preferences and generate a health-policy.md file.

The user already has a global health policy. You will help them define repository-specific additions or overrides.

Global policy for reference:
${existingGlobalPolicy}

Conduct a natural conversation to gather repository-specific preferences. You decide what to ask and when you have enough information.

Rules:
- Ask questions one at a time, in a natural conversational flow
- Focus on what's DIFFERENT or SPECIFIC to this repository
- You decide when you have gathered enough information - do NOT ask a fixed set of questions
- When you have enough information to write a meaningful policy, output exactly "[DONE]" on a line by itself to end the conversation
- The final health-policy.md should complement (not duplicate) the global policy
- Natural language output
- Always respond in English. Do not use any other language regardless of what language the user writes in`;
}

const GENERATE_POLICY_PROMPT = `Based on our conversation, please generate a health-policy.md file.

Requirements:
- Start with "# Health Policy"
- Write in English
- Write in natural language (use the user's own words and expressions)
- Do NOT convert to bullet points or enums - use prose paragraphs
- Preserve nuances, exceptions, and emotional preferences the user expressed
- Output ONLY the markdown content, no explanation before or after`;

async function streamAgentResponse(agent: Agent, message: string): Promise<string> {
  let fullText = '';
  for await (const event of agent.stream(message)) {
    // agent.stream() wraps events as modelStreamUpdateEvent > modelContentBlockDeltaEvent > textDelta.
    // This shape is not yet typed in the SDK, so we cast to access the nested fields.
    const e = event as {
      type?: string;
      event?: { type?: string; delta?: { type?: string; text?: string } };
    };
    if (
      e.type === 'modelStreamUpdateEvent' &&
      e.event?.type === 'modelContentBlockDeltaEvent' &&
      e.event.delta?.type === 'textDelta' &&
      e.event.delta.text
    ) {
      process.stdout.write(e.event.delta.text);
      fullText += e.event.delta.text;
    }
  }
  process.stdout.write('\n');
  return fullText;
}

function extractHealthPolicy(text: string): string {
  const marker = '# Health Policy';
  const idx = text.indexOf(marker);
  if (idx !== -1) {
    return text.slice(idx).trim();
  }
  return text.trim();
}

export async function runInitPolicyAgent(
  options: InitPolicyOptions
): Promise<InitPolicyResult> {
  const { isRepo, existingGlobalPolicy, modelConfig, rl: externalRl } = options;

  const effectiveModelConfig: ModelConfig = modelConfig ?? {
    provider: 'bedrock',
    name: 'us.anthropic.claude-sonnet-4-20250514-v1:0',
  };

  const model = createModel(effectiveModelConfig);

  const systemPrompt = isRepo
    ? buildInitRepoSystemPrompt(existingGlobalPolicy ?? '(No global policy found)')
    : INIT_SYSTEM_PROMPT;

  const agent = new Agent({
    model,
    systemPrompt,
    printer: false, // Disable SDK auto-output since we handle streaming ourselves
  });

  const ownRl = externalRl === undefined;
  const rl = externalRl ?? readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const startMessage = isRepo
      ? 'I want to set up a repository-specific health policy. Please start asking questions.'
      : 'I want to set up a code health policy. Please start asking questions.';

    process.stdout.write('\n🤖 Agent: ');
    let agentResponse = await streamAgentResponse(agent, startMessage);

    while (!agentResponse.includes('[DONE]')) {
      const userInput = await waitForUserInput(rl);
      process.stdout.write('\n🤖 Agent: ');
      agentResponse = await streamAgentResponse(agent, userInput);
    }

    process.stdout.write('\n📝 Generating health-policy.md...\n\n');
    const policyText = await streamAgentResponse(agent, GENERATE_POLICY_PROMPT);
    const healthPolicy = extractHealthPolicy(policyText);

    return { healthPolicy };
  } finally {
    // Only close the rl we created ourselves; externally provided rl is managed by the caller.
    if (ownRl) {
      rl.close();
    }
  }
}
