FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
COPY client ./client
ENV NODE_ENV=production PORT=5000
EXPOSE 5000
CMD ["node", "server/index.js"]
