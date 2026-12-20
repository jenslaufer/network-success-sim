# Film recording: Playwright's Chromium records the page, ffmpeg mixes the voice and encodes the MP4.
# The npm playwright version must equal the image tag, or it looks for a browser build the image does not have.
FROM mcr.microsoft.com/playwright:v1.63.0-noble
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && npm i -g playwright@1.63.0
ENV NODE_PATH=/usr/lib/node_modules
WORKDIR /app
