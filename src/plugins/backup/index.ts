import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { BackupScreen } from './BackupScreen';
import { buildSetsCsv } from './csv';
import { BackupNudge } from './BackupNudge';
import { StorageStatus } from './StorageStatus';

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
    ctx.ui.registerSlot('home.banner', BackupNudge);
    ctx.ui.registerSlot('settings.section', StorageStatus);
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
    ctx.exports.registerFormat({
      id: 'sets-csv',
      label: 'Sets (CSV)',
      fileExtension: 'csv',
      mimeType: 'text/csv',
      build: buildSetsCsv,
    });
  },
};

export default backupPlugin;
