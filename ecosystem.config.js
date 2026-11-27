/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

module.exports = {
  apps: [
    {
      name: 'ASPHODEL-MICUP',
      script: 'dist/bot/index.js',
      node_args: '--max-old-space-size=256',
      max_memory_restart: '280M',
      watch: false,
      exp_backoff_restart_delay: 1000,
      error_file: './logs/ASPHODEL-error.log',
      out_file: './logs/ASPHODEL-out.log',
      time: true,
      env: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'ASPHODEL-MICUP-panel',
      script: 'start-panel.sh',
      interpreter: 'bash',
      cwd: __dirname,
      watch: false,
      exp_backoff_restart_delay: 1000,
      max_restarts: 20,
      autorestart: true,
      time: true,
      env: {
        PANEL_HOST: '0.0.0.0',
        PANEL_PORT: '8081'
      }
    }
  ]
};
