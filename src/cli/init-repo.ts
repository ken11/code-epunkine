import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import chalk from 'chalk';
import { getRepoConfigDir, loadGlobalHealthPolicy, loadGlobalConfig, loadConfig } from '../config/loader.js';
import { runInitPolicyAgent } from '../agents/init-policy.js';

export async function runInitRepo(): Promise<void> {
  console.log(chalk.bold('\n🚀 epunkine init-repo - Initializing repository configuration\n'));

  const repoConfigDir = getRepoConfigDir();

  if (!fs.existsSync(repoConfigDir)) {
    fs.mkdirSync(repoConfigDir, { recursive: true });
    console.log(chalk.green(`✓ Directory created: ${repoConfigDir}`));
  }

  const globalConfig = loadGlobalConfig();
  if (!globalConfig.model) {
    console.error(
      chalk.red(
        '✗ Global configuration not found. Please run `epunkine init` first.'
      )
    );
    process.exit(1);
  }
  const modelConfig = globalConfig.model;

  const globalPolicy = loadGlobalHealthPolicy();
  let existingGlobalPolicy: string | undefined;

  if (globalPolicy === null) {
    console.log(
      chalk.yellow(
        '⚠ Global policy not found. It is recommended to run `epunkine init` first.'
      )
    );
    existingGlobalPolicy = undefined;
  } else {
    existingGlobalPolicy = globalPolicy;
    console.log(chalk.green('✓ Global policy loaded'));
  }

  console.log(chalk.cyan('\n--- Repository-specific health policy configuration ---'));
  const result = await runInitPolicyAgent({
    isRepo: true,
    existingGlobalPolicy,
    modelConfig,
  });

  // Inherit global config and save for this repository
  const config = loadConfig();
  const configPath = path.join(repoConfigDir, 'config.yaml');
  fs.writeFileSync(configPath, yaml.dump(config, { lineWidth: -1 }), 'utf-8');
  console.log(chalk.green(`\n✓ config.yaml written: ${configPath}`));

  const policyPath = path.join(repoConfigDir, 'health-policy.md');
  fs.writeFileSync(policyPath, result.healthPolicy, 'utf-8');
  console.log(chalk.green(`✓ health-policy.md written: ${policyPath}`));

  console.log(chalk.bold.green('\n✅ epunkine init-repo complete!'));
  console.log(`   Config directory: ${repoConfigDir}`);

  console.log(chalk.cyan('\n📌 Recommended .gitignore settings:'));
  console.log(chalk.gray('   It is recommended to commit .epunkine/config.yaml and .epunkine/health-policy.md to git.'));
  console.log(chalk.gray('   Results (results/) do not need to be tracked. Add the following to .gitignore:'));
  console.log(chalk.white('\n   .epunkine/results/\n'));
}
