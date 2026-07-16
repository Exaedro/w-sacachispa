module.exports = {
  apps: [
    {
      name: "sacachispa",
      script: "pnpm",
      args: "run start",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: "production"
      }
    },
    {
      name: 'backend-sacachispa',
      script: 'pnpm',
      args: 'run backend:start',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
