import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import * as yaml from 'js-yaml';
import chalk from 'chalk';
import { GLOBAL_CONFIG_DIR } from '../config/loader.js';
import { runInitPolicyAgent } from '../agents/init-policy.js';
import { EpunkineConfig, ModelConfig } from '../types/index.js';

const DEFAULT_MODEL_NAMES: Record<string, string> = {
  bedrock: 'us.anthropic.claude-sonnet-4-20250514-v1:0',
  openai: 'gpt-4o',
};

function askQuestion(rl: readline.Interface, question: string): Promise<string> {
  return new Promise(resolve => {
    rl.question(question, answer => {
      resolve(answer);
    });
  });
}

function buildConfigYaml(config: Pick<EpunkineConfig, 'model' | 'ci'>): string {
  return yaml.dump(config, { lineWidth: -1 });
}

export async function runInit(): Promise<void> {
  console.log(chalk.bold('\n🚀 epunkine init - Initializing global configuration\n'));

  if (!fs.existsSync(GLOBAL_CONFIG_DIR)) {
    fs.mkdirSync(GLOBAL_CONFIG_DIR, { recursive: true });
    console.log(chalk.green(`✓ Directory created: ${GLOBAL_CONFIG_DIR}`));
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let modelConfig: ModelConfig;

  try {
    console.log(chalk.cyan('--- Model configuration ---'));
    console.log('Select the provider to use:');
    console.log('  1) bedrock  (default)');
    console.log('  2) openai');

    const providerInput = await askQuestion(rl, '\nProvider [bedrock]: ');
    const providerRaw = providerInput.trim().toLowerCase();

    let provider: 'bedrock' | 'openai';
    if (providerRaw === 'openai' || providerRaw === '2') {
      provider = 'openai';
    } else {
      provider = 'bedrock';
    }

    const defaultModelName = DEFAULT_MODEL_NAMES[provider];
    const modelNameInput = await askQuestion(
      rl,
      `Model name [${defaultModelName}]: `
    );
    const modelName = modelNameInput.trim() || defaultModelName;

    modelConfig = { provider, name: modelName };
    console.log(chalk.green(`✓ Model configuration: ${provider} / ${modelName}`));

    console.log(chalk.cyan('\n--- CI configuration ---'));

    const FAIL_ON_VALUES = ['high', 'medium', 'low', 'info'] as const;
    const WARN_ON_VALUES = ['high', 'medium', 'low', 'info'] as const;

    let failOn: EpunkineConfig['ci']['fail_on'];
    while (true) {
      const raw = (await askQuestion(rl, 'fail_on (high/medium/low/info) [high]: ')).trim().toLowerCase() || 'high';
      if ((FAIL_ON_VALUES as readonly string[]).includes(raw)) {
        failOn = raw as EpunkineConfig['ci']['fail_on'];
        break;
      }
      console.log(chalk.yellow(`  Invalid value: '${raw}'. Please enter one of: high, medium, low, info`));
    }

    let warnOn: EpunkineConfig['ci']['warn_on'];
    while (true) {
      const raw = (await askQuestion(rl, 'warn_on (high/medium/low/info) [medium]: ')).trim().toLowerCase() || 'medium';
      if ((WARN_ON_VALUES as readonly string[]).includes(raw)) {
        warnOn = raw as EpunkineConfig['ci']['warn_on'];
        break;
      }
      console.log(chalk.yellow(`  Invalid value: '${raw}'. Please enter one of: high, medium, low, info`));
    }

    console.log(chalk.green(`✓ CI configuration: fail_on=${failOn}, warn_on=${warnOn}`));

    // Pass rl as-is; close is handled in the finally block below
    console.log(chalk.cyan('\n--- Health policy configuration ---'));
    const result = await runInitPolicyAgent({ isRepo: false, modelConfig, rl });

    const config: Pick<EpunkineConfig, 'model' | 'ci'> = {
      model: modelConfig,
      ci: { fail_on: failOn, warn_on: warnOn },
    };

    const configPath = path.join(GLOBAL_CONFIG_DIR, 'config.yaml');
    fs.writeFileSync(configPath, buildConfigYaml(config), 'utf-8');
    console.log(chalk.green(`\n✓ config.yaml written: ${configPath}`));

    const policyPath = path.join(GLOBAL_CONFIG_DIR, 'health-policy.md');
    fs.writeFileSync(policyPath, result.healthPolicy, 'utf-8');
    console.log(chalk.green(`✓ health-policy.md written: ${policyPath}`));

    console.log(chalk.bold.green('\n✅ epunkine init complete!'));
    console.log(`   Config directory: ${GLOBAL_CONFIG_DIR}`);
  } finally {
    rl.close();
  }
}
