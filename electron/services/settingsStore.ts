import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface AppSettings {
  workspaceRoot: string;
  youtubeApiKey: string;
  capcutDraftsDir: string;
  defaultRpmUsd: number;
  ffmpegCustomPath: string;
}

export class SettingsStore {
  private readonly filePath: string;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.filePath = path.join(userDataDir, 'settings.json');
  }

  getDefaults(): AppSettings {
    const home = os.homedir();
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return {
      workspaceRoot: path.join(home, 'Documents', 'DarkPlanner'),
      youtubeApiKey: '',
      capcutDraftsDir: path.join(localAppData, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft'),
      defaultRpmUsd: 4.5,
      ffmpegCustomPath: '',
    };
  }

  get(): AppSettings {
    const defaults = this.getDefaults();
    if (!fs.existsSync(this.filePath)) {
      return defaults;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      return { ...defaults, ...raw };
    } catch {
      return defaults;
    }
  }

  save(patch: Partial<AppSettings>): AppSettings {
    const merged = { ...this.get(), ...patch };
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(merged, null, 2), 'utf-8');
    if (merged.workspaceRoot) {
      fs.mkdirSync(merged.workspaceRoot, { recursive: true });
    }
    return merged;
  }
}
