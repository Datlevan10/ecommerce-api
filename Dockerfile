# Development Dockerfile for Node.js Express API
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Install dependencies for native addons (if needed)
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy prisma schema
COPY prisma ./prisma/

# Generate Prisma client
RUN npx prisma generate

# Copy application code
COPY . .

# Expose port
EXPOSE 3000

# Development command with hot reload using tsx watch
CMD ["npm", "run", "dev"]