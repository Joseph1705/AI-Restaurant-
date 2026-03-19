FROM node:18-alpine

# Install Chrome for WhatsApp
RUN apk add --no-cache chromium chromium-chromedriver

# Set environment variables for Chrome
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app

# Copy package files
COPY package*.json ./

# Copy all source files (including node_modules if it exists locally)
COPY . .

# Create directories if needed
RUN mkdir -p uploads whatsapp-session 2>/dev/null || true

# Expose port
EXPOSE 3001

# Start in production mode
CMD ["node", "src/index.js"]
