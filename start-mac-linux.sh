#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Pehle Node.js install karo: https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm install
if [ ! -f .env ]; then
  printf 'JWT_SECRET=change-this-to-any-long-random-text-123456789\nADMIN_EMAIL=admin@gaushala.com\nADMIN_PASSWORD=Admin@12345\nMONGODB_URI=mongodb://127.0.0.1:27017/shri_hari_gaushala\n' > .env
fi
read -p "MongoDB install hai? (y/n): " HASDB
[ "$HASDB" = "n" ] && export USE_MEMORY_DB=1
echo "Site: http://localhost:5000   Admin: admin@gaushala.com / Admin@12345"
npm start
