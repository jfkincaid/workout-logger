import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { BackupScreen } from './BackupScreen';

const backupPlugin: Plugin = {
  manifest: {
    id: 'backup',
    name: 'Backup & export',
    version: '1.0.0',
    apiVersion: PLUGIN_API_VERSION,
    description: 'Back up your data to a file and restore it.',
    required: true,
    capabilities: ['backup'],
  },
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'main', title: 'Backup & export', component: BackupScreen });
    ctx.exports.registerFormat({
      id: 'backup-json',
      label: 'Full backup (JSON)',
      fileExtension: 'json',
      mimeType: 'application/json',
      async build() {
        if (!ctx.backup) throw new Error("Backup isn't available.");
        return (await ctx.backup.createBackupBlob()).blob;
      },
    });
  },
};

export default backupPlugin;
