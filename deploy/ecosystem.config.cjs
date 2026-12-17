module.exports = {
  apps: [
    {
      name: "job-alert-bot",
      script: "/var/www/job-portal/current/server/dist/index.js",
      cwd: "/var/www/job-portal/server",
      interpreter: "/usr/bin/node",
      node_args: "--env-file=/var/www/job-portal/server/.env",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 10,
    },
  ],
};
