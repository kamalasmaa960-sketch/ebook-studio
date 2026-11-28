{
  "name": "ebook-studio",
  "main": "worker.js",
  "compatibility_date": "2026-11-27",
  "observability": { "enabled": true },
  "assets": {
    "directory": ".",
    "binding": "ASSETS",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "ebook-control-db",
      "database_id": "3f66f9bc-83e6-4710-b536-a1c4d3a474c2"
    }
  ]
}
