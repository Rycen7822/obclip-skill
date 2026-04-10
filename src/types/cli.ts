export type CliCommand =
  | { kind: 'help' }
  | { kind: 'version' }
  | {
      kind: 'clip';
      url: string;
      templatePath?: string;
      outputPath?: string;
      open: boolean;
      vault?: string;
      forceUri: boolean;
      silent: boolean;
      browserExecutablePath?: string;
      browserProfilePath?: string;
      headless: boolean;
      settleDelayMs?: number;
      waitSelector?: string;
    };
